package id.xdape.app;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStreamReader;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;

/**
 * Data aplikasi. Sumber utama = database (lewat /api/data); HP menyimpan salinan supaya cepat dan bisa offline.
 * Isi data hanya boleh diubah dari thread utama; jaringan berjalan di App.net.
 */
final class Store {
    static final String[] META = {"goals", "budgets", "recurring", "wallets"};
    interface Listener { void onData(); void onSync(); void onKicked(String why); void onNote(String msg); }

    static Listener listener;
    static String uid = "", user = "";
    static boolean loaded;
    static List<Tx> txs = new ArrayList<>();
    static List<Tx> moves = new ArrayList<>();               // pindah uang antar dompet: bukan pemasukan maupun pengeluaran
    static JSONArray goals = new JSONArray(), budgets = new JSONArray(), recurring = new JSONArray(), wallets = new JSONArray();

    // catatan sinkron: isi terakhir yang diketahui ada di server
    private static HashMap<String, Long> server;             // null = HP ini belum pernah sinkron
    private static final HashMap<String, String> metaSent = new HashMap<>();
    private static long cursor;
    private static boolean walletAware;                      // salinan di HP sudah pernah diambil lengkap beserta dompetnya
    static long lastSync;
    private static JSONArray queue = new JSONArray();        // log aktivitas yang belum terkirim

    static boolean syncing, allowWipe, hold;           // hold = ada form terbuka, budget dkk. jangan diganti dulu
    static String syncError = "", syncWarn = "";
    private static String recurDone = "";
    private static int gen;                                  // naik setiap ganti akun: hasil jaringan akun lama diabaikan

    // ── akun ──
    static final long IDLE = 7L * 24 * 3600 * 1000;
    static boolean restoreUser() {
        uid = App.prefs().getString("uid", "");
        user = App.prefs().getString("user", "");
        return uid.length() > 0;
    }
    static boolean idleExpired() {
        long last = App.prefs().getLong("active", 0);
        return last > 0 && System.currentTimeMillis() - last > IDLE;
    }
    static void touch() { App.prefs().edit().putLong("active", System.currentTimeMillis()).apply(); }
    static void setUser(JSONObject u) {
        uid = u.optString("id");
        user = u.optString("username");
        App.prefs().edit().putString("uid", uid).putString("user", user).apply();
        touch();
    }

    static String pref(String k) { return k + "_" + uid; }
    static boolean flag(String k) { return App.prefs().getBoolean(pref(k), false); }
    static void setFlag(String k, boolean v) { App.prefs().edit().putBoolean(pref(k), v).apply(); }

    /** Kosongkan memori. Salinan di HP dihapus kecuali masih ada perubahan yang belum terkirim. */
    static void signOut() {
        final boolean keep = pending() > 0 || queue.length() > 0;
        final File f = file();
        Foto.forget();
        gen++;
        uid = ""; user = "";
        reset();
        App.prefs().edit().remove("uid").remove("user").remove("active").apply();
        if (!keep) App.io.execute(() -> f.delete());
    }
    /** Akun dihapus: tidak ada yang disisakan di HP, termasuk perubahan yang belum terkirim. */
    static void wipeAccount() {
        final File f = file();
        final String end = "_" + uid;
        Foto.wipe();
        signOut();
        android.content.SharedPreferences.Editor e = App.prefs().edit();
        for (String k : new java.util.ArrayList<>(App.prefs().getAll().keySet())) if (k.endsWith(end)) e.remove(k);
        e.apply();
        App.io.execute(() -> f.delete());
    }
    private static void reset() {
        loaded = false; syncing = false; allowWipe = false;
        txs = new ArrayList<>(); moves = new ArrayList<>();
        goals = new JSONArray(); recurring = new JSONArray(); wallets = new JSONArray(); budgets = defaultBudgets();
        walletAware = false;
        server = null; metaSent.clear(); cursor = 0; lastSync = 0; queue = new JSONArray();
        syncError = ""; syncWarn = ""; recurDone = "";
    }

