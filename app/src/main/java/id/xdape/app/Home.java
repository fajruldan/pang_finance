package id.xdape.app;

import android.view.Gravity;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONObject;

import java.util.Calendar;
import java.util.List;

final class Home extends Screen.Page {
    private static int chart;                       // 0 minggu, 1 bulan, 2 tahun
    private TextView state;
    private Charts.Bars bars;
    Home(MainActivity a) { super(a, 0); }

    private static String salam() {
        int h = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        return h < 4 ? "Selamat malam" : h < 11 ? "Selamat pagi" : h < 15 ? "Selamat siang" : h < 18 ? "Selamat sore" : "Selamat malam";
    }
    private String status() {
        if (Store.syncing) return "Menyinkronkan...";
        int n = Store.pending();
        if (Store.syncError.length() > 0) return Store.syncError + (n > 0 ? ", " + n + " belum terkirim" : "");
        return n > 0 ? "Mengirim " + n + " perubahan" : "Semua tersimpan";
    }
    @Override void sync() {
        if (state == null) return;
        state.setText(status());
        state.setTextColor(Store.syncError.length() > 0 && !Store.syncing ? Ui.amber : Ui.muted);
        if (!Store.syncing) refresh();
    }

    @Override void fill() {
        LinearLayout h = Ui.row(a), n = Ui.col(a);
        n.addView(Ui.fit(a, salam() + ", " + Store.user, 19, Ui.text, 8));
        state = Ui.one(Ui.text(a, status(), 13, Store.syncError.length() > 0 ? Ui.amber : Ui.muted, 5));
        Ui.add(n, state, 6);
        Foto.Avatar av = new Foto.Avatar(a);
        Ui.press(av, () -> Foto.menu(a));
        Ui.add(h, av, 46, 46, 0, 0, 0, 12, 0);
        Ui.grow(h, n, 0);
        final ImageView rf = Ui.iconBtn(a, "refresh-cw", Ui.sub, "Sinkronkan", () -> { });
        Ui.press(rf, () -> { rf.animate().rotationBy(360).setDuration(700).start(); a.pull(); });
        Ui.add(h, rf, 44, 44, 0, 8, 0, 0, 0);
        body.addView(h);

        note();
        quick();
        alerts();

        LinearLayout c = card(14);
        LinearLayout t = Ui.row(a);
        Ui.grow(t, Ui.fit(a, "Arus kas", 16.5f, Ui.text, 8), 0);
        String[] p = {"Minggu", "Bulan", "Tahun"};
        for (int i = 0; i < 3; i++) {
            final int k = i;
            TextView x = Ui.center(Ui.text(a, p[i], 12.5f, i == chart ? Ui.green : Ui.muted, 7));
            x.setBackground(Ui.tap(i == chart ? Ui.greenBg : 0, 15));
            Ui.pad(x, 9, 0, 9, 0);
            Ui.press(x, () -> { chart = k; first = true; refresh(); });
            Ui.add(t, x, Ui.W, 32, 0, 2, 0, 0, 0);
        }
        c.addView(t);
        bars = new Charts.Bars(a);
        Ui.add(c, bars, Ui.M, 188, 0, 0, 14, 0, 0);
        series(bars, chart, first);

        LinearLayout r = Ui.row(a);
        Ui.grow(r, Ui.text(a, "Terbaru", 16.5f, Ui.text, 8), 4);
        TextView all = Ui.text(a, "Lihat semua", 13.5f, Ui.green, 7);
        Ui.pad(all, 8, 10, 4, 10);
        Ui.press(all, () -> a.showTab(1));
        r.addView(all);
        Ui.add(body, r, 14);
        if (Store.txs.isEmpty()) {
            LinearLayout e = card(2);
            e.addView(Ui.empty(a, "wallet", "Belum ada catatan", "Tekan tombol + di bawah untuk mencatat transaksi pertama."));
        } else {
            LinearLayout l = Ui.add(body, Ui.col(a), 2);
            l.setBackground(Ui.box(Ui.surface, 22));
            Ui.pad(l, 6, 6, 6, 6);
            for (int i = 0; i < Math.min(6, Store.txs.size()); i++) {
                final Tx x = Store.txs.get(i);
                TxRow v = new TxRow(a);
                v.bind(x, true);
                v.setBackground(Ui.tap(0, 17));
                Ui.press(v, () -> a.openForm(x, x.income));
                l.addView(v);
            }
        }
    }

