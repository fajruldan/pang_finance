package id.xdape.app;

import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONException;
import org.json.JSONObject;

final class Goals extends Screen.Page {
    static final String[] EMO = {"💰", "💻", "🏖️", "🛵", "🏠", "📱", "✈️", "🛡️", "🎓", "💍", "🏋️", "🎮", "📷", "🎸", "🐶", "👶"};
    Goals(MainActivity a) { super(a, 4); }
    @Override boolean sub() { return true; }

    static String due(JSONObject g) {
        String d = g.optString("deadlineDate");
        if (!Fmt.valid(d)) return g.optString("deadline", "");
        long n = Fmt.epoch(d) - Fmt.epoch(Fmt.today());
        return Fmt.tgl(d) + (n > 60 ? " (" + n / 30 + " bulan lagi)" : n > 0 ? " (" + n + " hari lagi)" : n == 0 ? " (hari ini)" : " (lewat)");
    }
    /** Saran setoran per bulan supaya target tercapai tepat waktu. */
    static long monthly(JSONObject g) {
        String d = g.optString("deadlineDate");
        long rest = g.optLong("target") - g.optLong("current");
        if (rest <= 0 || !Fmt.valid(d)) return 0;
        long n = Fmt.epoch(d) - Fmt.epoch(Fmt.today());
        return n < 31 ? 0 : (long) Math.ceil(rest / (n / 30.4) / 1000) * 1000;
    }

    @Override void fill() {
        body.addView(header("Tabungan", plus("Tambah tabungan", this::create)));
        if (Store.goals.length() == 0) { card(10).addView(Ui.empty(a, "coins", "Belum ada target", "Buat target pertama, misalnya dana darurat atau laptop baru.")); return; }
        for (int i = 0; i < Store.goals.length(); i++) {
            final JSONObject g = Store.goals.optJSONObject(i);
            long cur = g.optLong("current"), tar = Math.max(1, g.optLong("target"));
            int pct = (int) Math.min(100, Math.round(cur * 100.0 / tar));
            boolean ok = cur >= tar;
            LinearLayout c = card(i == 0 ? 8 : 10), h = Ui.row(a), t = Ui.col(a);
            Ui.add(h, Ui.emoji(a, g.optString("icon", "💰"), Ui.green, 48), 48, 48, 0, 0, 0, 13, 0);
            t.addView(Ui.one(Ui.text(a, g.optString("name"), 16.5f, Ui.text, 8)));
            Ui.add(t, Ui.fit(a, ok ? "Target tercapai" : due(g), 13, ok ? Ui.green : Ui.muted, 5), 6);
            Ui.grow(h, t, 0);
            Ui.add(h, Ui.iconBtn(a, "trash-2", Ui.muted, "Hapus tabungan", () -> Sheet.confirm(a, "Hapus tabungan?", g.optString("name") + " dan catatan progresnya akan dihapus.", "Hapus", true, 0, () -> {
                Store.goals = Budget.without(Store.goals, g); Store.changed(); a.toast("Tabungan dihapus"); })), 44, 44, 0, 4, 0, -8, 0);
            c.addView(h);
            LinearLayout n = Ui.row(a);
            Ui.grow(n, Ui.fit(a, Fmt.rp(cur), 21, Ui.text, 8), 0);
            n.addView(Ui.text(a, pct + "%", 16, ok ? Ui.green : Ui.sub, 8));
            Ui.add(c, n, 18);
            Ui.add(c, new Charts.Bar(a, pct / 100f, Ui.NOTE, first), Ui.M, 12, 0, 0, 10, 0, 10);
            long m = monthly(g);
            c.addView(Ui.lines(Ui.text(a, ok ? "dari " + Fmt.rp(tar) : "Kurang " + Fmt.rp(tar - cur) + " dari " + Fmt.rp(tar) + (m > 0 ? ". Setor sekitar " + Fmt.rp(m) + " per bulan." : ""), 13, Ui.muted, 5)));
            LinearLayout b = Ui.row(a);
            Ui.grow(b, Ui.btn(a, "Tarik", false, () -> money(g, false)), 0);
            Ui.grow(b, Ui.btn(a, "Setor", true, () -> money(g, true)), 10);
            Ui.add(c, b, 16);
        }
    }
    private void money(final JSONObject g, final boolean in) {
        final Sheet s = new Sheet(a, in ? "Setor ke " + g.optString("name") : "Tarik dari " + g.optString("name"), false);
        final EditText e = Form.money(s.body, in ? "Jumlah setor (Rp)" : "Jumlah tarik (Rp), tersedia " + Fmt.num(g.optLong("current")), 0);
        s.footer(Ui.btn(a, in ? "Setor" : "Tarik", true, () -> {
            long n = Fmt.digits(e.getText()), c = g.optLong("current");
            if (n <= 0) { a.toast("Isi jumlahnya", true); return; }
            if (!in && n > c) { a.toast("Dana tidak cukup", true); return; }
            try { g.put("current", in ? c + n : c - n); } catch (JSONException x) { return; }
            a.close(s);
            first = true;
            Store.changed();
            a.toast((in ? "Setor " : "Tarik ") + Fmt.rp(n));
        }));
        a.open(s);
        Form.keyboard(e);
    }
    private void create() {
        final Sheet s = new Sheet(a, "Target tabungan baru", false);
        final String[] v = {EMO[0], ""};
        LinearLayout grid = Ui.col(a);
        emo(grid, v);
        s.body.addView(grid);
        final EditText name = Form.words(s.body, "Nama tabungan", "Contoh: Dana darurat", ""), tar = Form.money(s.body, "Target (Rp)", 0), cur = Form.money(s.body, "Sudah terkumpul (Rp, boleh kosong)", 0);
        final TextView[] t = new TextView[1];
        t[0] = Form.picker(s.body, "Tanggal target", "calendar", "Pilih tanggal", () -> TxForm.date(a, v[1].length() > 0 ? v[1] : Fmt.plus(Fmt.today(), 180), d -> { v[1] = d; t[0].setText(Fmt.tgl(d)); }));
        s.footer(Ui.btn(a, "Simpan", true, () -> {
            String n = name.getText().toString().trim();
            long x = Fmt.digits(tar.getText());
            if (n.length() == 0) { a.toast("Isi nama tabungan", true); return; }
            if (x <= 0) { a.toast("Isi target tabungan", true); return; }
            if (v[1].length() == 0) { a.toast("Pilih tanggal target", true); return; }
            try {
                Store.goals.put(new JSONObject().put("name", n).put("icon", v[0]).put("target", x).put("current", Fmt.digits(cur.getText()))
                        .put("deadline", Fmt.BLN[Fmt.month(v[1])] + " " + v[1].substring(0, 4)).put("deadlineDate", v[1]).put("color", "#888"));
            } catch (JSONException e) { return; }
            a.close(s);
            first = true;
            Store.changed();
            a.toast("Tabungan ditambahkan");
        }));
        a.open(s);
    }
    private void emo(final LinearLayout g, final String[] v) {
        g.removeAllViews();
        for (int r = 0; r < 2; r++) {
            LinearLayout l = Ui.row(a);
            for (int c = 0; c < 8; c++) {
                final String e = EMO[r * 8 + c];
                TextView t = Ui.center(Ui.text(a, e, 20, Ui.text, 5));
                t.setBackground(Ui.tap(e.equals(v[0]) ? Ui.NOTE : 0, 13));
                Ui.press(t, () -> { v[0] = e; emo(g, v); });
                Ui.add(l, t, 0, 42, 1, 0, 0, 0, 0);
            }
            Ui.add(g, l, 4);
        }
    }
}
