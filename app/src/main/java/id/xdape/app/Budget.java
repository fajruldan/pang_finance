package id.xdape.app;

import android.widget.EditText;
import android.widget.LinearLayout;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

final class Budget extends Screen.Page {
    private static final String[] COL = {"#f97316", "#3b82f6", "#ec4899", "#a855f7", "#10b981", "#f59e0b", "#06b6d4", "#84cc16"};
    Budget(MainActivity a) { super(a, 4); }
    @Override boolean sub() { return true; }

    static int color(String c, int def) { try { return android.graphics.Color.parseColor(c); } catch (RuntimeException e) { return def; } }

    @Override void fill() {
        body.addView(header("Budget", plus("Tambah budget", () -> edit(-1))));
        final long[] sp = Store.budgetSpent();
        if (sp.length == 0) { card(10).addView(Ui.empty(a, "target", "Belum ada budget", "Tentukan batas belanja per kategori supaya pengeluaran terkendali.")); return; }
        long lim = 0, used = 0;
        for (int i = 0; i < sp.length; i++) { lim += Store.budgets.optJSONObject(i).optLong("limit"); used += sp[i]; }
        LinearLayout c = card(8);
        c.addView(Ui.text(a, "Sisa budget " + Fmt.BULAN[Fmt.month(Fmt.today())], 13.5f, Ui.muted, 7));
        long left = lim - used;
        Ui.add(c, Ui.fit(a, Fmt.signed(left), 28, left < 0 ? Ui.red : Ui.text, 8), 7);
        Ui.add(c, new Charts.Bar(a, lim > 0 ? used / (float) lim : 0, used > lim ? Ui.red : used > lim * .8 ? Ui.amber : Ui.green, first), Ui.M, 10, 0, 0, 16, 0, 0);
        Ui.add(c, Ui.text(a, Fmt.rp(used) + " terpakai dari " + Fmt.rp(lim), 13, Ui.muted, 5), 10);
        for (int i = 0; i < sp.length; i++) {
            final int k = i;
            JSONObject b = Store.budgets.optJSONObject(i);
            long l = b.optLong("limit");
            int pct = l > 0 ? Math.round(sp[i] * 100f / l) : 0, col = color(b.optString("color"), Ui.green);
            LinearLayout x = Ui.row(a);
            x.setBackground(Ui.tap(Ui.surface, 20));
            Ui.pad(x, 14, 14, 16, 14);
            Ui.add(x, Ui.emoji(a, b.optString("icon", "💸"), col, 44), 44, 44, 0, 0, 0, 13, 0);
            LinearLayout t = Ui.col(a), h = Ui.row(a);
            Ui.grow(h, Ui.one(Ui.text(a, b.optString("name"), 15.5f, Ui.text, 7)), 0);
            Ui.add(h, Ui.text(a, pct + "%", 14, pct >= 100 ? Ui.red : pct >= 80 ? Ui.amber : Ui.sub, 7), Ui.W, Ui.W, 0, 8, 0, 0, 0);
            t.addView(h);
            Ui.add(t, new Charts.Bar(a, pct / 100f, pct >= 100 ? Ui.red : pct >= 80 ? Ui.amber : col, first), Ui.M, 8, 0, 0, 9, 0, 8);
            t.addView((Ui.fit(a, sp[i] > l ? "Lewat " + Fmt.rp(sp[i] - l) + " dari batas " + Fmt.rp(l) : "Sisa " + Fmt.rp(l - sp[i]) + " dari " + Fmt.rp(l), 12.5f, sp[i] > l ? Ui.red : Ui.muted, 5)));
            Ui.grow(x, t, 0);
            Ui.press(x, () -> edit(k));
            Ui.add(body, x, 8);
        }
    }

    private void edit(final int i) {
        final JSONObject b = i < 0 ? null : Store.budgets.optJSONObject(i);
        final Sheet s = new Sheet(a, b == null ? "Budget baru" : b.optString("icon") + "  " + b.optString("name"), false);
        final String[] cat = {""};
        if (b == null) {
            final android.widget.TextView[] t = new android.widget.TextView[1];
            t[0] = Form.picker(s.body, "Kategori", "tag", "Pilih kategori", () -> CatPick.open(a, false, "", v -> { cat[0] = v; t[0].setText(v); }));
        }
        final EditText e = Form.money(s.body, "Batas per bulan (Rp)", b == null ? 0 : b.optLong("limit"));
        LinearLayout r = Ui.row(a);
        if (b != null) Ui.grow(r, Ui.danger(a, "Hapus", () -> Sheet.confirm(a, "Hapus budget?", b.optString("name") + " tidak dipantau lagi. Transaksinya tetap ada.", "Hapus", true, 0, () -> {
            a.close(s); Store.budgets = without(Store.budgets, b); Store.changed(); a.toast("Budget dihapus"); })), 0);
        Ui.grow(r, Ui.btn(a, "Simpan", true, () -> {
            long n = Fmt.digits(e.getText());
            if (b == null && cat[0].length() == 0) { a.toast("Pilih kategori dulu", true); return; }
            if (n <= 0) { a.toast("Isi batas budget", true); return; }
            try {
                if (b != null) b.put("limit", n);
                else {
                    String name = Cats.name(cat[0]);
                    for (int k = 0; k < Store.budgets.length(); k++) if (Store.budgets.optJSONObject(k).optString("name").equals(name)) { a.toast("Budget " + name + " sudah ada", true); return; }
                    Store.budgets.put(new JSONObject().put("name", name).put("icon", Cats.icon(cat[0])).put("limit", n).put("color", COL[Store.budgets.length() % COL.length]));
                }
            } catch (JSONException x) { return; }
            a.close(s);
            Store.changed();
            a.toast("Budget disimpan");
        }), b == null ? 0 : 10);
        s.footer(r);
        a.open(s);
        if (b != null) Form.keyboard(e);
    }
    static JSONArray without(JSONArray x, JSONObject o) {
        JSONArray n = new JSONArray();
        for (int i = 0; i < x.length(); i++) if (x.opt(i) != o) n.put(x.opt(i));
        return n;
    }
}
