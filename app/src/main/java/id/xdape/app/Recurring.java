package id.xdape.app;

import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.UUID;

final class Recurring extends Screen.Page {
    private static final String[] FQ = {"daily", "weekly", "monthly", "yearly", "custom"}, FN = {"Setiap hari", "Setiap minggu", "Setiap bulan", "Setiap tahun", "Setiap beberapa bulan"};
    Recurring(MainActivity a) { super(a, 4); }
    @Override boolean sub() { return true; }

    static String when(JSONObject r) {
        String f = r.optString("freq");
        int d = r.optInt("day", 1);
        if (f.equals("daily")) return "Setiap hari";
        if (f.equals("weekly")) return "Setiap " + Fmt.HARI[d == 0 ? 1 : d % 7];
        if (f.equals("yearly")) return "Setiap tahun";
        return (f.equals("custom") ? "Setiap " + Math.max(1, r.optInt("interval", 1)) + " bulan" : "Setiap bulan") + ", tanggal " + Math.max(1, d);
    }

    @Override void fill() {
        body.addView(header("Terjadwal", plus("Tambah terjadwal", () -> edit(null))));
        if (Store.recurring.length() == 0) { card(10).addView(Ui.empty(a, "repeat", "Belum ada jadwal", "Gaji, kos, atau langganan bisa dicatat otomatis setiap bulan.")); return; }
        for (int i = 0; i < Store.recurring.length(); i++) {
            final JSONObject r = Store.recurring.optJSONObject(i);
            boolean on = r.optBoolean("active"), in = "income".equals(r.optString("type"));
            LinearLayout c = Ui.row(a), t = Ui.col(a);
            c.setBackground(Ui.tap(Ui.surface, 20));
            Ui.pad(c, 14, 14, 14, 14);
            Ui.add(c, Ui.emoji(a, r.optString("icon", "💸"), Cats.color(r.optString("cat")), 46), 46, 46, 0, 0, 0, 13, 0);
            t.addView(Ui.one(Ui.text(a, r.optString("desc"), 15.5f, Ui.text, 7)));
            Ui.add(t, Ui.fit(a, (in ? "+" : "-") + Fmt.rp(r.optLong("amount")), 14.5f, in ? Ui.green : Ui.red, 7), 5);
            String last = r.isNull("lastRun") ? "" : r.optString("lastRun");
            Ui.add(t, Ui.one(Ui.text(a, when(r) + (Fmt.valid(last) ? " · terakhir " + Fmt.day(last) + " " + Fmt.BLN[Fmt.month(last)] : ""), 12.5f, Ui.muted, 5)), 5);
            t.setAlpha(on ? 1 : .5f);
            Ui.grow(c, t, 0);
            final Charts.Toggle g = new Charts.Toggle(a, on);
            g.setContentDescription(on ? "Aktif" : "Mati");
            g.setOnClickListener(v -> { g.flip(); try { r.put("active", g.on); } catch (JSONException e) { return; } App.main.postDelayed(Store::changed, 240); });
            Ui.add(c, g, 50, 30, 0, 10, 0, 0, 0);
            Ui.press(c, () -> edit(r));
            Ui.add(body, c, i == 0 ? 8 : 8);
        }
        Ui.add(body, Ui.center(Ui.lines(Ui.text(a, "Dicatat otomatis saat aplikasi dibuka pada harinya.", 13, Ui.muted, 5))), 18);
    }

