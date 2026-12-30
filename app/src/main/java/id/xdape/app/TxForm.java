package id.xdape.app;

import android.view.Gravity;
import android.view.View;
import android.widget.EditText;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.UUID;

/** Form catat / ubah transaksi. */
final class TxForm {
    interface Got { void on(String date); }
    private final MainActivity a;
    private final Sheet s;
    private final Tx old;                  // null = transaksi baru
    private final String note;
    private boolean income, picked;        // picked = kategori dipilih sendiri, jangan ditebak lagi
    private String cat, date, svc, wallet;
    private final EditText amt, desc;
    private EditText km;
    private final LinearLayout chips, extra;
    private final TextView days;
    private TextView hint;

    static void date(MainActivity a, String cur, final Got g) {
        Kalender.pick(a, cur, g::on);
    }
    /** fill = isi awal dari scan struk (belum tersimpan). */
    static void open(MainActivity a, Tx old, boolean income, Tx fill) { new TxForm(a, old, income, fill); }

    private TxForm(MainActivity act, Tx old, boolean inc, Tx fill) {
        a = act;
        this.old = old;
        Tx v = old != null ? old : fill;
        note = fill != null ? "Dari scan struk" : null;
        income = v != null ? v.income : inc;
        cat = v != null ? v.cat : "";
        date = v != null ? v.date : Fmt.today();
        svc = v != null ? v.svc : "";
        wallet = old != null ? old.wallet : v != null && v.wallet.length() > 0 ? v.wallet : "";
        picked = v != null;
        s = new Sheet(a, old != null ? L.t("Ubah transaksi") : fill != null ? L.t("Hasil scan") : L.t("Catat transaksi"), true);
        s.lock(() -> fill != null || filled());
        View scan = null;
        if (old == null && fill == null) {
            android.widget.ImageView i = new android.widget.ImageView(a);
            i.setImageDrawable(new Icon("m-scan", Ui.text, Ui.dp(23), 2.2f));
            i.setScaleType(android.widget.ImageView.ScaleType.CENTER);
            i.setBackground(Ui.tap(Ui.tema.card, 23));
            i.setContentDescription(L.t("Scan struk"));
            Ui.press(i, () -> { a.close(s); Scan.open(a); });
            scan = i;
        }
        LinearLayout top = s.crown(scan);
        Form.Two two = new Form.Two(a, L.t("Uang keluar"), L.t("Uang masuk"), income, () -> { income = !income; cat = ""; svc = ""; picked = false; guess(); chips(); extra(); tint(); });
        two.setBackground(Ui.box(Ui.tema.card, 26));
        Ui.add(top, two, 10);

        LinearLayout big = Ui.row(a);
        big.setGravity(Gravity.CENTER);
        rp = Ui.text(a, "Rp ", 44, Ui.text, 9);
        big.addView(rp);
        amt = Form.input(a, "0", android.text.InputType.TYPE_CLASS_NUMBER, 20);
        amt.setBackground(null);
        amt.setTypeface(Ui.font(9));
        amt.setMinHeight(0);
        amt.setIncludeFontPadding(false);
        amt.setShowSoftInputOnFocus(false);                    // angkanya diketik lewat tombol besar di bawah
        amt.setCursorVisible(false);
        Ui.pad(amt, 0, 0, 0, 0);
        Form.thousands(amt, this::fit);
        if (v != null && v.amount > 0) amt.setText(Fmt.num(v.amount));
        big.addView(amt, new LinearLayout.LayoutParams(Ui.W, Ui.W));
        big.setMinimumHeight(Ui.dp(50));
        big.setOnClickListener(x -> pad(true));
        Ui.add(top, big, 6);

        // ── kategori: ketik untuk mencari, atau pilih yang sering dipakai ──
        LinearLayout f = Ui.row(a);
        f.setBackground(Ui.box(Ui.surface, 18));
        f.setMinimumHeight(Ui.dp(50));
        Ui.pad(f, 16, 0, 5, 0);
        Ui.add(f, Ui.icon(a, "search", Ui.sub, 20), 21, 21, 0, 0, 0, 10, 0);
        find = Form.input(a, L.t("Ketik kategori"), android.text.InputType.TYPE_CLASS_TEXT, 40);
        find.setBackground(null);
        find.setMinHeight(Ui.dp(50));
        Ui.pad(find, 0, 0, 8, 0);
        Form.watch(find, this::chips);
        Ui.grow(f, find, 0);
        LinearLayout all = Ui.row(a);
        all.setGravity(Gravity.CENTER);
        all.setBackground(Ui.tap(Ui.raised, 20));
        Ui.pad(all, 12, 0, 13, 0);
        Ui.add(all, Ui.icon(a, "grid", Ui.link, 17), 17, 17, 0, 0, 0, 6, 0);
        all.addView(Ui.text(a, L.t("Semua"), 15, Ui.link, 7));
        all.setContentDescription(L.t("Semua kategori"));
        Ui.press(all, () -> CatPick.open(a, income, cat, c -> { if (!c.equals(cat)) svc = ""; cat = c; picked = true; clear(); chips(); extra(); }));
        Ui.add(f, all, Ui.W, 40, 0, 0, 0, 0, 0);
        s.body.addView(f, new LinearLayout.LayoutParams(Ui.M, Ui.W));
        chips = Ui.col(a);
        Ui.add(s.body, chips, 10);
        extra = Ui.col(a);                               // tepat di bawah kategori: langsung terlihat begitu kategorinya dipilih
        s.body.addView(extra);

        desc = Form.input(a, L.t("Untuk apa? Contoh: makan siang"), android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_FLAG_CAP_SENTENCES | android.text.InputType.TYPE_TEXT_FLAG_MULTI_LINE, Tx.DESC);
        Ui.pad(desc, 16, 13, 16, 13);
        desc.setMinHeight(Ui.dp(50));
        desc.setLineSpacing(0, 1.25f);
        if (v != null) desc.setText(v.desc);
        Ui.add(s.body, desc, 10);
        Nomor.on(desc);
        Form.watch(desc, () -> { if (guess()) { chips(); extra(); } });

        LinearLayout w = Ui.row(a);
        days = small(w, "m-riwayat", 0, () -> date(a, date, d -> { date = d; days(); }));
        ((View) days.getParent()).setContentDescription(L.t("Pilih tanggal"));
        if (Dompet.on() && Dompet.choices(wallet).size() > 1) {
            purse = small(w, "", 10, () -> {
                final List<String[]> l = Dompet.choices(wallet);
                String[] o = new String[l.size()];
                int at = 0;
                for (int i = 0; i < o.length; i++) { o[i] = l.get(i)[1] + " " + l.get(i)[2]; if (l.get(i)[0].equals(Dompet.id(wallet))) at = i; }
                Sheet.choose(a, income ? L.t("Masuk ke dompet") : L.t("Pakai dompet"), o, at, i -> { wallet = l.get(i)[0]; days(); });
            });
            ((View) purse.getParent()).setContentDescription(L.t("Pilih dompet"));
        }
        Ui.add(s.body, w, 10);
        chips(); extra(); days(); tint(); fit();
        if (v != null && v.km > 0 && km != null) km.setText(Fmt.num(v.km));

        start = sign();

        // ── tombol angka dan simpan ──
        Ui.pad(s.body, 20, 14, 20, 8);
        Ui.pad(s.foot, 20, 4, 20, 16);
        keys = Ui.col(a);
        s.foot.setVisibility(View.VISIBLE);
        s.foot.addView(keys, new LinearLayout.LayoutParams(Ui.M, Ui.W));
        String[] k = {"1", "2", "3", "4", "5", "6", "7", "8", "9", "000", "0", ""};
        for (int i = 0; i < 12; i += 3) {
            LinearLayout r = Ui.row(a);
            for (int j = i; j < i + 3; j++) Ui.add(r, key(k[j]), 0, Ui.M, 1, j == i ? 0 : 4, 0, 0, 0);
            keys.addView(r, new LinearLayout.LayoutParams(Ui.M, Ui.dp(42)));
        }
        LinearLayout g = Ui.row(a);
        if (old != null) {
            android.widget.ImageView del = Ui.iconBtn(a, "trash-2", Ui.red, L.t("Hapus transaksi"), () -> Sheet.confirm(a, L.t("Hapus transaksi?"), old.title() + ", " + Fmt.rp(old.amount) + L.t(". Tindakan ini juga menghapusnya dari database."), L.t("Hapus"), true, 0, () -> {
                a.close(s); Store.remove(old); a.toast(L.t("Transaksi dihapus")); }));
            del.setBackground(Ui.tap(Ui.redBg, 28));
            Ui.add(g, del, 56, 56, 0, 0, 0, 10, 0);
        } else if (fill == null) Ui.add(g, Ui.btn(a, L.t("Simpan & lagi"), false, () -> save(true)), 0, Ui.W, 1, 0, 0, 10, 0);
        Ui.add(g, Ui.btn(a, L.t("Simpan"), true, () -> save(false)), 0, Ui.W, 1.35f, 0, 0, 0, 0);
        Ui.add(s.foot, g, 8);
        s.edges = this::pad;
        pad();
        a.open(s);
    }
    private TextView rp, purse;
    private EditText find;
    private LinearLayout keys;

