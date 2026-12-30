package id.xdape.app;

import android.view.Gravity;
import android.view.View;
import android.widget.EditText;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.UUID;

/**
 * Dompet: uang dipisah menurut tempatnya (tunai, ATM, dan lainnya). Diatur di Menu, halaman ini saja. Daftarnya
 * disimpan di Store.wallets dan sama dengan situs: [{id, name, emoji}], yang pertama selalu dompet utama, dan kosong
 * selama belum pernah menambah dompet. Transaksi tanpa dompet, atau yang dompetnya sudah dihapus, dihitung di dompet utama,
 * jadi tidak ada uang yang hilang. Dompet utama selalu aktif: semua pemasukan dan pengeluaran masuk ke sana kecuali
 * dipilih lain di form, dan isinya tidak bisa diketik. Dompet lain bisa diaktifkan atau dimatikan (active, di dompet pertama): dompet
 * yang mati disembunyikan di mana-mana (saldo, transaksi, grafik, laporan, pilihan di form) kecuali di halaman ini.
 */
final class Dompet extends Screen.Page {
    static final String MAIN = "utama";
    private static final int MAX = 30;
    Dompet(MainActivity a) { super(a, 4); }
    @Override boolean sub() { return true; }

    // ── data ──
    static boolean on() { return Store.wallets.length() > 0; }
    static int count() { return Math.max(1, Store.wallets.length()); }
    /** Tanda on dan utama hanya untuk versi lama: fiturnya sekarang selalu ada. */
    private static JSONObject main() { try { return new JSONObject().put("id", MAIN).put("name", "Dompet utama").put("emoji", "👛").put("on", true).put("utama", 1); } catch (JSONException e) { return new JSONObject(); } }
    private static JSONObject find(String id) {
        for (int i = 0; i < Store.wallets.length(); i++) { JSONObject o = Store.wallets.optJSONObject(i); if (o != null && o.optString("id").equals(id)) return o; }
        return null;
    }
    static boolean has(String id) { return on() && find(id) != null && actives().contains(id); }
    /** Dompet yang berlaku untuk sebuah id: yang kosong atau sudah dihapus berarti dompet utama. */
    private static String real(String id) { return id.length() > 0 && find(id) != null ? id : MAIN; }
    /** Dompet yang aktif: dompet utama, lalu yang lain menurut urutan diaktifkan. */
    static ArrayList<String> actives() {
        ArrayList<String> l = new ArrayList<>();
        l.add(MAIN);
        JSONObject o = Store.wallets.optJSONObject(0);
        JSONArray v = o == null ? null : o.optJSONArray("active");
        for (int i = 0; v != null && i < v.length(); i++) { String id = v.optString(i); if (find(id) != null && !l.contains(id)) l.add(id); }
        return l;
    }
    /** Nyalakan atau matikan satu dompet; dompet utama tidak bisa dimatikan. */
    static boolean flip(String id) {
        if (id.equals(MAIN)) return false;
        ArrayList<String> l = actives();
        if (!l.remove(id)) l.add(id);
        try { Store.wallets.optJSONObject(0).put("active", new JSONArray(l)); } catch (JSONException | NullPointerException e) { return false; }
        Store.changed();
        return true;
    }
    /** Pengaruh satu pindah uang terhadap jumlah isi beberapa dompet. */
    static long flow(Tx m, List<String> ids) { return (ids.contains(real(m.to)) ? m.amount : 0) - (ids.contains(real(m.wallet)) ? m.amount : 0); }
    /** Dompet pertama selain id. */
    private static String other(String id) { for (String s : actives()) if (!s.equals(id)) return s; for (String[] w : list()) if (!w[0].equals(id)) return w[0]; return id; }
    /** Transaksi yang boleh ditampilkan: milik dompet yang aktif saja. Data lengkapnya tetap di Store.txs. */
    static List<Tx> txs() {
        if (!on()) return Store.txs;
        List<String> act = actives();
        if (act.size() == count()) return Store.txs;
        if (Store.txs == from && count() == fromN && act.equals(fromAct)) return seen;
        ArrayList<Tx> l = new ArrayList<>();
        for (Tx t : Store.txs) if (act.contains(of(t))) l.add(t);
        from = Store.txs; fromAct = act; fromN = count(); seen = l;
        return l;
    }
    private static List<Tx> from, seen;
    private static List<String> fromAct;
    private static int fromN;
    /** Dompet yang ditawarkan di form: yang aktif, ditambah yang sedang dipakai data lama itu. */
    static List<String[]> choices(String... cur) {
        List<String> act = actives();
        for (String c : cur) act.add(real(c));
        ArrayList<String[]> l = new ArrayList<>();
        for (String[] w : list()) if (act.contains(w[0])) l.add(w);
        return l;
    }
    /** Keterangan untuk laporan kalau ada dompet yang tidak ikut; "" kalau semuanya ikut. */
    static String note() {
        if (!on() || actives().size() == count()) return "";
        StringBuilder b = new StringBuilder();
        for (String[] w : choices()) b.append(b.length() == 0 ? "" : ", ").append(w[2]);
        return L.t("Hanya dompet yang aktif: ") + b + ".";
    }
    static String id(String wallet) { return real(wallet); }
    static String of(Tx t) { return real(t.wallet); }
    static String name(String id) { JSONObject o = find(real(id)); return o == null ? L.t("Dompet utama") : L.wallet(o.optString("name")); }
    /** Nama seperti yang tersimpan, untuk log di database. */
    static String nama(String id) { JSONObject o = find(real(id)); return o == null ? "Dompet utama" : o.optString("name"); }
    static String asli(String id) { return emoji(id) + " " + nama(id); }
    static String emoji(String id) { JSONObject o = find(real(id)); return o == null ? "👛" : o.optString("emoji", "👛"); }
    static String label(String id) { return emoji(id) + " " + name(id); }
    /** {id, emoji, nama} */
    static List<String[]> list() {
        ArrayList<String[]> l = new ArrayList<>();
        for (int i = 0; i < Store.wallets.length(); i++) { JSONObject o = Store.wallets.optJSONObject(i); if (o != null) l.add(new String[]{o.optString("id"), o.optString("emoji", "👛"), L.wallet(o.optString("name"))}); }
        if (l.isEmpty()) l.add(new String[]{MAIN, "👛", L.t("Dompet utama")});
        return l;
    }
    /** Isi tiap dompet. until = null berarti sampai sekarang. */
    static HashMap<String, Long> balances(String until) {
        HashMap<String, Long> m = new HashMap<>();
        for (String[] w : list()) m.put(w[0], 0L);
        if (!m.containsKey(MAIN)) m.put(MAIN, 0L);
        for (Tx t : Store.txs) if (until == null || t.date.compareTo(until) <= 0) put(m, of(t), t.signed());
        for (Tx t : Store.moves) if (until == null || t.date.compareTo(until) <= 0) { put(m, real(t.wallet), -t.amount); put(m, real(t.to), t.amount); }
        return m;
    }
    private static void put(HashMap<String, Long> m, String k, long n) { m.put(k, m.get(k) + n); }

