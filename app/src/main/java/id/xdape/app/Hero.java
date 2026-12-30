package id.xdape.app;

import android.view.Gravity;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** Bagian atas Beranda: sapaan, peringatan budget, total saldo, dan air yang menampung uang masuk dan keluar. */
final class Hero {
    static final String[] PERIOD = {"7 Hari", "Bulan Ini", "Bln Lalu", "Semua"};
    private static final String[] KAPAN = {" 7 hari terakhir", " bulan ini", " bulan lalu", ""};
    static int period = 1;
    private final MainActivity a;
    private final Runnable changed;
    LinearLayout in;                                    // isi; jarak atasnya mengikuti bilah status
    private Hero(MainActivity a, Runnable changed) { this.a = a; this.changed = changed; }

    static List<Tx> txs() {
        String t = Fmt.today(), ym = t.substring(0, 7);
        if (period == 0) return Store.range(Fmt.plus(t, -6), t);
        if (period == 1) return Store.range(ym + "-01", t);
        if (period == 2) { String m = Fmt.ymPlus(ym, -1); return Store.range(m + "-01", Fmt.ymLast(m)); }
        return Dompet.txs();
    }

    /** Budget dari yang paling menipis: {nomor, sisa, sisa dalam persen}. */
    static List<long[]> thin() {
        long[] sp = Store.budgetSpent();
        ArrayList<long[]> l = new ArrayList<>();
        for (int i = 0; i < sp.length; i++) {
            long lim = Store.budgets.optJSONObject(i).optLong("limit");
            if (lim > 0) l.add(new long[]{i, lim - sp[i], Math.round((lim - sp[i]) * 100.0 / lim)});
        }
        Collections.sort(l, (x, y) -> Long.compare(x[2], y[2]));
        return l;
    }

    static View[] build(MainActivity a, View greet, Runnable changed) { return new Hero(a, changed).make(greet); }

    /** Peringatan budget yang sisanya 20% ke bawah, selalu paling atas. */
    private void alert(LinearLayout p) {
        long[] w = null;
        int more = 0;
        for (long[] x : thin()) if (x[2] <= 20) { if (w == null) w = x; else more++; }
        if (w == null) return;
        String n = Cats.brief(Store.budgets.optJSONObject((int) w[0]).optString("name"));
        LinearLayout r = Ui.row(a);
        r.setBackground(Ui.tap(Ui.tema.card, 23));
        r.setMinimumHeight(Ui.dp(46));
        Ui.pad(r, 14, 6, 14, 6);
        View dot = new View(a);
        dot.setBackground(Ui.box(w[1] < 0 ? Ui.red : Ui.link, 6));
        Ui.add(r, dot, 12, 12, 0, 0, 0, 10, 0);
        String s = Store.flag("hide") ? L.c("Hero", "Budget ") + n + (w[1] < 0 ? L.c("Hero", " lewat batas") : L.c("Hero", " menipis")) : w[1] < 0 ? L.c("Hero", "Budget ") + n + L.t(" lewat ") + Fmt.rp(-w[1]) : L.c("Hero", "Budget ") + n + L.t(" tinggal ") + Fmt.rp(w[1]);
        Ui.grow(r, Ui.fit(a, s + (more > 0 ? ", " + more + L.t(" lainnya") : ""), 15, Ui.text, 7), 0);
        Ui.add(r, Ui.icon(a, "chevron-right", Ui.text, 18), 18, 18, 0, 8, 0, 0, 0);
        Ui.press(r, () -> a.openSub(new Budget(a)));
        Ui.add(p, r, 12);
    }

