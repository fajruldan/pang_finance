package id.xdape.app;

import android.view.Gravity;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.List;

final class Home extends Screen.Page {
    private static int chart;                       // 0 minggu, 1 bulan, 2 tahun
    private TextView state;
    private Charts.Bars bars;
    private Tarik tarik;
    private boolean asked, began;                   // layar ditarik; sinkronnya sudah mulai
    Home(MainActivity a) { super(a, 0); }

    @Override android.widget.ScrollView scroller() {
        return tarik = new Tarik(a, () -> {
            asked = true;
            began = false;
            a.pullNow();
            final Tarik t = tarik;
            App.main.postDelayed(() -> { if (asked && t == tarik) finish(false); }, 60000);     // jaga-jaga, jangan berputar selamanya
        });
    }
    @Override android.view.View wrap(android.widget.ScrollView s) { return tarik.wrap(); }
    private void finish(boolean ok) {
        asked = false;
        tarik.done(ok);
        if (!ok && a.shows(this)) a.toast(Store.syncError.length() > 0 ? Store.syncError : "Belum berhasil, coba lagi", true);
    }

    /** Baris kecil di bawah tanggal, hanya muncul kalau data belum bisa terkirim. */
    private void problem() {
        int n = Store.pending();
        state.setText(Store.syncError + (n > 0 ? ", " + n + " belum terkirim" : ""));
        state.setVisibility(Store.syncError.length() > 0 ? android.view.View.VISIBLE : android.view.View.GONE);
    }
    @Override void sync() {
        if (state == null) return;
        problem();
        if (Store.syncing) { if (asked) began = true; return; }
        refresh();
        if (asked && began) finish(Store.syncError.length() == 0);
    }

    @Override void fill() {
        LinearLayout h = Ui.row(a), n = Ui.col(a);
        n.addView(Ui.fit(a, Fmt.lengkap(Fmt.today()), 15.5f, Ui.text, 7));
        state = Ui.fit(a, "", 13, Ui.amber, 5);
        problem();
        Ui.add(n, state, 6);
        Foto.Avatar av = new Foto.Avatar(a);            // hanya tampil; ganti foto lewat Menu
        Ui.add(h, av, 46, 46, 0, 0, 0, 12, 0);
        Ui.grow(h, n, 0);
        final int next = Ui.dark ? 1 : 2;
        Ui.add(h, Ui.iconBtn(a, Ui.dark ? "sun" : "moon", Ui.sub, Ui.dark ? "Ganti ke mode terang" : "Ganti ke mode gelap", () -> {
            App.prefs().edit().putInt("theme", next).apply();
            a.recreate();
        }), 40, 44, 0, 6, 0, 0, 0);
        final ImageView rf = Ui.iconBtn(a, "refresh-cw", Ui.sub, "Sinkronkan", () -> { });
        Ui.press(rf, () -> { rf.animate().rotationBy(360).setDuration(700).start(); a.pullNow(); });
        Ui.add(h, rf, 40, 44, 0, 0, 0, 0, 0);
        body.addView(h);

        Hero.alerts(a, body);                           // peringatan budget selalu paling atas, seperti di situs
        Ui.add(body, Hero.build(a, this::refresh), 14);
        if (Dompet.on()) Dompet.strip(a, body);
        quick();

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
        Ui.add(c, bars, Ui.M, 100, 0, 0, 10, 0, 0);
        series(bars, chart, first);

        LinearLayout r = Ui.row(a);
        Ui.grow(r, Ui.text(a, "Terbaru", 16.5f, Ui.text, 8), 4);
        TextView all = Ui.text(a, "Lihat semua", 13.5f, Ui.green, 7);
        Ui.pad(all, 8, 10, 4, 10);
        Ui.press(all, () -> a.showTab(1));
        r.addView(all);
        Ui.add(body, r, 14);
        final List<Tx> recent = Hero.txs();             // ikut periode di kartu saldo, seperti di situs
        if (Store.txs.isEmpty()) {
            LinearLayout e = card(2);
            e.addView(Ui.empty(a, "wallet", "Belum ada catatan", "Tekan tombol + di bawah untuk mencatat transaksi pertama."));
        } else if (recent.isEmpty()) {
            LinearLayout e = card(2);
            e.addView(Ui.center(Ui.text(a, "Belum ada transaksi pada periode ini", 14, Ui.muted, 5)));
        } else {
            LinearLayout l = Ui.add(body, Ui.col(a), 2);
            l.setBackground(Ui.box(Ui.surface, 22));
            Ui.pad(l, 6, 6, 6, 6);
            for (int i = 0; i < Math.min(6, recent.size()); i++) {
                final Tx x = recent.get(i);
                TxRow v = new TxRow(a);
                v.bind(x, true);
                v.setBackground(Ui.tap(0, 17));
                Ui.press(v, () -> a.openForm(x, x.income));
                l.addView(v);
            }
        }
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