    private TextView small(LinearLayout w, String icon, int left, Runnable r) {
        LinearLayout l = Ui.row(a);
        l.setBackground(Ui.tap(Ui.surface, 18));
        Ui.pad(l, 14, 0, 12, 0);
        if (icon.length() > 0) {
            android.widget.ImageView i = new android.widget.ImageView(a);
            i.setImageDrawable(new Icon(icon, Ui.link, Ui.dp(21), 2f));
            Ui.add(l, i, 21, 21, 0, 0, 0, 9, 0);
        }
        TextView t = Ui.grow(l, Ui.fit(a, "", 16, Ui.text, 7), 0);
        Ui.press(l, r);
        Ui.add(w, l, 0, 50, 1, left, 0, 0, 0);
        return t;
    }
    private View key(final String k) {
        View v;
        if (k.length() == 0) { android.widget.ImageView i = new android.widget.ImageView(a); i.setImageDrawable(new Icon("backspace", Ui.text, Ui.dp(23), 2.1f)); i.setScaleType(android.widget.ImageView.ScaleType.CENTER); v = i; }
        else v = Ui.center(Ui.text(a, k, 21, Ui.text, 7));
        v.setContentDescription(k.length() == 0 ? L.t("Hapus satu angka") : k);
        v.setBackground(Ui.tap(0, 18));
        Ui.press(v, () -> {
            v.performHapticFeedback(android.view.HapticFeedbackConstants.KEYBOARD_TAP);
            long n = Fmt.digits(amt.getText());
            String x = n == 0 ? "" : "" + n;
            x = k.length() == 0 ? x.substring(0, Math.max(0, x.length() - 1)) : x.length() + k.length() > 12 ? x : x + k;
            amt.setText(x.length() == 0 || Long.parseLong(x) == 0 ? "" : Fmt.num(Long.parseLong(x)));
            amt.setSelection(amt.length());
        });
        if (k.length() == 0) v.setOnLongClickListener(x -> { amt.setText(""); return true; });
        return v;
    }
    /** Tombol angka disembunyikan selama keyboard HP terbuka, dan tingginya mengikuti sisa layar. */
    private void pad() { pad(!a.typing()); }
    private void pad(boolean on) {
        if (on && a.typing()) Form.hide(s);
        keys.setVisibility(on ? View.VISIBLE : View.GONE);
        float tall = a.getResources().getDisplayMetrics().heightPixels / Ui.density, room = tall - (a.top + a.bottom) / Ui.density - 186 - 306 - 88;
        int h = Ui.dp(Math.max(36, Math.min(42, room / 4)));
        for (int i = 0; i < keys.getChildCount(); i++) { View r = keys.getChildAt(i); if (r.getLayoutParams().height != h) { r.getLayoutParams().height = h; r.requestLayout(); } }
    }
    /** Angka mengecil supaya tetap satu baris. */
    private void fit() {
        int n = amt.length();
        float z = n > 13 ? 28 : n > 11 ? 32 : n > 9 ? 36 : 40;
        Ui.size(amt, z); Ui.size(rp, z);
    }
    private void clear() { if (find.length() > 0) find.setText(""); Form.hide(s); }

