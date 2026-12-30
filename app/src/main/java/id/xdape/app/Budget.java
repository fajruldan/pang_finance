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

    /** Gambar budget: ikon kategorinya, atau emoji kalau bukan kategori yang dikenal. */
    static android.view.View art(MainActivity a, JSONObject b, int size) {
        String c = b.optString("icon", "\uD83D\uDCB8") + " " + b.optString("name");
        return Cats.art(c).length() > 0 ? Cats.badge(a, c, size) : Ui.emoji(a, b.optString("icon", "\uD83D\uDCB8"), color(b.optString("color"), Ui.NOTE), size);
    }

    @Override void fill() {
        body.addView(header(L.t("Budget"), null));
        final long[] sp = Store.budgetSpent();
        final boolean hide = Store.flag("hide");
        final String t = Fmt.today();
        if (sp.length == 0) body.addView(Ui.empty(a, "m-budget", L.t("Belum ada budget"), L.t("Tentukan batas belanja per kategori supaya pengeluaran terkendali.")));
        else {
            long lim = 0, used = 0;
            for (int i = 0; i < sp.length; i++) { lim += Store.budgets.optJSONObject(i).optLong("limit"); used += sp[i]; }
            long left = lim - used;
            String x = left < 0 ? L.t("Lewat ") : L.t("Sisa "), y = hide ? "Rp ••••" : Fmt.rp(Math.abs(left));
            android.text.SpannableString s = new android.text.SpannableString(x + y + L.t(" sampai ") + Fmt.daysIn(Fmt.year(t), Fmt.month(t)) + " " + Fmt.BULAN[Fmt.month(t)]);
            s.setSpan(new android.text.style.TypefaceSpan(Ui.font(9)), x.length(), x.length() + y.length(), 33);
            s.setSpan(new android.text.style.ForegroundColorSpan(left < 0 ? Ui.red : Ui.text), x.length(), x.length() + y.length(), 33);
            Ui.add(body, Ui.lines(Ui.text(a, s, 16, Ui.sub, 5)), 6);
        }
        LinearLayout r = null;
        for (int i = 0; i < sp.length; i++) {
            if (i % 2 == 0) { r = Ui.row(a); Ui.add(body, r, i == 0 ? 14 : 12); }
            Ui.add(r, tank(i, sp[i], hide), 0, 184, 1, i % 2 == 0 ? 0 : 12, 0, 0, 0);
        }
        if (sp.length % 2 == 1) Ui.add(r, new android.view.View(a), 0, 184, 1, 12, 0, 0, 0);
        Ui.add(body, Ui.btn(a, L.t("+  Tambah budget"), true, () -> edit(-1)), 18);
    }
    /** Tangki satu kategori: tinggi airnya adalah sisa budget. */
    private android.view.View tank(final int i, long spent, boolean hide) {
        JSONObject b = Store.budgets.optJSONObject(i);
        long lim = b.optLong("limit"), left = lim - spent;
        float part = lim > 0 ? Math.max(0, Math.min(1, left / (float) lim)) : 0;
        boolean low = part <= .2f;
        android.widget.FrameLayout f = new android.widget.FrameLayout(a);
        Air air = new Air(a);
        air.back = Ui.raised;
        air.front = low ? Ui.tema.a : Ui.tema.a2; air.front2 = low ? Ui.tema.b : Ui.tema.b2;
        air.top = Ui.dp(16); air.bottom = Ui.dp(34); air.amp = Ui.dp(3.5f);
        air.level = part <= 0 ? Ui.dp(400) : Ui.dp(184) * (1 - part);
        f.addView(air, Ui.fl(Ui.M, Ui.M, 0));
        LinearLayout c = Ui.col(a), h = Ui.row(a);
        Ui.pad(c, 14, 12, 10, 0);
        Ui.add(h, art(a, b, 34), 34, 34, 0, 0, 0, 9, 0);
        Ui.grow(h, Ui.fit(a, Cats.brief(b.optString("name")), 16, Ui.text, 7), 0);
        c.addView(h);
        Ui.add(c, Ui.fit(a, hide ? "Rp ••••" : (left < 0 ? "-" : "") + Fmt.rp(Math.abs(left)), 21, left < 0 ? Ui.red : Ui.text, 9), 8);
        Ui.add(c, Ui.fit(a, hide ? Math.round(part * 100) + L.t("% tersisa") : (left < 0 ? L.t("lewat dari ") : L.t("sisa dari ")) + Fmt.rp(lim), 14, Ui.text, 5), 1);
        if (low) for (int k = 0; k < 3; k++) {          // air yang menipis berwarna tua
            android.widget.TextView t = (android.widget.TextView) (k == 0 ? h.getChildAt(1) : c.getChildAt(k));
            air.ink(t, t.getCurrentTextColor(), 0xffffffff);
        }
        f.addView(c, Ui.fl(Ui.M, Ui.W, 0));
        f.setContentDescription(L.t("Budget ") + Cats.say(b.optString("name")));
        Ui.press(f, () -> edit(i));
        return f;
    }

    private void edit(final int i) {
        final JSONObject b = i < 0 ? null : Store.budgets.optJSONObject(i);
        final Sheet s = new Sheet(a, b == null ? L.t("Budget baru") : b.optString("icon") + "  " + Cats.say(b.optString("name")), false);
        final String[] cat = {""};
        if (b == null) {
            final android.widget.TextView[] t = new android.widget.TextView[1];
            t[0] = Form.picker(s.body, L.t("Kategori"), "tag", L.t("Pilih kategori"), () -> CatPick.open(a, false, "", v -> { cat[0] = v; t[0].setText(Cats.full(v)); }));
        }
        final EditText e = Form.money(s.body, L.t("Batas per bulan (Rp)"), b == null ? 0 : b.optLong("limit"));
        LinearLayout r = Ui.row(a);
        if (b != null) Ui.grow(r, Ui.danger(a, L.t("Hapus"), () -> Sheet.confirm(a, L.t("Hapus budget?"), Cats.say(b.optString("name")) + L.t(" tidak dipantau lagi. Transaksinya tetap ada."), L.t("Hapus"), true, 0, () -> {
            a.close(s); Store.budgets = without(Store.budgets, b); Store.changed(); a.toast(L.t("Budget dihapus")); })), 0);
        Ui.grow(r, Ui.btn(a, L.t("Simpan"), true, () -> {
            long n = Fmt.digits(e.getText());
            if (b == null && cat[0].length() == 0) { a.toast(L.t("Pilih kategori dulu"), true); return; }
            if (n <= 0) { a.toast(L.t("Isi batas budget"), true); return; }
            try {
                if (b != null) b.put("limit", n);
                else {
                    String name = Cats.name(cat[0]);
                    for (int k = 0; k < Store.budgets.length(); k++) if (Store.budgets.optJSONObject(k).optString("name").equals(name)) { a.toast(L.t("Budget ") + Cats.say(name) + L.t(" sudah ada"), true); return; }
                    Store.budgets.put(new JSONObject().put("name", name).put("icon", Cats.icon(cat[0])).put("limit", n).put("color", COL[Store.budgets.length() % COL.length]));
                }
            } catch (JSONException x) { return; }
            a.close(s);
            Store.changed();
            a.toast(L.t("Budget disimpan"));
        }), b == null ? 0 : 10);
        s.footer(r);
        a.open(s);
    }
    static JSONArray without(JSONArray x, JSONObject o) {
        JSONArray n = new JSONArray();
        for (int i = 0; i < x.length(); i++) if (x.opt(i) != o) n.put(x.opt(i));
        return n;
    }
}