    /**
     * Sekali saja per akun (tanda "utama" di dompet pertama, ikut tersimpan di database): transaksi lama yang terlanjur
     * ada di dompet lain dikembalikan ke dompet utama. Catatan isi awal dompet lain tetap di tempatnya.
     */
    static void gather() {
        JSONObject o = Store.wallets.optJSONObject(0);
        if (o == null || o.optInt("utama") > 0) return;
        java.util.HashSet<String> ids = new java.util.HashSet<>();
        for (Tx t : Store.txs) if (!of(t).equals(MAIN) && !(t.income && (t.desc.startsWith("Saldo awal ") || t.desc.startsWith("Tambah saldo ")))) ids.add(t.id);
        try { o.put("utama", 1); } catch (JSONException e) { return; }
        if (ids.isEmpty()) { Store.changed(); return; }
        Store.rewallet(ids, "", "");
        if (Store.listener != null) { Store.listener.onData(); Store.listener.onNote(L.n(ids.size(), " transaksi dipindah ke ") + name(MAIN)); }
    }

    // ── potongan tampilan yang dipakai layar lain ──
    interface Got { void on(String id); }
    /** Pilihan dompet sebaris. */
    static void chips(LinearLayout p, String cur, Got g) {
        HorizontalScrollView hs = new HorizontalScrollView(p.getContext());
        hs.setHorizontalScrollBarEnabled(false);
        LinearLayout r = Ui.row(p.getContext());
        hs.addView(r);
        p.addView(hs, new LinearLayout.LayoutParams(Ui.M, Ui.W));
        paint(r, choices(cur), real(cur), g);
    }
    private static void paint(final LinearLayout r, final List<String[]> l, final String cur, final Got g) {
        r.removeAllViews();
        for (final String[] w : l)
            Ui.add(r, Ui.chip(r.getContext(), w[1] + " " + w[2], w[0].equals(cur), () -> { g.on(w[0]); paint(r, l, w[0], g); }), Ui.W, 42, 0, r.getChildCount() == 0 ? 0 : 8, 0, 0, 0);
    }