    static JSONArray defaultBudgets() {
        Object[][] d = {{"Makanan", "🍔", 1500000, "#f97316"}, {"Minuman", "☕", 300000, "#06b6d4"}, {"Transport", "🛵", 500000, "#3b82f6"}, {"Belanja", "🛒", 800000, "#ec4899"},
                {"Hiburan", "🎮", 300000, "#a855f7"}, {"Digital & Subscription", "📱", 200000, "#0ea5e9"}, {"Kesehatan", "💊", 400000, "#10b981"}, {"Keuangan / Finansial", "💰", 500000, "#6366f1"}};
        JSONArray a = new JSONArray();
        try {
            for (Object[] x : d) a.put(new JSONObject().put("name", x[0]).put("icon", x[1]).put("limit", x[2]).put("color", x[3]));
        } catch (JSONException e) { throw new IllegalStateException(e); }
        return a;
    }

    // ── simpan & baca di HP ──
    static File file() { return new File(App.ctx().getFilesDir(), "data_" + uid.replaceAll("[^A-Za-z0-9_-]", "_") + ".txt"); }

    static void load(final Runnable done) {
        final int g = ++gen;
        reset();
        final File f = file();
        App.io.execute(() -> {
            final ArrayList<Tx> list = new ArrayList<>(), mv = new ArrayList<>();
            final HashMap<String, Long> sv = new HashMap<>();
            JSONObject h = null;
            try (BufferedReader r = new BufferedReader(new InputStreamReader(new FileInputStream(f), "UTF-8"), 65536)) {
                String line = r.readLine();
                h = new JSONObject(line);
                while ((line = r.readLine()) != null) {
                    String[] p = line.split("\t", -1);
                    if (p.length == 3) { sv.put(un(p[1]), Long.parseLong(p[2])); continue; }     // sudah dihapus di HP, belum di server
                    if (p.length != 12 && p.length != 14) continue;            // 12 = berkas dari versi sebelum ada dompet
                    Tx t = new Tx(un(p[0]), p[1].equals("1"), un(p[2]), un(p[3]), un(p[4]), Long.parseLong(p[5]), p[6], p[7], Integer.parseInt(p[8]), un(p[9]),
                            p.length == 14 ? un(p[12]) : "", p.length == 14 ? un(p[13]) : "");
                    if (!Fmt.valid(t.date)) continue;
                    (t.move() ? mv : list).add(t);
                    if (p[10].equals("1")) sv.put(t.id, Long.parseLong(p[11]));
                }
            } catch (Exception e) { if (h == null) h = new JSONObject(); }
            final JSONObject head = h;
            App.main.post(() -> {
                if (g != gen) return;
                txs = list; moves = mv;
                walletAware = head.optBoolean("dompet");
                if (head.optBoolean("known")) server = sv;
                cursor = head.optLong("cursor");
                lastSync = head.optLong("last");
                recurDone = head.optString("recur");
                if (head.has("queue")) queue = head.optJSONArray("queue");
                for (String k : META) {
                    JSONArray a = head.optJSONArray(k);
                    if (a != null) setMeta(k, a);
                    String s = head.optString("sent_" + k);
                    if (s.length() > 0) metaSent.put(k, s);
                }
                mark();
                loaded = true;
                done.run();
            });
        });
    }