    private void tint() {
        int c = income ? Ui.green : Ui.red;
        amt.setTextColor(c); amt.setHintTextColor(c); rp.setTextColor(c);
    }
    private void days() {
        String t = Fmt.today();
        days.setText(date.equals(t) ? L.t("Hari ini") : date.equals(Fmt.plus(t, -1)) ? L.t("Kemarin") : Fmt.HR[Fmt.dow(date)] + ", " + Fmt.day(date) + " " + Fmt.BLN[Fmt.month(date)] + (date.startsWith(t.substring(0, 4)) ? "" : " " + date.substring(0, 4)));
        if (purse != null) purse.setText(Dompet.label(wallet));
    }

    /** Tebak kategori dari keterangan: catatan lama yang sama lebih dulu, lalu kata kunci. */
    private boolean guess() {
        if (picked) return false;
        String q = desc.getText().toString().trim().toLowerCase(), found = "";
        if (q.length() >= 3) {
            for (Tx t : Store.txs) if (t.income == income && t.desc.toLowerCase().equals(q)) { found = t.cat; break; }
            if (found.length() == 0) for (String w : q.split("[^a-z0-9]+")) {
                if (w.length() < 3) continue;
                for (Cats.Cat c : CatPick.all(income)) if (found.length() == 0 && (" " + Cats.words(c) + " " + c.name.toLowerCase() + " ").contains(" " + w + " ")) found = c.val;
            }
        }
        if (found.equals(cat)) return false;
        cat = found;
        svc = "";
        return true;
    }