    private void note() {
        final boolean hide = Store.flag("hide");
        long[] all = Store.sum(Store.txs);
        String ym = Fmt.today().substring(0, 7);
        long[] m = Store.sum(Store.range(ym + "-01", Fmt.ymLast(ym)));
        LinearLayout c = Ui.col(a);
        c.setBackground(new Note());
        Ui.pad(c, 32, 28, 32, 26);
        LinearLayout t = Ui.row(a);
        Ui.grow(t, Ui.text(a, "Saldo", 14, Ui.INK2, 7), 0);
        ImageView eye = Ui.iconBtn(a, hide ? "eye-off" : "eye", Ui.INK, hide ? "Tampilkan saldo" : "Sembunyikan saldo", () -> { Store.setFlag("hide", !hide); refresh(); });
        Ui.add(t, eye, 40, 40, 0, 0, -10, -8, -10);
        c.addView(t);
        long bal = all[0] - all[1];
        String s = hide ? "Rp ••••••" : Fmt.signed(bal);
        Ui.add(c, Ui.fit(a, s, 33, Ui.INK, 8), 10);
        LinearLayout r = Ui.row(a);
        r.setGravity(Gravity.TOP);
        Ui.grow(r, small("arrow-down-left", "Masuk bulan ini", hide ? "••••" : Fmt.rp(m[0])), 0);
        Ui.grow(r, small("arrow-up-right", "Keluar bulan ini", hide ? "••••" : Fmt.rp(m[1])), 10);
        Ui.add(c, r, 22);
        Ui.add(body, c, 14);
    }
    private LinearLayout small(String icon, String label, String v) {
        LinearLayout l = Ui.col(a), h = Ui.row(a);
        Ui.add(h, Ui.icon(a, icon, Ui.INK2, 15), 15, 15, 0, 0, 0, 4, 0);
        h.addView(Ui.fit(a, label, 12, Ui.INK2, 7));
        l.addView(h);
        Ui.add(l, Ui.fit(a, v, 15.5f, Ui.INK, 8), 6);
        return l;
    }

    private void quick() {
        LinearLayout r = Ui.row(a);
        tile(r, "arrow-up-right", "Keluar", Ui.red, Ui.redBg, 0, () -> a.openForm(null, false));
        tile(r, "arrow-down-left", "Masuk", Ui.green, Ui.greenBg, 8, () -> a.openForm(null, true));
        tile(r, "scan-line", "Scan struk", Ui.amber, Ui.amberBg, 8, () -> Scan.open(a));
        tile(r, "file-text", "Laporan", Ui.sub, Ui.raised, 8, () -> a.openSub(new DataPage(a)));
        Ui.add(body, r, 12);
    }
    private void tile(LinearLayout r, String icon, String s, int c, int bg, int left, Runnable go) {
        LinearLayout l = Ui.col(a);
        l.setGravity(Gravity.CENTER);
        l.setBackground(Ui.tap(Ui.surface, 20));
        ImageView i = Ui.icon(a, icon, c, 21);
        i.setBackground(Ui.box(bg, 14));
        l.addView(i, new LinearLayout.LayoutParams(Ui.dp(42), Ui.dp(42)));
        Ui.add(l, Ui.center(Ui.fit(a, s, 12.5f, Ui.text, 7)), 8);
        Ui.press(l, go);
        Ui.add(r, l, 0, 92, 1, left, 0, 0, 0);
    }

    private void alerts() {
        long[] sp = Store.budgetSpent();
        int shown = 0, more = 0;
        for (int i = 0; i < sp.length; i++) {
            JSONObject b = Store.budgets.optJSONObject(i);
            long lim = b.optLong("limit");
            int pct = lim > 0 ? Math.round(sp[i] * 100f / lim) : 0;
            if (pct < 80) continue;
            if (++shown > 2) { more++; continue; }
            boolean over = pct >= 100;
            alert(b.optString("icon") + "  " + b.optString("name") + (over ? " melewati budget " : " hampir habis ") + "(" + pct + "%)", over);
        }
        if (more > 0) alert("Ada " + more + " budget lain yang perlu dilihat", false);
    }
    private void alert(String s, boolean over) {
        LinearLayout l = Ui.row(a);
        l.setBackground(Ui.tap(over ? Ui.redBg : Ui.amberBg, 16));
        Ui.pad(l, 14, 13, 10, 13);
        Ui.grow(l, Ui.text(a, s, 13.5f, over ? Ui.red : Ui.amber, 7), 0);
        Ui.add(l, Ui.icon(a, "chevron-right", over ? Ui.red : Ui.amber, 17), 18, 18, 0, 6, 0, 0, 0);
        Ui.press(l, () -> a.openSub(new Budget(a)));
        Ui.add(body, l, 8);
    }

    static void series(Charts.Bars b, int mode, boolean anim) {
        String today = Fmt.today();
        int n = mode == 0 ? 7 : mode == 1 ? 4 : 12;
        String[] l = new String[n];
        long[] in = new long[n], out = new long[n];
        long now = Fmt.epoch(today);
        for (int i = 0; i < n; i++) {
            if (mode == 0) { String d = Fmt.fromEpoch(now - 6 + i); l[i] = Fmt.HR[Fmt.dow(d)]; }
            else if (mode == 1) l[i] = Fmt.day(Fmt.fromEpoch(now - 27 + i * 7)) + "–" + Fmt.day(Fmt.fromEpoch(now - 21 + i * 7));
            else l[i] = Fmt.BLN[i + 1];
        }
        String yr = today.substring(0, 4), from = Fmt.fromEpoch(now - (mode == 0 ? 6 : 27));
        List<Tx> txs = mode == 2 ? Store.range(yr + "-01-01", yr + "-12-31") : Store.range(from, today);
        for (Tx t : txs) {
            int k = mode == 2 ? Fmt.month(t.date) - 1 : (int) (Fmt.epoch(t.date) - Fmt.epoch(from)) / (mode == 0 ? 1 : 7);
            if (t.income) in[k] += t.amount; else out[k] += t.amount;
        }
        b.set(l, in, out, anim);
    }
}