    private View[] make(View greet) {
        final boolean hide = Store.flag("hide");
        long[] v = Store.sum(txs());
        // Saldo = uang yang benar-benar tersisa di dompet yang aktif; "Bln Lalu" = sisa pada akhir bulan lalu.
        // Periode hanya memilih pemasukan dan pengeluarannya. Hitungannya sama dengan renderBalance() di situs.
        String ym = Fmt.today().substring(0, 7);
        long bal = 0;
        for (Tx x : Dompet.txs()) if (period != 2 || x.date.compareTo(ym + "-01") < 0) bal += x.signed();
        if (Dompet.on()) for (Tx x : Store.moves) if (period != 2 || x.date.compareTo(ym + "-01") < 0) bal += Dompet.flow(x, Dompet.actives());

        final FrameLayout f = new FrameLayout(a);
        final Air air = new Air(a);
        air.back = Ui.tema.hero;
        air.rear = Ui.tema.a2; air.rear2 = Ui.tema.b2;
        air.front = Ui.tema.a; air.front2 = Ui.tema.b;
        air.bottom = Ui.dp(40);
        f.addView(air, Ui.fl(Ui.M, Ui.M, 0));
        final LinearLayout c = in = Ui.col(a);
        Ui.pad(c, 20, 16, 20, 22);
        c.addView(greet);
        ink(air, greet);
        alert(c);
        TextView title = Ui.center(Ui.text(a, period == 2 ? L.t("Saldo akhir bulan lalu") : L.t("Total saldo"), 16, Ui.sub, 7));
        Ui.add(c, title, 14);
        TextView amount = Ui.center(Ui.fit(a, hide ? "Rp ••••••••" : Fmt.signed(bal), 42, !hide && bal < 0 ? Ui.red : Ui.text, 9));
        amount.setLetterSpacing(-.02f);
        if (hide) amount.setContentDescription(L.t("Saldo disembunyikan"));
        Ui.add(c, amount, 1);
        ink(air, title);
        ink(air, amount);

        LinearLayout w = Ui.row(a);
        w.setGravity(Gravity.CENTER);
        w.setMinimumHeight(Ui.dp(40));
        TextView say = Ui.fit(a, sisa(v, hide), 15, 0xffffffff, 7);
        ((Fit) say).cap = a.getResources().getDisplayMetrics().widthPixels - a.left - a.right - Ui.dp(40 + 21);
        w.addView(say);
        air.ink(say, Ui.text, 0xffffffff);
        ImageView dn = new ImageView(a);
        air.ink(dn, new Icon("chevron-down", Ui.text, Ui.dp(17), 2.6f), new Icon("chevron-down", 0xffffffff, Ui.dp(17), 2.6f));
        Ui.add(w, dn, 17, 17, 0, 4, 0, 0, 0);
        w.setContentDescription(L.t("Periode: ") + L.t(PERIOD[period]));
        Ui.press(w, () -> Sheet.choose(a, L.t("Periode masuk dan keluar"), L.all(PERIOD), period, k -> { period = k; changed.run(); }));
        Ui.add(c, w, Ui.M, Ui.W, 0, 0, 43, 0, 0);
        LinearLayout two = Ui.row(a);
        Ui.grow(two, stat(L.t("Masuk"), v[0], Ui.green, hide), 0);
        Ui.grow(two, stat(L.t("Keluar"), v[1], Ui.red, hide), 10);
        Ui.add(c, two, 2);
        f.addView(c, Ui.fl(Ui.M, Ui.W, 0));
        // permukaan air tepat di bawah angka saldo, setinggi apa pun isi di atasnya
        c.addOnLayoutChangeListener((x, l, t, r, b, ol, ot, or, ob) -> { air.level = w.getTop() - Ui.dp(29); air.invalidate(); });
        return new View[]{f, c};
    }
    /** Semua tulisan yang langsung di atas air: putih selama terendam. */
    private static void ink(Air air, View v) {
        if (v instanceof TextView) { int c = ((TextView) v).getCurrentTextColor(); air.ink((TextView) v, c, 0xffffffff); }
        else if (v instanceof android.view.ViewGroup) for (int i = 0; i < ((android.view.ViewGroup) v).getChildCount(); i++) ink(air, ((android.view.ViewGroup) v).getChildAt(i));
    }
    /** Kalimat di permukaan air: berapa bagian uang masuk yang masih tersisa. */
    static String sisa(long[] v, boolean hide) {
        String k = L.t(KAPAN[period]);
        if (v[0] <= 0) return v[1] > 0 ? L.t("Belum ada uang masuk") + k : L.t("Belum ada catatan") + k;
        if (v[1] > v[0]) return L.c("Hero", "Uang keluar") + k + L.t(" melebihi uang masuk");
        if (L.en) return (hide ? "••" : Math.round((v[0] - v[1]) * 100.0 / v[0])) + "% of " + (period == 3 ? "all " : "") + "income" + k + " is left";
        return (period == 3 ? "Seluruh uang masuk" : L.t("Uang masuk") + k) + " masih tersisa " + (hide ? "••" : Math.round((v[0] - v[1]) * 100.0 / v[0])) + "%";
    }
    private LinearLayout stat(String label, long v, int color, boolean hide) {
        LinearLayout l = Ui.col(a);
        l.setBackground(Ui.box(Ui.tema.card, 22));
        Ui.pad(l, 12, 10, 12, 11);
        l.addView(Ui.center(Ui.text(a, label, 14, Ui.sub, 5)), new LinearLayout.LayoutParams(Ui.M, Ui.W));
        Ui.add(l, Ui.center(Ui.fit(a, hide ? "Rp ••••••" : Fmt.rp(v), 18, color, 9)), 2);
        return l;
    }
}