    // ── halaman ──
    @Override void fill() {
        body.addView(header(L.t("Dompet"), plus(L.t("Tambah dompet"), () -> { if (count() >= MAX) a.toast(L.t("Paling banyak ") + MAX + L.t(" dompet"), true); else edit(null); })));
        final boolean hide = Store.flag("hide");
        HashMap<String, Long> b = balances(null);
        final List<String> act = actives();
        Ui.add(body, Ui.lines(Ui.text(a, L.t("Transaksi otomatis masuk ke ") + name(MAIN) + L.t(", kecuali dipilih dompet lain saat mencatat. Dompet yang dimatikan disembunyikan, datanya tetap tersimpan."), 15, Ui.sub, 5)), Ui.M, Ui.W, 0, 2, 4, 0, 4);
        for (final String[] w : choices()) {
            LinearLayout c = Ui.row(a), t = Ui.col(a);
            c.setBackground(Ui.tap(Ui.surface, 20));
            Ui.pad(c, 14, 13, 6, 13);
            Ui.add(c, Ui.emoji(a, w[1], Ui.NOTE, 46), 46, 46, 0, 0, 0, 13, 0);
            t.addView(Ui.one(Ui.text(a, w[2], 14, Ui.sub, 7)));
            long n = b.get(w[0]);
            Ui.add(t, Ui.fit(a, hide ? "Rp ••••" : Fmt.signed(n), 18, n < 0 && !hide ? Ui.red : Ui.text, 9), 6);
            Ui.grow(c, t, 0);
            if (w[0].equals(MAIN)) Ui.add(c, Ui.text(a, L.t("Selalu aktif"), 13.5f, Ui.muted, 7), Ui.W, Ui.W, 0, 8, 0, 0, 0);
            else Ui.add(c, toggle(w, true), 50, 30, 0, 8, 0, 0, 0);
            Ui.add(c, Ui.iconBtn(a, "pencil", Ui.muted, L.t("Ubah ") + w[2], () -> { JSONObject o = find(w[0]); edit(o == null ? main() : o); }), 42, 46, 0, 2, 0, 0, 0);
            Ui.press(c, () -> { History.walletOnly(w[0]); a.showTab(1); });
            Ui.add(body, c, 8);
        }
        final boolean two = act.size() > 1;
        if (count() < 2) {
            Ui.add(body, Ui.lines(Ui.text(a, L.t("Tambah dompet lain dengan tombol + di atas, misalnya ATM atau e-wallet."), 15, Ui.muted, 5)), Ui.M, Ui.W, 0, 4, 14, 4, 0);
        } else if (two) {
            LinearLayout r = Ui.row(a);
            Ui.grow(r, Ui.btn(a, L.t("Pindah uang"), true, () -> move(null)), 0);
            Ui.grow(r, Ui.btn(a, L.t("Pindah transaksi"), false, () -> new Many()), 10);
            Ui.add(body, r, 14);
        }
        if (act.size() < count()) {
            section(L.t("Dimatikan"));
            for (final String[] w : list()) {
                if (act.contains(w[0])) continue;
                LinearLayout c = Ui.row(a);
                c.setBackground(Ui.box(Ui.surface, 18));
                Ui.pad(c, 14, 9, 14, 9);
                Ui.add(c, Ui.one(Ui.text(a, w[1] + "  " + w[2], 14.5f, Ui.muted, 7)), 0, Ui.W, 1, 0, 0, 0, 0);
                Ui.add(c, toggle(w, false), 50, 30, 0, 8, 0, 0, 0);
                Ui.add(body, c, 8);
            }
            if (!two) Ui.add(body, Ui.lines(Ui.text(a, L.t("Untuk memindah uang atau transaksi, nyalakan dulu dompet tujuannya."), 14, Ui.muted, 5)), Ui.M, Ui.W, 0, 4, 10, 4, 0);
        }
        int shown = 0;
        for (final Tx m : Store.moves) {
            if (!act.contains(real(m.wallet)) || !act.contains(real(m.to))) continue;           // dompet yang mati tidak disebut di mana pun
            if (real(m.wallet).equals(real(m.to))) continue;           // salah satu dompetnya sudah dihapus: tidak ada yang berpindah lagi
            if (shown == 0) section(L.t("Riwayat pindah uang"));
            if (++shown > 50) break;
            LinearLayout c = Ui.row(a), t = Ui.col(a);
            c.setBackground(Ui.tap(Ui.surface, 18));
            Ui.pad(c, 14, 12, 14, 12);
            t.addView(Ui.one(Ui.text(a, label(m.wallet) + " → " + label(m.to), 14.5f, Ui.text, 7)));
            Ui.add(t, Ui.text(a, Fmt.tgl(m.date) + (m.time.length() > 0 ? " · " + m.time : ""), 13.5f, Ui.muted, 5), 5);
            Ui.grow(c, t, 0);
            Ui.add(c, Ui.text(a, hide ? "••••" : Fmt.num(m.amount), 14.5f, Ui.text, 8), Ui.W, Ui.W, 0, 10, 0, 0, 0);
            Ui.press(c, () -> move(m));
            Ui.add(body, c, 8);
        }
    }