    private void edit(final JSONObject r) {
        final Sheet s = new Sheet(a, r == null ? "Jadwal baru" : "Ubah jadwal", true);
        final boolean[] in = {r != null && "income".equals(r.optString("type"))};
        final String[] cat = {r == null ? "" : r.optString("cat"), r == null ? "monthly" : r.optString("freq", "monthly")};
        final int[] n = {r == null ? 1 : r.optInt("day", 1), r == null ? 2 : Math.max(1, r.optInt("interval", 2))};
        final Form.Two two = new Form.Two(a, "Pengeluaran", "Pemasukan", in[0], () -> in[0] = !in[0]);
        s.body.addView(two, new LinearLayout.LayoutParams(Ui.M, Ui.W));
        final EditText name = Form.words(s.body, "Nama", "Contoh: Kos, gaji, Netflix", r == null ? "" : r.optString("desc")), amt = Form.money(s.body, "Jumlah (Rp)", r == null ? 0 : r.optLong("amount"));
        final TextView[] t = new TextView[2];
        t[0] = Form.picker(s.body, "Kategori", "tag", cat[0].length() > 0 ? cat[0] : "Pilih kategori", () -> CatPick.open(a, in[0], cat[0], v -> { cat[0] = v; t[0].setText(v); }));
        final LinearLayout extra = Ui.col(a);
        t[1] = Form.picker(s.body, "Seberapa sering", "repeat", FN[Math.max(0, java.util.Arrays.asList(FQ).indexOf(cat[1]))], () -> Sheet.choose(a, "Seberapa sering", FN, java.util.Arrays.asList(FQ).indexOf(cat[1]), i -> { cat[1] = FQ[i]; n[0] = 1; t[1].setText(FN[i]); extra(extra, cat, n); }));
        extra(extra, cat, n);
        s.body.addView(extra);
        final String[] w = {r == null ? Dompet.use() : r.optString("wallet")};
        if (Dompet.on() && Dompet.choices(w[0]).size() > 1) { Form.label(s.body, "Dompet"); Dompet.chips(s.body, w[0], x -> w[0] = x); }
        LinearLayout b = Ui.row(a);
        if (r != null) {
            Ui.add(b, trash(s, r), 54, 54, 0, 0, 0, 10, 0);
            Ui.grow(b, Ui.btn(a, "Catat sekarang", false, () -> { a.close(s); Store.runOne(r, Fmt.today(), false); Store.changed(); a.toast(r.optString("desc") + " dicatat"); }), 0);
        }
        Ui.grow(b, Ui.btn(a, "Simpan", true, () -> {
            String d = name.getText().toString().trim();
            long x = Fmt.digits(amt.getText());
            if (d.length() == 0) { a.toast("Isi nama transaksi", true); return; }
            if (x <= 0) { a.toast("Isi jumlahnya", true); return; }
            if (cat[0].length() == 0) { a.toast("Pilih kategori dulu", true); return; }
            try {
                JSONObject o = r == null ? new JSONObject().put("id", UUID.randomUUID().toString()).put("active", true).put("lastRun", JSONObject.NULL) : r;
                o.put("desc", d).put("amount", x).put("cat", cat[0]).put("icon", Cats.icon(cat[0])).put("type", in[0] ? "income" : "expense").put("freq", cat[1]).put("interval", cat[1].equals("custom") ? n[1] : 1).put("day", n[0]);
                if (w[0].length() > 0) o.put("wallet", w[0]); else o.remove("wallet");
                if (r == null) Store.recurring.put(o);
            } catch (JSONException e) { return; }
            a.close(s);
            Store.changed();
            a.toast("Jadwal disimpan");
        }), r == null ? 0 : 10);
        s.footer(b);
        a.open(s);
    }
    private android.view.View trash(final Sheet s, final JSONObject r) {
        android.widget.ImageView i = Ui.iconBtn(a, "trash-2", Ui.red, "Hapus jadwal", () -> Sheet.confirm(a, "Hapus jadwal?", r.optString("desc") + " tidak dicatat otomatis lagi. Transaksi yang sudah ada tetap tersimpan.", "Hapus", true, 0, () -> {
            a.close(s); Store.recurring = Budget.without(Store.recurring, r); Store.changed(); a.toast("Jadwal dihapus"); }));
        i.setBackground(Ui.tap(Ui.redBg, 17));
        return i;
    }
    private void extra(final LinearLayout p, final String[] cat, final int[] n) {
        p.removeAllViews();
        if (cat[1].equals("custom")) step(p, "Setiap berapa bulan", n, 1, 1, 24, " bulan");
        if (cat[1].equals("custom") || cat[1].equals("monthly")) step(p, "Tanggal", n, 0, 1, 28, "");
        if (cat[1].equals("weekly")) {
            Form.label(p, "Hari");
            LinearLayout l = Ui.row(a);
            for (int i = 1; i <= 7; i++) {
                final int k = i;
                TextView t = Ui.center(Ui.text(a, Fmt.HR[i % 7], 13, n[0] == i ? Ui.INK : Ui.sub, 7));
                t.setBackground(Ui.tap(n[0] == i ? Ui.NOTE : Ui.raised, 13));
                Ui.press(t, () -> { n[0] = k; extra(p, cat, n); });
                Ui.add(l, t, 0, 44, 1, i == 1 ? 0 : 5, 0, 0, 0);
            }
            p.addView(l);
        }
    }
    private void step(LinearLayout p, String label, final int[] n, final int k, final int lo, final int hi, final String suf) {
        n[k] = Math.min(hi, Math.max(lo, n[k]));
        Form.label(p, label);
        LinearLayout l = Ui.row(a);
        l.setBackground(Ui.box(Ui.surface, 16, Ui.line));
        final TextView t = Ui.center(Ui.text(a, n[k] + suf, 17, Ui.text, 7));
        Ui.add(l, Ui.iconBtn(a, "minus", Ui.text, "Kurangi", () -> { n[k] = n[k] <= lo ? hi : n[k] - 1; t.setText(n[k] + suf); }), 54, 54, 0, 0, 0, 0, 0);
        Ui.grow(l, t, 0);
        Ui.add(l, Ui.iconBtn(a, "plus", Ui.text, "Tambah", () -> { n[k] = n[k] >= hi ? lo : n[k] + 1; t.setText(n[k] + suf); }), 54, 54, 0, 0, 0, 0, 0);
        p.addView(l, new LinearLayout.LayoutParams(Ui.M, Ui.W));
    }
}