    private static boolean saveQueued;
    /** Tulis ke HP di latar. Panggilan beruntun digabung. */
    static void persist() {
        if (saveQueued || uid.length() == 0 || !loaded) return;
        saveQueued = true;
        App.main.postDelayed(Store::persistNow, 120);
    }
    static void persistNow() {
        saveQueued = false;
        if (uid.length() == 0 || !loaded) return;
        final File f = file();
        final List<Tx> list = both();
        final HashMap<String, Long> sv = server == null ? null : new HashMap<>(server);
        final String head;
        try {
            JSONObject h = new JSONObject().put("known", server != null).put("cursor", cursor).put("dompet", walletAware).put("last", lastSync).put("recur", recurDone).put("queue", queue);
            for (String k : META) {
                h.put(k, meta(k));
                if (metaSent.containsKey(k)) h.put("sent_" + k, metaSent.get(k));
            }
            head = h.toString();
        } catch (JSONException e) { return; }
        App.io.execute(() -> {
            StringBuilder b = new StringBuilder(head.length() + list.size() * 120);
            b.append(head.replace("\n", " ")).append('\n');
            for (Tx t : list) {
                Long s = sv == null ? null : sv.remove(t.id);
                b.append(esc(t.id)).append('\t').append(t.income ? '1' : '0').append('\t').append(esc(t.desc)).append('\t').append(esc(t.cat)).append('\t').append(esc(t.icon)).append('\t')
                 .append(t.amount).append('\t').append(t.date).append('\t').append(t.time).append('\t').append(t.km).append('\t').append(esc(t.svc)).append('\t')
                 .append(s == null ? "0\t0" : "1\t" + s).append('\t').append(esc(t.wallet)).append('\t').append(esc(t.to)).append('\n');
            }
            if (sv != null) for (Map.Entry<String, Long> e : sv.entrySet()) b.append("-\t").append(esc(e.getKey())).append('\t').append(e.getValue()).append('\n');
            File tmp = new File(f.getPath() + ".tmp");
            try (FileOutputStream o = new FileOutputStream(tmp)) {
                o.write(b.toString().getBytes("UTF-8"));
                o.getFD().sync();
            } catch (Exception e) { return; }
            tmp.renameTo(f);
        });
    }
    static String esc(String s) {
        if (s.indexOf('\\') < 0 && s.indexOf('\t') < 0 && s.indexOf('\n') < 0 && s.indexOf('\r') < 0) return s;
        return s.replace("\\", "\\\\").replace("\t", "\\t").replace("\n", "\\n").replace("\r", "\\r");
    }
    static String un(String s) {
        if (s.indexOf('\\') < 0) return s;
        StringBuilder b = new StringBuilder(s.length());
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '\\' && i + 1 < s.length()) { c = s.charAt(++i); c = c == 't' ? '\t' : c == 'n' ? '\n' : c == 'r' ? '\r' : c; }
            b.append(c);
        }
        return b.toString();
    }

    static JSONArray meta(String k) { return k.equals("goals") ? goals : k.equals("budgets") ? budgets : k.equals("wallets") ? wallets : recurring; }
    private static void setMeta(String k, JSONArray a) { if (k.equals("goals")) goals = a; else if (k.equals("budgets")) budgets = a; else if (k.equals("wallets")) wallets = a; else recurring = a; }
    /** Transaksi dan pindah uang: disimpan dan dikirim lewat jalur yang sama. */
    private static List<Tx> both() { ArrayList<Tx> l = new ArrayList<>(txs.size() + moves.size()); l.addAll(txs); l.addAll(moves); return l; }

    // ── perubahan dari pengguna ──
    static final Comparator<Tx> ORDER = (a, b) -> { int c = b.date.compareTo(a.date); return c != 0 ? c : b.time.compareTo(a.time); };

    static Tx find(String id) { for (Tx t : txs) if (t.id.equals(id)) return t; return null; }

    static void add(Tx t, String note) {
        ArrayList<Tx> l = new ArrayList<>(txs);
        l.add(0, t);
        Collections.sort(l, ORDER);
        txs = l;
        log("tx_add", t, note);
        changed();
    }
    static void replace(Tx old, Tx now) {
        ArrayList<Tx> l = new ArrayList<>(txs);
        for (int i = 0; i < l.size(); i++) if (l.get(i).id.equals(old.id)) l.set(i, now);
        Collections.sort(l, ORDER);
        txs = l;
        log("tx_edit", now, diffNote(old, now));
        changed();
    }
    static void remove(Tx t) {
        ArrayList<Tx> l = new ArrayList<>(txs.size());
        for (Tx x : txs) if (!x.id.equals(t.id)) l.add(x);
        txs = l;
        log("tx_delete", t, null);
        changed();
    }
    /** Simpan pindah uang. old = null berarti baru, now = null berarti dihapus. */
    static void move(Tx old, Tx now) {
        ArrayList<Tx> l = new ArrayList<>();
        for (Tx x : moves) if (old == null || !x.id.equals(old.id)) l.add(x);
        if (now != null) l.add(0, now);
        Collections.sort(l, ORDER);
        moves = l;
        log(now == null ? "tx_delete" : old == null ? "tx_add" : "tx_edit", now == null ? old : now, null);
        changed();
    }
    /** Pindahkan beberapa transaksi ke dompet lain sekaligus; dicatat satu kali di log. */
    static void rewallet(java.util.Set<String> ids, String from, String to) {
        ArrayList<Tx> l = new ArrayList<>(txs.size());
        int n = 0;
        for (Tx x : txs) { boolean go = ids.contains(x.id); if (go) n++; l.add(go ? x.in(to) : x); }
        if (n == 0) return;
        txs = l;
        try {
            queue.put(new JSONObject().put("ckey", UUID.randomUUID().toString()).put("kind", "tx_edit").put("at", iso(System.currentTimeMillis()))
                    .put("desc", n + " transaksi pindah dompet").put("date", Fmt.today()).put("note", (from.equals(to) ? "Semua" : Dompet.asli(from)) + " → " + Dompet.asli(to)));
        } catch (JSONException e) { /* log tidak boleh menggagalkan */ }
        changed();
    }
    static void wipe() {
        int n = txs.size();
        log("tx_delete", new Tx("all", false, "Semua transaksi", "", "", 0, Fmt.today(), "", 0, ""), n + " transaksi dihapus sekaligus");
        allowWipe = true;
        txs = new ArrayList<>(); moves = new ArrayList<>();
        changed();
    }
    /** Dipanggil setelah transaksi / budget / tabungan / terjadwal berubah. */
    static void changed() {
        mark();
        persist();
        if (listener != null) listener.onData();
        App.main.removeCallbacks(FLUSH);
        App.main.postDelayed(FLUSH, 1200);
    }
    private static final Runnable FLUSH = () -> sync(false);

    static void mark() {
        for (Tx t : both()) {
            Long h = server == null ? null : server.get(t.id);
            t.synced = h != null && h == t.hash();
        }
    }
    static int pending() {
        int n = 0;
        for (Tx t : both()) if (!t.synced) n++;
        if (server != null) {
            HashSet<String> ids = new HashSet<>();
            for (Tx t : both()) ids.add(t.id);
            for (String id : server.keySet()) if (!ids.contains(id)) n++;
        }
        return n;
    }

    private static String jenis(Tx t) { return t.income ? "Pemasukan" : "Pengeluaran"; }
    static String diffNote(Tx o, Tx n) {
        ArrayList<String> d = new ArrayList<>();
        if (o.amount != n.amount) d.add("Jumlah: " + Fmt.rpId(o.amount) + " → " + Fmt.rpId(n.amount));
        if (o.income != n.income) d.add("Jenis: " + jenis(o) + " → " + jenis(n));
        if (!o.cat.equals(n.cat)) d.add("Kategori: " + o.cat + " → " + n.cat);
        if (!o.desc.equals(n.desc)) d.add("Keterangan: " + o.desc + " → " + n.desc);
        if (!o.date.equals(n.date)) d.add("Tanggal: " + o.date + " → " + n.date);
        if (o.km != n.km) d.add("KM: " + (o.km > 0 ? o.km : "-") + " → " + (n.km > 0 ? n.km : "-"));
        if (!Dompet.of(o).equals(Dompet.of(n))) d.add("Dompet: " + Dompet.nama(o.wallet) + " → " + Dompet.nama(n.wallet));
        if (d.isEmpty()) return "Tanpa perubahan data";
        StringBuilder b = new StringBuilder();
        for (String s : d) b.append(b.length() > 0 ? " · " : "").append(s);
        return Tx.clip(b.toString(), 190);
    }
    private static void log(String kind, Tx t, String note) {
        try {
            JSONObject o = new JSONObject().put("ckey", UUID.randomUUID().toString()).put("kind", kind).put("at", iso(System.currentTimeMillis()))
                    .put("txType", t.income ? "income" : "expense").put("amount", t.amount).put("cat", t.cat).put("desc", t.desc).put("date", t.date).put("txId", t.id);
            if (t.move()) {                       // bukan pemasukan / pengeluaran: jumlahnya ditulis di judul
                o.remove("txType"); o.remove("amount");
                o.put("desc", "Pindah uang " + Fmt.rpId(t.amount)).put("note", Dompet.asli(t.wallet) + " → " + Dompet.asli(t.to));
            } else if (note == null && t.wallet.length() > 0 && Dompet.on()) o.put("note", "Dompet: " + Dompet.asli(t.wallet));
            if (note != null) o.put("note", note);
            queue.put(o);
        } catch (JSONException e) { /* log tidak boleh menggagalkan transaksi */ }
    }
    static String iso(long ms) {
        java.text.SimpleDateFormat f = new java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", java.util.Locale.US);
        f.setTimeZone(java.util.TimeZone.getTimeZone("UTC"));
        return f.format(new java.util.Date(ms));
    }

    // ── sinkron ──
    private interface Job<T> { T run() throws JSONException; }
    /** Jalankan di thread utama lalu tunggu hasilnya. null = akun sudah berganti. */
    private static <T> T onMain(final int g, final Job<T> j) throws Api.Err {
        final Object[] out = new Object[2];
        final CountDownLatch l = new CountDownLatch(1);
        App.main.post(() -> {
            try { if (g == gen) out[0] = j.run(); else out[1] = "x"; }
            catch (JSONException e) { out[1] = "j"; }
            finally { l.countDown(); }
        });
        try { l.await(); } catch (InterruptedException e) { out[1] = "x"; }
        if (out[1] != null) throw new Api.Err(out[1].equals("x") ? "gone" : "server-error", L.t("Data dari server tidak terbaca"), 0);
        @SuppressWarnings("unchecked") T t = (T) out[0];
        return t;
    }

    static void sync(final boolean pull) { sync(pull, null); }
    static void sync(final boolean pull, final Runnable done) {
        if (uid.length() == 0 || !loaded) { if (done != null) done.run(); return; }
        final int g = gen;
        App.net.execute(() -> {
            if (g != gen) return;
            App.main.post(() -> { if (g == gen) { syncing = true; if (listener != null) listener.onSync(); } });
            String err = "";
            try {
                boolean first = onMain(g, () -> server == null);
                if (pull || first) { pull(g); onMain(g, () -> { Dompet.gather(); return null; }); }
                flush(g);
                flushLog(g);
            } catch (Api.Err e) {
                if (e.code.equals("gone")) return;
                if (e.status == 401) { kicked(g, L.t("Sesi sudah berakhir. Silakan masuk lagi.")); return; }
                err = e.offline() ? L.t("Tidak ada koneksi") : e.getMessage();
            }
            final String er = err;
            App.main.post(() -> {
                if (g != gen) return;
                syncing = false;
                syncError = er;
                if (er.length() == 0) { lastSync = System.currentTimeMillis(); allowWipe = false; }
                persist();
                if (pull && er.length() == 0) runRecurring();
                if (listener != null) { listener.onSync(); }
                if (done != null) done.run();
            });
        });
    }
    static void kicked(final int g, final String why) {
        App.main.post(() -> { if (g == gen && listener != null) listener.onKicked(why); });
    }
    static int gen() { return gen; }

    private static void pull(final int g) throws Api.Err {
        long after = onMain(g, () -> server == null || !walletAware ? 0L : cursor);     // naik dari versi lama: ambil ulang sekali, dompetnya ikut
        final ArrayList<JSONObject> items = new ArrayList<>();
        JSONObject d;
        do {
            d = Api.call("data?w=1&after=" + after + "&limit=1000", "GET", null);
            JSONArray a = d.optJSONArray("items");
            for (int i = 0; a != null && i < a.length(); i++) items.add(a.optJSONObject(i));
            after = d.optLong("rev", after);
        } while (d.optBoolean("hasMore"));
        final JSONObject meta = d.optJSONObject("meta");
        final long rev = after;
        onMain(g, () -> { apply(items, meta, rev); return null; });
    }

    /** Gabungkan perubahan dari server. Perubahan di HP ini yang belum terkirim menang. */
    static void apply(List<JSONObject> items, JSONObject meta, long rev) {
        final boolean first = server == null;
        HashMap<String, Long> sv = first ? new HashMap<String, Long>() : server;
        java.util.LinkedHashMap<String, Tx> local = new java.util.LinkedHashMap<>();
        for (Tx t : both()) local.put(t.id, t);
        boolean touched = false;
        for (JSONObject o : items) {
            if (o == null) continue;
            String id = o.optString("id");
            Tx lt = local.get(id);
            Long known = sv.get(id);
            boolean mine = lt != null && !first && (known == null || known != lt.hash());
            if (o.optBoolean("deleted")) {
                if (lt != null && !mine) { local.remove(id); touched = true; }
                if (!mine) sv.remove(id);
                continue;
            }
            Tx t = Tx.fromJson(o);
            if (t == null) continue;
            if (lt != null) {
                if (mine) continue;
                if (lt.hash() != t.hash()) { local.put(id, t); touched = true; }
                sv.put(id, t.hash());
            } else if (first || known == null) {
                local.put(id, t); sv.put(id, t.hash()); touched = true;
            }                                                   // selain itu: dihapus di HP ini, menunggu dikirim
        }
        if (touched) {
            split(new ArrayList<>(local.values()));
        }
        if (meta != null && !hold) for (String k : META) {
            JSONArray a = meta.optJSONArray(k);
            if (a == null) continue;
            String here = canon(meta(k)), there = canon(a), sent = metaSent.get(k);
            boolean pristine = k.equals("budgets") ? here.equals(canon(defaultBudgets())) : meta(k).length() == 0;
            if (sent == null ? pristine : sent.equals(here)) {
                if (!there.equals(here)) { setMeta(k, a); touched = true; }
                metaSent.put(k, there);
            }
        }
        server = sv;
        cursor = rev;
        walletAware = true;
        mark();
        persist();
        if (touched && listener != null) listener.onData();
    }

    private static void split(List<Tx> all) {
        ArrayList<Tx> l = new ArrayList<>(), m = new ArrayList<>();
        for (Tx t : all) (t.move() ? m : l).add(t);
        Collections.sort(l, ORDER);
        Collections.sort(m, ORDER);
        txs = l;
        moves = m;
    }

    private static final class Batch { List<Tx> put = new ArrayList<>(); List<String> del = new ArrayList<>(); final HashMap<String, String> meta = new HashMap<>(); JSONObject body; }

    static Batch nextBatch() throws JSONException {
        Batch b = new Batch();
        HashSet<String> ids = new HashSet<>();
        for (Tx t : both()) {
            ids.add(t.id);
            if (b.put.size() >= 150 || !t.valid()) continue;
            Long h = server.get(t.id);
            if (h == null || h != t.hash()) b.put.add(t);
        }
        ArrayList<String> gone = new ArrayList<>();
        for (String id : server.keySet()) if (!ids.contains(id)) gone.add(id);
        syncWarn = "";
        if (gone.size() > 20 && gone.size() > server.size() / 2 && !allowWipe) {   // jaga-jaga: salinan di HP rusak
            syncWarn = L.n(gone.size(), " penghapusan ditahan. Kalau keliru, buka Data lalu Pulihkan dari database.");
            gone.clear();
        }
        b.del = gone.size() > 500 ? new ArrayList<>(gone.subList(0, 500)) : gone;
        JSONObject body = new JSONObject();
        if (!b.put.isEmpty()) {
            JSONArray a = new JSONArray();
            for (Tx t : b.put) a.put(t.toJson());
            body.put("put", a);
        }
        if (!b.del.isEmpty()) body.put("del", new JSONArray(b.del));
        JSONObject m = new JSONObject();
        for (String k : META) {
            String c = canon(meta(k));
            if (k.equals("wallets") && !metaSent.containsKey(k) && wallets.length() == 0) continue;     // belum pernah dipakai di HP ini: jangan menimpa daftar di server
            if (!c.equals(metaSent.get(k))) { m.put(k, meta(k)); b.meta.put(k, c); }
        }
        if (m.length() > 0) body.put("meta", m);
        if (body.length() == 0) return null;
        b.body = new JSONObject(body.toString());     // salinan lepas: isi asli boleh berubah selagi dikirim
        return b;
    }

    private static void flush(final int g) throws Api.Err {
        for (int guard = 0; guard < 400; guard++) {
            final Batch b = onMain(g, Store::nextBatch);
            if (b == null) return;
            Api.call("data", "POST", b.body);
            onMain(g, () -> {
                for (Tx t : b.put) server.put(t.id, t.hash());
                for (String id : b.del) server.remove(id);
                metaSent.putAll(b.meta);
                mark();
                persist();
                return null;
            });
        }
    }

    private static void flushLog(final int g) throws Api.Err {
        for (int guard = 0; guard < 20; guard++) {
            final JSONArray batch = new JSONArray();
            onMain(g, () -> { for (int i = 0; i < queue.length() && i < 50; i++) batch.put(queue.get(i)); return null; });
            if (batch.length() == 0) return;
            try { Api.call("activity", "POST", new JSONObject().put("events", batch)); } catch (JSONException e) { return; }
            onMain(g, () -> {
                JSONArray rest = new JSONArray();
                for (int i = batch.length(); i < queue.length(); i++) rest.put(queue.get(i));
                queue = rest;
                persist();
                return null;
            });
        }
    }
    static int queued() { return queue.length(); }

    /** Buang salinan di HP dan ambil ulang semuanya dari database. */
    static void restore() {
        gen++;                                   // hentikan sinkron yang sedang berjalan
        syncing = false; syncWarn = ""; syncError = "";
        final int g = gen;
        App.net.execute(() -> {
            try {
                long after = 0;
                final ArrayList<Tx> all = new ArrayList<>();
                JSONObject d;
                do {
                    d = Api.call("data?w=1&after=" + after + "&limit=1000", "GET", null);
                    JSONArray a = d.optJSONArray("items");
                    for (int i = 0; a != null && i < a.length(); i++) {
                        JSONObject o = a.optJSONObject(i);
                        Tx t = o == null || o.optBoolean("deleted") ? null : Tx.fromJson(o);
                        if (t != null) all.add(t);
                    }
                    after = d.optLong("rev", after);
                } while (d.optBoolean("hasMore"));
                final JSONObject meta = d.optJSONObject("meta");
                final long rev = after;
                onMain(g, () -> {
                    split(all);
                    server = new HashMap<>();
                    for (Tx t : all) server.put(t.id, t.hash());
                    metaSent.clear();
                    if (meta != null) for (String k : META) {
                        JSONArray a = meta.optJSONArray(k);
                        if (a != null) { setMeta(k, a); metaSent.put(k, canon(a)); }
                    }
                    cursor = rev;
                    walletAware = true;
                    lastSync = System.currentTimeMillis();
                    mark(); persist();
                    if (listener != null) { listener.onData(); listener.onSync(); listener.onNote(L.n(txs.size(), " transaksi dipulihkan")); }
                    return null;
                });
            } catch (Api.Err e) {
                if (e.status == 401) { kicked(g, L.t("Sesi sudah berakhir. Silakan masuk lagi.")); return; }
                App.main.post(() -> { if (g == gen && listener != null) listener.onNote("!" + (e.offline() ? L.t("Tidak ada koneksi internet") : L.t("Gagal memulihkan, coba lagi"))); });
            }
        });
    }

    /** JSON dengan urutan kunci tetap: database tidak menjaga urutan kunci, jadi teks mentah tidak bisa dibandingkan. */
    static String canon(Object v) {
        StringBuilder b = new StringBuilder();
        canon(v, b);
        return b.toString();
    }
    private static void canon(Object v, StringBuilder b) {
        if (v instanceof JSONArray) {
            JSONArray a = (JSONArray) v;
            b.append('[');
            for (int i = 0; i < a.length(); i++) { if (i > 0) b.append(','); canon(a.opt(i), b); }
            b.append(']');
        } else if (v instanceof JSONObject) {
            JSONObject o = (JSONObject) v;
            TreeSet<String> keys = new TreeSet<>();
            for (Iterator<String> it = o.keys(); it.hasNext(); ) keys.add(it.next());
            b.append('{');
            for (String k : keys) { b.append(JSONObject.quote(k)).append(':'); canon(o.opt(k), b); b.append(','); }
            b.append('}');
        } else if (v instanceof Number) {
            double d = ((Number) v).doubleValue();
            if (d == Math.rint(d) && Math.abs(d) < 9e15) b.append((long) d); else b.append(d);
        } else b.append(v == null || v == JSONObject.NULL ? "null" : v instanceof String ? JSONObject.quote((String) v) : v.toString());
    }

    // ── transaksi terjadwal ──
    static boolean due(JSONObject r, String today) {
        String last = r.isNull("lastRun") ? "" : r.optString("lastRun");
        if (!r.optBoolean("active") || last.equals(today)) return false;
        String f = r.optString("freq");
        int day = r.optInt("day", 1);
        int months = !Fmt.valid(last) ? -1 : (Fmt.year(today) - Fmt.year(last)) * 12 + Fmt.month(today) - Fmt.month(last);
        if (f.equals("daily")) return true;
        if (f.equals("weekly")) return Fmt.dow(today) == day % 7;      // 7 = Minggu (situs menganggap 0 sebagai Senin)
        if (f.equals("monthly")) return Fmt.day(today) == (day == 0 ? 1 : day);
        if (f.equals("custom")) return Fmt.day(today) == (day == 0 ? 1 : day) && (months < 0 || months >= Math.max(1, r.optInt("interval", 1)));
        if (f.equals("yearly")) return months < 0 || months >= 11;
        return false;
    }
    /** Transaksi rutin yang baru dicatat dan belum diberitahukan. */
    static final ArrayList<String> made = new ArrayList<>();
    /** Hanya dijalankan setelah data terbaru diambil, supaya tidak dobel dengan yang sudah dijalankan di situs. */
    static void runRecurring() {
        String today = Fmt.today();
        if (recurDone.equals(today)) return;
        recurDone = today;
        int n = 0;
        for (int i = 0; i < recurring.length(); i++) {
            JSONObject r = recurring.optJSONObject(i);
            if (r != null && due(r, today)) { runOne(r, today, true); n++; if (listener == null || !App.open) made.add(r.optString("desc") + (flag("hide") ? "" : " " + Fmt.rp(r.optLong("amount")))); }
        }
        if (n > 0) { changed(); if (listener != null) listener.onNote(L.n(n, " transaksi terjadwal dicatat")); }
        else persist();
    }
    static void runOne(JSONObject r, String today, boolean auto) {
        String id = auto ? "rec_" + r.optString("id") + "_" + today : UUID.randomUUID().toString();   // id tetap: dua HP di hari yang sama tidak dobel
        Tx t = new Tx(id, "income".equals(r.optString("type")), r.optString("desc"), r.optString("cat"), r.optString("icon", "💸"), r.optLong("amount"), today, Fmt.nowTime(), 0, "", r.optString("wallet"), "");
        if (find(t.id) == null) {
            ArrayList<Tx> l = new ArrayList<>(txs);
            l.add(0, t);
            Collections.sort(l, ORDER);
            txs = l;
            log("tx_add", t, "Dari transaksi terjadwal");
        }
        try { r.put("lastRun", today); } catch (JSONException e) { /* tidak mungkin */ }
    }

    // ── hitungan ──
    static long[] sum(List<Tx> l) {
        long in = 0, out = 0;
        for (Tx t : l) if (t.income) in += t.amount; else out += t.amount;
        return new long[]{in, out};
    }
    static List<Tx> range(String from, String to) {
        ArrayList<Tx> l = new ArrayList<>();
        for (Tx t : Dompet.txs()) if ((from == null || t.date.compareTo(from) >= 0) && (to == null || t.date.compareTo(to) <= 0)) l.add(t);
        return l;
    }
    static long[] budgetSpent() {
        String ym = Fmt.today().substring(0, 7);
        long[] s = new long[budgets.length()];
        String[] names = new String[s.length];
        for (int i = 0; i < s.length; i++) names[i] = budgets.optJSONObject(i).optString("name");
        for (Tx t : Dompet.txs()) {
            if (t.income || !t.date.startsWith(ym)) continue;
            for (int i = 0; i < s.length; i++) if (t.cat.contains(names[i])) s[i] += t.amount;
        }
        return s;
    }
    private Store() {}
}