    private Charts.Toggle toggle(final String[] w, final boolean me) {
        final Charts.Toggle g = new Charts.Toggle(a, me);
        g.setContentDescription((me ? L.t("Nonaktifkan ") : L.t("Aktifkan ")) + w[2]);
        Ui.press(g, () -> {
            g.flip();
            App.main.postDelayed(() -> flip(w[0]), 220);
        });
        return g;
    }
    /** Tambah (o = null) atau ubah dompet. */
    private void edit(final JSONObject o) {
        final Sheet s = new Sheet(a, o == null ? L.t("Dompet baru") : L.t("Ubah dompet"), false);
        LinearLayout r = Ui.row(a), l = Ui.col(a), n = Ui.col(a);
        r.setGravity(Gravity.TOP);
        Form.label(l, "Emoji");
        final EditText em = Form.input(a, "💳", android.text.InputType.TYPE_CLASS_TEXT, 200);
        em.setGravity(Gravity.CENTER);
        Ui.size(em, 24);
        Ui.pad(em, 4, 0, 4, 0);
        if (o != null) em.setText(o.optString("emoji"));
        one(em);
        l.addView(em, new LinearLayout.LayoutParams(Ui.M, Ui.W));
        final EditText nm = Form.words(n, L.t("Nama dompet"), L.t("Contoh: ATM"), o == null ? "" : L.wallet(o.optString("name")));
        Ui.add(r, l, 76, Ui.W, 0, 0, 0, 0, 0);
        Ui.grow(r, n, 10);
        s.body.addView(r);
        Ui.add(s.body, Ui.lines(Ui.text(a, L.t("Emoji diketik lewat keyboard HP, bebas pilih yang mana saja."), 14, Ui.muted, 5)), Ui.M, Ui.W, 0, 2, 8, 0, 0);
        final long free = Math.max(0, balances(null).get(MAIN));
        final boolean isMain = o != null && o.optString("id").equals(MAIN);
        LinearLayout money = Ui.col(a);
        if (!isMain) s.body.addView(money);                                    // isi dompet utama hanya dari transaksi, tidak bisa ditambah di sini
        else Ui.add(s.body, Ui.lines(Ui.text(a, L.t("Isinya dihitung otomatis dari seluruh transaksi, jadi tidak perlu ditambah."), 15, Ui.sub, 5)), Ui.M, Ui.W, 0, 2, 14, 0, 0);
        final EditText amt = Form.money(money, o == null ? L.t("Uang di dompet ini sekarang (boleh kosong)") : L.t("Tambah uang ke dompet ini (boleh kosong)"), 0);
        final boolean[] fromMain = {false};              // asal uangnya: uang baru (dicatat sebagai pemasukan) atau dipindah dari dompet utama
        final LinearLayout src = Ui.row(a);
        final TextView note = Ui.lines(Ui.text(a, "", 14, Ui.muted, 5));
        Ui.add(money, src, 10);
        Ui.add(money, note, Ui.M, Ui.W, 0, 2, 8, 0, 0);
        source(src, note, fromMain);
        LinearLayout f = Ui.row(a);
        if (o != null && !o.optString("id").equals(MAIN)) {
            android.widget.ImageView del = Ui.iconBtn(a, "trash-2", Ui.red, L.t("Hapus dompet"), () -> Sheet.confirm(a, L.t("Hapus dompet?"), o.optString("name") + L.t(" dihapus. Uang dan transaksinya pindah ke ") + name(MAIN) + L.t(", tidak ada catatan yang hilang."), L.t("Hapus"), true, 0, () -> {
                a.close(s); Store.wallets = Budget.without(Store.wallets, o); Store.changed(); a.toast(L.t("Dompet dihapus")); }));
            del.setBackground(Ui.tap(Ui.redBg, 17));
            Ui.add(f, del, 54, 54, 0, 0, 0, 10, 0);
        }
        Ui.grow(f, Ui.btn(a, L.t("Simpan"), true, () -> {
            String name = nm.getText().toString().trim(), e = em.getText().toString().trim();
            if (name.length() == 0) { a.toast(L.t("Isi nama dompet"), true); return; }
            if (name.length() > 30) { a.toast(L.t("Nama dompet paling panjang 30 huruf"), true); return; }
            for (String[] w : list()) if (w[2].equalsIgnoreCase(name) && (o == null || !w[0].equals(o.optString("id")))) { a.toast(L.t("Sudah ada dompet bernama ") + w[2], true); return; }
            long x = Fmt.digits(amt.getText());
            if (fromMain[0] && x > free) { a.toast(name(MAIN) + L.t(" hanya berisi ") + Fmt.rp(free) + L.t(". Pilih Uang baru kalau belum pernah dicatat"), true); return; }
            String id = o == null ? UUID.randomUUID().toString() : o.optString("id");
            try {
                if (!on()) Store.wallets.put(isMain ? o : main());
                Store.wallets.optJSONObject(0).put("on", true);
                JSONObject v = o == null ? new JSONObject().put("id", id) : o;
                v.put("name", name.equals(L.t("Dompet utama")) ? "Dompet utama" : name).put("emoji", e.length() > 0 ? e : o == null ? "💳" : "👛");
                if (o == null) {                                               // dompet baru langsung aktif, jadi bisa dipilih di transaksi
                    ArrayList<String> act = actives();
                    act.add(id);
                    Store.wallets.put(v);
                    Store.wallets.optJSONObject(0).put("active", new JSONArray(act));
                }
            } catch (JSONException y) { return; }
            a.close(s);
            if (x <= 0) Store.changed();
            else if (fromMain[0]) { Store.move(null, moveTx(null, MAIN, id, x, Fmt.today())); Reminder.pindah(a, Reminder.uang(x), name(MAIN), name); }
            else { Tx baru = new Tx(UUID.randomUUID().toString(), true, (o == null ? "Saldo awal " : "Tambah saldo ") + name, "💵 Pendapatan Lainnya", "💵", x, Fmt.today(), Fmt.nowTime(), 0, "", id, ""); Store.add(baru, null); Reminder.catat(a, baru); }
            a.toast(o == null ? L.t("Dompet ditambahkan. Bisa dipilih saat mencatat transaksi") : L.t("Dompet disimpan"));
        }), 0);
        s.footer(f);
        a.open(s);
    }
    private void source(final LinearLayout r, final TextView note, final boolean[] main) {
        r.removeAllViews();
        Ui.add(r, Ui.chip(a, L.t("Uang baru"), !main[0], () -> { main[0] = false; source(r, note, main); }), Ui.W, 42, 0, 0, 0, 0, 0);
        Ui.add(r, Ui.chip(a, L.t("Dari ") + name(MAIN), main[0], () -> { main[0] = true; source(r, note, main); }), Ui.W, 42, 0, 8, 0, 0, 0);
        note.setText(main[0] ? L.t("Dipindah dari ") + label(MAIN) + (Store.flag("hide") ? "" : L.t(" yang berisi ") + Fmt.signed(balances(null).get(MAIN))) + L.t(". Isi ") + name(MAIN) + L.t(" ikut berkurang.")
                : L.t("Uang yang belum pernah dicatat. Masuk sebagai pemasukan ke dompet ini."));
    }
    private static Tx moveTx(Tx old, String from, String to, long n, String date) {
        return new Tx(old == null ? UUID.randomUUID().toString() : old.id, false, L.t("Pindah uang"), "", "", n, date, old == null ? Fmt.nowTime() : old.time, 0, "", from, to);
    }