    private void chips() {
        chips.removeAllViews();
        final HashMap<String, Integer> n = new HashMap<>();
        int seen = 0;
        for (Tx t : Store.txs) { if (t.income != income) continue; if (++seen > 150) break; Integer k = n.get(t.cat); n.put(t.cat, k == null ? 1 : k + 1); }
        ArrayList<Cats.Cat> l = new ArrayList<>(CatPick.all(income));
        Collections.sort(l, (x, y) -> (n.containsKey(y.val) ? n.get(y.val) : 0) - (n.containsKey(x.val) ? n.get(x.val) : 0));
        List<String> show = new ArrayList<>();
        String q = find.getText().toString().trim().toLowerCase();
        if (q.length() > 0) {
            for (Cats.Cat c : l) if (c.name.toLowerCase().contains(q) || Cats.say(c.val).toLowerCase().contains(q)) show.add(c.val);
            for (Cats.Cat c : l) if (!show.contains(c.val) && (" " + Cats.words(c)).contains(" " + q)) show.add(c.val);
        } else {
            if (cat.length() > 0) show.add(cat);
            for (Cats.Cat c : l) if (show.size() < 7 && !show.contains(c.val)) show.add(c.val);
        }
        if (show.isEmpty()) { TextView no = Ui.text(a, L.t("Tidak ada kategori yang cocok"), 15, Ui.sub, 5); no.setGravity(Gravity.CENTER_VERTICAL); chips.addView(no, new LinearLayout.LayoutParams(Ui.M, Ui.dp(44))); return; }
        HorizontalScrollView hs = new HorizontalScrollView(a);
        hs.setHorizontalScrollBarEnabled(false);
        LinearLayout r = Ui.row(a);
        for (int i = 0; i < show.size(); i++) {
            final String c = show.get(i);
            final boolean on = c.equals(cat);
            LinearLayout b = Ui.row(a);
            b.setGravity(Gravity.CENTER);
            b.setBackground(Ui.tap(on ? Ui.NOTE : Ui.raised, 22));
            Ui.pad(b, 14, 0, 15, 0);
            String art = Cats.art(c);
            if (art.length() > 0) { android.widget.ImageView p = new android.widget.ImageView(a); p.setImageDrawable(new Icon(art, on ? Ui.INK : Ui.text, Ui.dp(18), 2.2f)); Ui.add(b, p, 18, 18, 0, 0, 0, 6, 0); }
            else Ui.add(b, Ui.text(a, Cats.icon(c), 15, Ui.text, 5), Ui.W, Ui.W, 0, 0, 0, 6, 0);
            b.addView(Ui.text(a, Cats.brief(c), 15, on ? Ui.INK : Ui.text, 7));
            Ui.press(b, () -> { if (!c.equals(cat)) svc = ""; cat = c; picked = true; clear(); chips(); extra(); });
            Ui.add(r, b, Ui.W, 44, 0, i == 0 ? 0 : 8, 0, 0, 0);
        }
        hs.addView(r);
        chips.addView(hs, new LinearLayout.LayoutParams(Ui.M, Ui.W));
    }

