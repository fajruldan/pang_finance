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
        String s = Store.flag("hide") ? "Budget " + n + (w[1] < 0 ? " lewat batas" : " menipis") : w[1] < 0 ? "Budget " + n + " lewat " + Fmt.rp(-w[1]) : "Budget " + n + " tinggal " + Fmt.rp(w[1]);
        Ui.grow(r, Ui.fit(a, s + (more > 0 ? ", " + more + " lainnya" : ""), 15, Ui.text, 7), 0);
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
        alert(c);
        Ui.add(c, Ui.center(Ui.text(a, period == 2 ? "Saldo akhir bulan lalu" : "Total saldo", 16, Ui.sub, 7)), 14);
        TextView amount = Ui.center(Ui.fit(a, hide ? "Rp ••••••••" : Fmt.signed(bal), 42, !hide && bal < 0 ? Ui.red : Ui.text, 9));
        amount.setLetterSpacing(-.02f);
        if (hide) amount.setContentDescription("Saldo disembunyikan");
        Ui.add(c, amount, 1);

        LinearLayout w = Ui.row(a);
        w.setGravity(Gravity.CENTER);
        w.setMinimumHeight(Ui.dp(40));
        TextView say = Ui.fit(a, sisa(v, hide), 15, 0xffffffff, 7);
        ((Fit) say).cap = a.getResources().getDisplayMetrics().widthPixels - a.left - a.right - Ui.dp(40 + 21);
        w.addView(say);
        ImageView dn = new ImageView(a);
        dn.setImageDrawable(new Icon("chevron-down", 0xffffffff, Ui.dp(17), 2.6f));
        Ui.add(w, dn, 17, 17, 0, 4, 0, 0, 0);
        w.setContentDescription("Periode: " + PERIOD[period]);
        Ui.press(w, () -> Sheet.choose(a, "Periode masuk dan keluar", PERIOD, period, k -> { period = k; changed.run(); }));
        Ui.add(c, w, Ui.M, Ui.W, 0, 0, 43, 0, 0);
        LinearLayout two = Ui.row(a);
        Ui.grow(two, stat("Masuk", v[0], Ui.green, hide), 0);
        Ui.grow(two, stat("Keluar", v[1], Ui.red, hide), 10);
        Ui.add(c, two, 2);
        f.addView(c, Ui.fl(Ui.M, Ui.W, 0));
        // permukaan air tepat di bawah angka saldo, setinggi apa pun isi di atasnya
        c.addOnLayoutChangeListener((x, l, t, r, b, ol, ot, or, ob) -> { air.level = w.getTop() - Ui.dp(29); air.invalidate(); });
        return new View[]{f, c};
    }
    /** Kalimat di permukaan air: berapa bagian uang masuk yang masih tersisa. */
    static String sisa(long[] v, boolean hide) {
        String k = KAPAN[period];
        if (v[0] <= 0) return v[1] > 0 ? "Belum ada uang masuk" + k : "Belum ada catatan" + k;
        if (v[1] > v[0]) return "Uang keluar" + k + " melebihi uang masuk";
        return (period == 3 ? "Seluruh uang masuk" : "Uang masuk" + k) + " masih tersisa " + (hide ? "••" : Math.round((v[0] - v[1]) * 100.0 / v[0])) + "%";
    }
    private LinearLayout stat(String label, long v, int color, boolean hide) {
        LinearLayout l = Ui.col(a);
        l.setBackground(Ui.box(Ui.tema.card, 22));
        Ui.pad(l, 16, 10, 12, 11);
        l.addView(Ui.text(a, label, 14, Ui.sub, 5));
        Ui.add(l, Ui.fit(a, hide ? "Rp ••••••" : Fmt.rp(v), 18, color, 9), 2);
        return l;
    }

    /** Lingkaran sisa budget: airnya surut saat uangnya menipis. */
    static View drop(MainActivity a, long[] b) {
        JSONObject o = Store.budgets.optJSONObject((int) b[0]);
        LinearLayout l = Ui.col(a);
        l.setGravity(Gravity.CENTER_HORIZONTAL);
        FrameLayout f = new FrameLayout(a);
        Air air = new Air(a);
        air.back = Ui.raised;
        boolean low = b[2] <= 20;
        air.front = low ? Ui.tema.a : Ui.tema.a2; air.front2 = low ? Ui.tema.b : Ui.tema.b2;
        air.top = air.bottom = Ui.dp(34);
        air.amp = Ui.dp(2.5f); air.len = Ui.dp(68);
        air.level = Ui.dp(68) * (1 - Math.min(100, Math.max(0, b[2])) / 100f);
        f.addView(air, Ui.fl(68, 68, 0));
        f.addView(Budget.art(a, o, 38), Ui.fl(38, 38, Gravity.CENTER));
        l.addView(f, new LinearLayout.LayoutParams(Ui.dp(68), Ui.dp(68)));
        Ui.add(l, Ui.center(Ui.fit(a, Cats.brief(o.optString("name")), 14, Ui.text, 7)), 6);
        Ui.add(l, Ui.center(Ui.fit(a, Store.flag("hide") ? b[2] + "%" : b[1] < 0 ? "lewat " + Fmt.shortRp(-b[1]).replace("Rp ", "") : Fmt.shortRp(b[1]).replace("Rp ", ""), 14, b[1] < 0 ? Ui.red : Ui.sub, 5)), 1);
        Ui.press(l, () -> a.openSub(new Budget(a)));
        return l;
    }
}