    /** Pindah uang antar dompet: baru (m = null) atau mengubah yang lama. */
    private void move(final Tx m) {
        final Sheet s = new Sheet(a, m == null ? L.t("Pindah uang") : L.t("Ubah pindah uang"), false);
        final String[] v = {m == null ? MAIN : real(m.wallet), m == null ? other(MAIN) : real(m.to), m == null ? Fmt.today() : m.date};
        final LinearLayout two = Ui.col(a);
        s.body.addView(two);
        final EditText amt = Form.money(s.body, L.t("Jumlah (Rp)"), m == null ? 0 : m.amount);
        ends(two, v, m);
        final TextView[] t = new TextView[1];
        t[0] = Form.picker(s.body, L.t("Tanggal"), "calendar", Fmt.tgl(v[2]), () -> TxForm.date(a, v[2], d -> { v[2] = d; t[0].setText(Fmt.tgl(d)); }));
        LinearLayout f = Ui.row(a);
        if (m != null) {
            android.widget.ImageView del = Ui.iconBtn(a, "trash-2", Ui.red, L.t("Hapus pindah uang"), () -> Sheet.confirm(a, L.t("Hapus pindah uang?"), Fmt.rp(m.amount) + L.t(" kembali ke ") + name(m.wallet) + ".", L.t("Hapus"), true, 0, () -> { a.close(s); Store.move(m, null); a.toast(L.t("Pindah uang dihapus")); }));
            del.setBackground(Ui.tap(Ui.redBg, 17));
            Ui.add(f, del, 54, 54, 0, 0, 0, 10, 0);
        }
        Ui.grow(f, Ui.btn(a, m == null ? L.t("Pindahkan") : L.t("Simpan"), true, () -> {
            long n = Fmt.digits(amt.getText());
            if (n <= 0) { a.toast(L.t("Isi jumlah uangnya"), true); return; }
            if (v[0].equals(v[1])) { a.toast(L.t("Pilih dua dompet yang berbeda"), true); return; }
            if (n > free(v[0], m)) { a.toast(name(v[0]) + L.t(" hanya berisi ") + Fmt.signed(free(v[0], m)), true); return; }
            a.close(s);
            Store.move(m, moveTx(m, v[0], v[1], n, v[2]));
            a.toast(Fmt.rp(n) + L.t(" dipindah ke ") + name(v[1]));
            Reminder.pindah(a, Reminder.uang(n), name(v[0]), name(v[1]));
        }), 0);
        s.footer(f);
        a.open(s);
    }
    /** Isi dompet, tanpa menghitung pindah uang yang sedang diubah. */
    private static long free(String id, Tx m) {
        long n = balances(null).get(id);
        if (m != null) { if (real(m.wallet).equals(id)) n += m.amount; if (real(m.to).equals(id)) n -= m.amount; }
        return n;
    }
    private void ends(final LinearLayout p, final String[] v, final Tx m) {
        p.removeAllViews();
        String[] cap = {L.t("Dari"), L.t("Ke")};
        for (int i = 0; i < 2; i++) {
            final int k = i;
            Form.label(p, cap[i] + (i == 0 && !Store.flag("hide") ? L.t(", berisi ") + Fmt.signed(free(v[0], m)) : ""));
            chips(p, v[i], id -> {
                if (id.equals(v[1 - k])) v[1 - k] = v[k];            // memilih dompet yang sama: keduanya bertukar
                v[k] = id;
                ends(p, v, m);
            });
        }
    }