    /** Isian tambahan: servis + kilometer untuk Transport, jenis layanan untuk Digital. */
    private void extra() {
        String kmWas = km == null ? "" : km.getText().toString();
        extra.removeAllViews();
        km = null; hint = null;
        final boolean car = Cats.isVehicle(cat), dig = Cats.isDigital(cat);
        if (!car && !dig) return;
        LinearLayout w = Ui.row(a);
        TextView t = small(w, car ? "wrench" : "phone", 0, () -> pickSvc(car));
        t.setText(svc.length() > 0 ? L.t(svc) : car ? L.t("Servis kendaraan (boleh kosong)") : L.t("Jenis layanan (boleh kosong)"));
        if (svc.length() == 0) t.setTextColor(Ui.sub);
        ((View) t.getParent()).setContentDescription(car ? L.t("Pilih servis") : L.t("Pilih layanan"));
        Ui.add((LinearLayout) t.getParent(), Ui.icon(a, "search", Ui.link, 18), 18, 18, 0, 6, 0, 2, 0);
        Ui.add(extra, w, 10);
        if (svc.length() == 0) return;
        if (car) {
            km = Form.input(a, L.t("KM saat ini"), android.text.InputType.TYPE_CLASS_NUMBER, 10);
            Form.thousands(km, this::hint);
            km.setMinHeight(Ui.dp(50));
            Ui.add(w, km, 0, 50, .8f, 10, 0, 0, 0);
        }
        hint = Ui.lines(Ui.text(a, "", 13, Ui.muted, 5));
        Ui.add(extra, hint, Ui.M, Ui.W, 0, 2, 8, 0, 0);
        if (km != null) km.setText(kmWas);
        hint();
    }
    private void hint() {
        if (hint == null) return;
        Tx last = null;
        for (Tx t : Store.txs) {
            if (!t.svc.equals(svc) || old != null && t.id.equals(old.id)) continue;
            if (km != null ? Cats.isVehicle(t.cat) && t.km > 0 && (last == null || t.km > last.km) : Cats.isDigital(t.cat) && last == null) last = t;
        }
        if (last == null) { hint.setText(L.t("Belum ada catatan ") + L.t(svc) + L.t(" sebelumnya.")); return; }
        if (km == null) { hint.setText(L.t(svc) + L.t(" terakhir dibayar ") + Fmt.tgl(last.date) + ", " + Fmt.rp(last.amount) + "."); return; }
        long n = Fmt.digits(km.getText());
        hint.setText(L.t(svc) + L.t(" terakhir di ") + Fmt.num(last.km) + " km (" + Fmt.tgl(last.date) + ")." + (n <= 0 ? "" : n >= last.km ? L.t(" Selisih ") + Fmt.num(n - last.km) + " km." : L.t(" Angka ini lebih kecil dari catatan sebelumnya.")));
        hint.setTextColor(n > 0 && n < last.km ? Ui.amber : Ui.muted);
    }
    private void pickSvc(boolean car) {
        final ArrayList<String> o = new ArrayList<>();
        final ArrayList<String> kind = new ArrayList<>();          // kelompoknya ikut dicari: "musik" menampilkan Spotify, Joox, ...
        o.add(car ? "Bukan servis" : "Tidak diisi"); kind.add("");
        if (car) for (String x : Cats.SERVIS) { o.add(x); kind.add(""); }
        else for (String[] g : Cats.DIGITAL) for (int i = 1; i < g.length; i++) { o.add(g[i]); kind.add(g[0]); }
        if (svc.length() > 0 && !o.contains(svc)) { o.add(1, svc); kind.add(1, ""); }
        String[] opt = L.all(o.toArray(new String[0])), find = new String[opt.length];
        for (int i = 0; i < find.length; i++) find[i] = i == 0 ? "" : (opt[i] + " " + o.get(i) + " " + kind.get(i) + " " + L.t(kind.get(i))).toLowerCase();
        Sheet.choose(a, car ? L.t("Servis kendaraan") : L.t("Jenis layanan"), car ? L.t("Cari servis, misalnya oli") : L.t("Cari layanan, misalnya Netflix"), opt, find,
                svc.length() == 0 ? 0 : o.indexOf(svc), i -> { svc = i == 0 ? "" : o.get(i); picked = true; extra(); });
    }

