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
    private final LinearLayout chips, extra, days;
    private TextView hint, walletLabel;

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
        wallet = old != null ? old.wallet : v != null && v.wallet.length() > 0 ? v.wallet : Dompet.use();
        picked = v != null;
        s = new Sheet(a, old != null ? "Ubah transaksi" : fill != null ? "Hasil scan" : "Catat transaksi", true);
        s.lock();
        s.body.addView(new Form.Two(a, "Uang keluar", "Uang masuk", income, () -> { income = !income; cat = ""; svc = ""; picked = false; guess(); chips(); extra(); tint(); }), new LinearLayout.LayoutParams(Ui.M, Ui.W));

        LinearLayout big = Ui.row(a);
        big.setGravity(Gravity.CENTER);
        Ui.add(big, Ui.text(a, "Rp", 22, Ui.muted, 7), Ui.W, Ui.W, 0, 0, 0, 8, 0);
        amt = Form.input(a, "0", android.text.InputType.TYPE_CLASS_NUMBER, 20);
        amt.setBackground(null);
        Ui.size(amt, 42);
        amt.setTypeface(Ui.font(8));
        Ui.pad(amt, 0, 0, 0, 0);
        Form.thousands(amt, () -> Ui.size(amt, amt.length() > 11 ? 32 : 42));
        if (v != null && v.amount > 0) amt.setText(Fmt.num(v.amount));
        big.addView(amt, new LinearLayout.LayoutParams(Ui.W, Ui.W));
        big.setMinimumHeight(Ui.dp(96));
        big.setOnClickListener(x -> Form.keyboard(amt));
        Ui.add(s.body, big, 10);

        desc = Form.input(a, "Untuk apa? Contoh: makan siang", android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_FLAG_CAP_SENTENCES | android.text.InputType.TYPE_TEXT_FLAG_MULTI_LINE, Tx.DESC);
        Ui.pad(desc, 16, 15, 16, 15);
        desc.setLineSpacing(0, 1.25f);
        if (v != null) desc.setText(v.desc);
        Ui.add(s.body, desc, 4);
        Nomor.on(desc);
        Form.watch(desc, () -> { if (guess()) { chips(); extra(); } });

        Form.label(s.body, "Kategori");
        chips = Ui.col(a);
        s.body.addView(chips);
        extra = Ui.col(a);
        s.body.addView(extra);
        if (Dompet.on() && Dompet.choices(wallet).size() > 1) { Form.label(s.body, income ? "Masuk ke dompet" : "Pakai dompet"); walletLabel = (TextView) s.body.getChildAt(s.body.getChildCount() - 1); Dompet.chips(s.body, wallet, w -> wallet = w); }
        Form.label(s.body, "Tanggal");
        days = Ui.row(a);
        s.body.addView(days);
        chips(); extra(); days(); tint();
        if (v != null && v.km > 0 && km != null) km.setText(Fmt.num(v.km));

        LinearLayout f = Ui.row(a);
        if (old != null) {
            android.widget.ImageView del = Ui.iconBtn(a, "trash-2", Ui.red, "Hapus transaksi", () -> Sheet.confirm(a, "Hapus transaksi?", old.title() + ", " + Fmt.rp(old.amount) + ". Tindakan ini juga menghapusnya dari database.", "Hapus", true, 0, () -> {
                a.close(s); Store.remove(old); a.toast("Transaksi dihapus"); }));
            del.setBackground(Ui.tap(Ui.redBg, 17));
            Ui.add(f, del, 54, 54, 0, 0, 0, 10, 0);
        } else if (fill == null) Ui.grow(f, Ui.btn(a, "Simpan & lagi", false, () -> save(true)), 0);
        Ui.grow(f, Ui.btn(a, "Simpan", true, () -> save(false)), old != null || fill != null ? 0 : 10);
        s.footer(f);
        a.open(s);
    }

    private void tint() {
        amt.setTextColor(income ? Ui.green : Ui.text);
        if (walletLabel != null) walletLabel.setText(income ? "Masuk ke dompet" : "Pakai dompet");
    }

    /** Tebak kategori dari keterangan: catatan lama yang sama lebih dulu, lalu kata kunci. */
    private boolean guess() {
        if (picked) return false;
        String q = desc.getText().toString().trim().toLowerCase(), found = "";
        if (q.length() >= 3) {
            for (Tx t : Store.txs) if (t.income == income && t.desc.toLowerCase().equals(q)) { found = t.cat; break; }
            if (found.length() == 0) for (String w : q.split("[^a-z0-9]+")) {
                if (w.length() < 3) continue;
                for (Cats.Cat c : CatPick.all(income)) if (found.length() == 0 && (" " + c.words + " " + c.name.toLowerCase() + " ").contains(" " + w + " ")) found = c.val;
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
        if (cat.length() > 0) show.add(cat);
        for (Cats.Cat c : l) if (show.size() < 6 && !show.contains(c.val)) show.add(c.val);
        HorizontalScrollView hs = new HorizontalScrollView(a);
        hs.setHorizontalScrollBarEnabled(false);
        LinearLayout r = Ui.row(a);
        for (int i = 0; i < show.size(); i++) {
            final String c = show.get(i);
            Ui.add(r, Ui.chip(a, c, c.equals(cat), () -> { cat = c; svc = ""; picked = true; chips(); extra(); }), Ui.W, 42, 0, i == 0 ? 0 : 8, 0, 0, 0);
        }
        hs.addView(r);
        chips.addView(hs, new LinearLayout.LayoutParams(Ui.M, Ui.W));
        LinearLayout all = Ui.row(a);
        all.setBackground(Ui.tapLine(Ui.greenBg, 16, Ui.alpha(Ui.green, .35f)));
        all.setMinimumHeight(Ui.dp(50));
        Ui.pad(all, 14, 0, 12, 0);
        Ui.add(all, Ui.icon(a, "grid", Ui.green, 19), 20, 20, 0, 0, 0, 10, 0);
        Ui.grow(all, Ui.text(a, "Semua kategori", 14.5f, Ui.green, 7), 0);
        Ui.add(all, Ui.icon(a, "chevron-right", Ui.green, 18), 20, 20, 0, 6, 0, 0, 0);
        Ui.press(all, () -> CatPick.open(a, income, cat, c -> { if (!c.equals(cat)) svc = ""; cat = c; picked = true; chips(); extra(); }));
        Ui.add(chips, all, Ui.M, Ui.W, 0, 0, 10, 0, 0);
    }

    /** Isian tambahan: servis + kilometer untuk Transport, jenis layanan untuk Digital. */
    private void extra() {
        String kmWas = km == null ? "" : km.getText().toString();
        extra.removeAllViews();
        km = null; hint = null;
        final boolean car = Cats.isVehicle(cat), dig = Cats.isDigital(cat);
        if (!car && !dig) return;
        Form.picker(extra, car ? "Servis kendaraan (boleh kosong)" : "Jenis layanan (boleh kosong)", car ? "wrench" : "phone", svc.length() > 0 ? svc : car ? "Bukan servis" : "Pilih layanan", () -> pickSvc(car));
        if (svc.length() == 0) return;
        if (car) {
            Form.label(extra, "Kilometer saat ini");
            km = Form.input(a, "Contoh: 24.500", android.text.InputType.TYPE_CLASS_NUMBER, 10);
            Form.thousands(km, this::hint);
            extra.addView(km, new LinearLayout.LayoutParams(Ui.M, Ui.W));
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
        if (last == null) { hint.setText("Belum ada catatan " + svc + " sebelumnya."); return; }
        if (km == null) { hint.setText(svc + " terakhir dibayar " + Fmt.tgl(last.date) + ", " + Fmt.rp(last.amount) + "."); return; }
        long n = Fmt.digits(km.getText());
        hint.setText(svc + " terakhir di " + Fmt.num(last.km) + " km (" + Fmt.tgl(last.date) + ")." + (n <= 0 ? "" : n >= last.km ? " Selisih " + Fmt.num(n - last.km) + " km." : " Angka ini lebih kecil dari catatan sebelumnya."));
        hint.setTextColor(n > 0 && n < last.km ? Ui.amber : Ui.muted);
    }
    private void pickSvc(boolean car) {
        final ArrayList<String> o = new ArrayList<>();
        o.add(car ? "Bukan servis" : "Tidak diisi");
        if (car) Collections.addAll(o, Cats.SERVIS);
        else for (String[] g : Cats.DIGITAL) for (int i = 1; i < g.length; i++) o.add(g[i]);
        if (svc.length() > 0 && !o.contains(svc)) o.add(1, svc);
        Sheet.choose(a, car ? "Servis kendaraan" : "Jenis layanan", o.toArray(new String[0]), svc.length() == 0 ? 0 : o.indexOf(svc), i -> { svc = i == 0 ? "" : o.get(i); picked = true; extra(); });
    }

    private void days() {
        days.removeAllViews();
        final String t = Fmt.today(), y = Fmt.plus(t, -1);
        Ui.add(days, Ui.chip(a, "Hari ini", date.equals(t), () -> { date = t; days(); }), Ui.W, 42, 0, 0, 0, 0, 0);
        Ui.add(days, Ui.chip(a, "Kemarin", date.equals(y), () -> { date = y; days(); }), Ui.W, 42, 0, 8, 0, 0, 0);
        boolean other = !date.equals(t) && !date.equals(y);
        Ui.add(days, Ui.chip(a, other ? Fmt.tgl(date) : "Pilih tanggal", other, () -> date(a, date, d -> { date = d; days(); })), Ui.W, 42, 0, 8, 0, 0, 0);
    }

    private void save(boolean again) {
        if (s.closing) return;
        long n = Fmt.digits(amt.getText());
        String d = desc.getText().toString().trim();
        if (n <= 0) { a.toast("Isi jumlah uangnya", true); s.scroll.smoothScrollTo(0, 0); return; }
        if (d.length() == 0) { a.toast("Isi keterangannya", true); s.scroll.smoothScrollTo(0, 0); return; }
        if (cat.length() == 0) { a.toast("Pilih kategori dulu", true); return; }
        int k = km == null ? 0 : (int) Math.min(9999999, Fmt.digits(km.getText()));
        Tx x = new Tx(old != null ? old.id : UUID.randomUUID().toString(), income, d, cat, Cats.icon(cat), n, date, old != null && old.time.length() > 0 ? old.time : Fmt.nowTime(), k, svc, wallet, "");
        if (old != null) {
            if (old.hash() != x.hash()) { Store.replace(old, x); a.toast("Perubahan disimpan"); }
            a.close(s);
            return;
        }
        Store.add(x, note);
        a.toast((income ? "Masuk " : "Keluar ") + Fmt.rp(n) + " dicatat");
        if (!again) { a.close(s); return; }
        amt.setText(""); desc.setText("");
        cat = ""; svc = ""; picked = false;
        chips(); extra();
        s.scroll.smoothScrollTo(0, 0);
        Form.hide(s);
    }
}