    /** Pindah banyak transaksi sekaligus ke dompet lain. Uangnya ikut, karena isi dompet dihitung dari transaksinya. */
    private final class Many {
        private final Sheet s = new Sheet(a, L.t("Pindah transaksi"), true);
        private final String[] v = {MAIN, other(MAIN)};
        private final java.util.HashSet<String> sel = new java.util.HashSet<>();
        private final ArrayList<Tx> found = new ArrayList<>();
        private final LinearLayout two = Ui.col(a), rows = Ui.col(a);
        private final TextView all = Ui.text(a, "", 14, Ui.link, 7), info = Ui.text(a, "", 15, Ui.sub, 7), after = Ui.center(Ui.lines(Ui.text(a, "", 14, Ui.sub, 5))), go;
        private final EditText q = Form.input(a, L.t("Cari catatan atau kategori"), android.text.InputType.TYPE_CLASS_TEXT, 60);
        private int max = 40;

        Many() {
            s.body.addView(two);
            Ui.add(s.body, q, 14);
            Form.watch(q, () -> { max = 40; find(); });
            LinearLayout h = Ui.row(a);
            Ui.grow(h, Ui.one(info), 0);
            Ui.pad(all, 10, 12, 2, 12);
            Ui.press(all, () -> { if (every()) for (Tx t : found) sel.remove(t.id); else for (Tx t : found) sel.add(t.id); draw(); });
            h.addView(all);
            Ui.add(s.body, h, 6);
            s.body.addView(rows);
            LinearLayout f = Ui.col(a);
            f.addView(after);
            go = Ui.btn(a, L.t("Pindahkan"), true, this::save);
            Ui.add(f, go, 8);
            s.footer(f);
            ends();
            a.open(s);
        }
        private void ends() {
            two.removeAllViews();
            for (int i = 0; i < 2; i++) {
                final int k = i;
                Form.label(two, i == 0 ? L.t("Dari") : L.t("Ke"));
                chips(two, v[i], id -> {
                    String was = v[0];
                    if (id.equals(v[1 - k])) v[1 - k] = v[k];
                    v[k] = id;
                    if (!was.equals(v[0])) { sel.clear(); max = 40; }
                    ends();
                });
            }
            find();
        }
        private void find() {
            String w = q.getText().toString().trim().toLowerCase();
            found.clear();
            for (Tx t : Store.txs) if (of(t).equals(v[0]) && (w.length() == 0 || t.matches(w))) found.add(t);
            draw();
        }
        private boolean every() { for (Tx t : found) if (!sel.contains(t.id)) return false; return !found.isEmpty(); }
        private void draw() {
            rows.removeAllViews();
            for (int i = 0; i < Math.min(max, found.size()); i++) {
                final Tx t = found.get(i);
                LinearLayout r = Ui.row(a);
                Ui.pad(r, 10, 0, 0, 0);
                final android.widget.ImageView c = Ui.icon(a, "check", Ui.INK, 16);
                Ui.add(r, c, 24, 24, 0, 0, 0, 2, 0);
                TxRow x = new TxRow(a);
                x.bind(t, true);
                Ui.grow(r, x, 0);
                mark(r, c, sel.contains(t.id));
                Ui.press(r, () -> { if (!sel.remove(t.id)) sel.add(t.id); mark(r, c, sel.contains(t.id)); sum(); });
                Ui.add(rows, r, 6);
            }
            if (found.isEmpty()) rows.addView(Ui.center(Ui.text(a, q.length() > 0 ? L.t("Tidak ditemukan") : L.t("Belum ada transaksi di dompet ini"), 14, Ui.muted, 5)));
            else if (found.size() > max) Ui.add(rows, Ui.btn(a, L.t("Tampilkan lagi"), false, () -> { max += 100; draw(); }), 12);
            sum();
        }
        private void mark(LinearLayout r, android.widget.ImageView c, boolean on) {
            r.setBackground(Ui.tap(on ? Ui.raised : Ui.surface, 20));
            Ui.pad(r, 12, 0, 12, 0);
            c.setBackground(on ? Ui.box(Ui.NOTE, 8) : Ui.box(Ui.raised, 8, Ui.muted));
            c.setImageDrawable(new Icon("check", on ? Ui.INK : 0, Ui.dp(16), 3f));
            c.setContentDescription(on ? L.t("Dipilih") : L.t("Belum dipilih"));
        }
        private void sum() {
            info.setText(L.n(found.size(), " transaksi"));
            all.setText(every() ? L.t("Batal pilih semua") : L.t("Pilih semua"));
            all.setVisibility(found.isEmpty() ? View.GONE : View.VISIBLE);
            long net = 0;
            int n = 0;
            for (Tx t : Store.txs) if (sel.contains(t.id)) { net += t.signed(); n++; }
            go.setText(n == 0 ? L.t("Pilih transaksinya dulu") : L.t("Pindahkan ") + L.n(n, " transaksi"));
            go.setAlpha(n == 0 ? .5f : 1);
            HashMap<String, Long> b = balances(null);
            after.setVisibility(n == 0 || Store.flag("hide") ? View.GONE : View.VISIBLE);
            after.setText(L.t("Isi setelah dipindah: ") + name(v[0]) + " " + Fmt.signed(b.get(v[0]) - net) + ", " + name(v[1]) + " " + Fmt.signed(b.get(v[1]) + net));
        }
        private void save() {
            if (s.closing) return;
            if (sel.isEmpty()) { a.toast(L.t("Pilih transaksinya dulu"), true); return; }
            int n = sel.size();
            a.close(s);
            Store.rewallet(sel, v[0], v[1]);
            a.toast(L.n(n, " transaksi dipindah ke ") + name(v[1]));
            Reminder.pindah(a, L.n(n, " transaksi"), name(v[0]), name(v[1]));
        }
    }