    /** Isi form saat ini; dibandingkan dengan awalnya untuk tahu apakah ada yang diubah. */
    private String start = "";
    private boolean filled() { return old != null ? !sign().equals(start) : amt.length() > 0 || desc.getText().toString().trim().length() > 0 || km != null && km.length() > 0; }
    private String sign() { return income + "|" + Fmt.digits(amt.getText()) + "|" + desc.getText() + "|" + cat + "|" + date + "|" + svc + "|" + Dompet.id(wallet) + "|" + (km == null ? 0 : Fmt.digits(km.getText())); }

    private void save(boolean again) {
        if (s.closing) return;
        long n = Fmt.digits(amt.getText());
        String d = desc.getText().toString().trim();
        if (n <= 0) { a.toast(L.t("Isi jumlah uangnya"), true); return; }
        if (d.length() == 0) { a.toast(L.t("Isi keterangannya"), true); s.scroll.smoothScrollTo(0, 0); return; }
        if (cat.length() == 0) { a.toast(L.t("Pilih kategori dulu"), true); return; }
        int k = km == null ? 0 : (int) Math.min(9999999, Fmt.digits(km.getText()));
        Tx x = new Tx(old != null ? old.id : UUID.randomUUID().toString(), income, d, cat, Cats.icon(cat), n, date, old != null && old.time.length() > 0 ? old.time : Fmt.nowTime(), k, svc, wallet, "");
        if (old != null) {
            if (old.hash() != x.hash()) { Store.replace(old, x); a.toast(L.t("Perubahan disimpan")); }
            a.close(s);
            return;
        }
        Store.add(x, note);
        Reminder.catat(a, x);
        a.toast((income ? L.c("TxForm", "Masuk ") : L.c("TxForm", "Keluar ")) + Fmt.rp(n) + L.t(" dicatat"));
        if (!again) { a.close(s); return; }
        amt.setText(""); desc.setText(""); find.setText("");
        cat = ""; svc = ""; picked = false;
        chips(); extra();
        s.scroll.smoothScrollTo(0, 0);
        Form.hide(s);
    }
}