    // ── kolom emoji: hanya satu, yang terakhir diketik ──
    private static void one(final EditText e) {
        final boolean[] busy = {false};
        Form.watch(e, () -> {
            if (busy[0]) return;
            String s = e.getText().toString(), k = last(s.substring(0, Math.max(0, Math.min(s.length(), e.getSelectionEnd() < 0 ? s.length() : e.getSelectionEnd()))));
            if (k.length() == 0) k = last(s);
            if (k.equals(s)) return;
            busy[0] = true;
            e.setText(k);
            e.setSelection(e.length());
            busy[0] = false;
        });
    }
    /** Satu emoji (atau huruf) utuh paling akhir. Emoji bisa tersusun dari beberapa kode: warna kulit, keluarga, bendera. */
    static String last(String s) {
        s = s.trim();
        int start = 0, i = 0, flags = 0;
        boolean glue = false;
        while (i < s.length()) {
            int c = s.codePointAt(i);
            boolean flag = c >= 0x1F1E6 && c <= 0x1F1FF;
            boolean tail = c == 0x200D || c == 0x20E3 || c >= 0xFE00 && c <= 0xFE0F || c >= 0x1F3FB && c <= 0x1F3FF || c >= 0xE0020 && c <= 0xE007F || Character.getType(c) == Character.NON_SPACING_MARK;
            if (i > 0 && !tail && !glue && !(flag && flags % 2 == 1)) { start = i; flags = 0; }
            if (flag) flags++; else flags = 0;
            glue = c == 0x200D;
            i += Character.charCount(c);
        }
        String k = s.substring(start);
        return k.length() > 32 ? "" : k;
    }
}
