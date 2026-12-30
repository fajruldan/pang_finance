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
    @Override android.view.View wrap(android.widget.ScrollView s) {
        android.widget.FrameLayout f = (android.widget.FrameLayout) tarik.wrap();
        strip = new android.view.View(a);
        f.addView(strip, new android.widget.FrameLayout.LayoutParams(Ui.M, a.top));
        s.setFillViewport(true);
        body.setBackgroundColor(Ui.bg);
        s.setOnScrollChangeListener((v, x, y, ox, oy) -> { strip(y); if (a.shows(this)) a.scrolled(y - oy, y <= 0); });
        strip(0);
        return f;
    }
    private void finish(boolean ok) {
        asked = false;
        tarik.done(ok);
        if (!ok && a.shows(this)) a.toast(Store.syncError.length() > 0 ? Store.syncError : L.t("Belum berhasil, coba lagi"), true);
    }

    /** Baris kecil di bawah tanggal, hanya muncul kalau data belum bisa terkirim. */
    private void problem() {
        int n = Store.pending();
        state.setText(Store.syncError + (n > 0 ? ", " + n + L.t(" belum terkirim") : ""));
        state.setVisibility(Store.syncError.length() > 0 ? android.view.View.VISIBLE : android.view.View.GONE);
    }
    @Override void sync() {
        if (state == null) return;
        problem();
        if (Store.syncing) { if (asked) began = true; return; }
        refresh();
        if (asked && began) finish(Store.syncError.length() == 0);
    }

    @Override boolean bleed() { return true; }
    private LinearLayout top;                       // isi bagian atas, digeser turun setinggi bilah status
    private android.view.View strip;                // alas jam dan baterai saat halaman digulir
    private int waves;                              // tinggi bagian atas
    @Override void room(int bottom) {
        if (body == null) return;
        body.setPadding(0, 0, 0, Ui.dp(104) + bottom);
        if (top != null) Ui.pad(top, 20, 0, 20, 22);
        if (top != null) top.setPadding(top.getPaddingLeft(), a.top + Ui.dp(12), top.getPaddingRight(), top.getPaddingBottom());
        if (strip != null) { android.view.ViewGroup.LayoutParams lp = strip.getLayoutParams(); lp.height = a.top; strip.setLayoutParams(lp); }
        tarik.inset(a.top);
    }
    private void strip(int y) {
        strip.setAlpha(y > 0 ? 1 : 0);
        strip.setBackgroundColor(y < waves - a.top ? Ui.tema.hero : Ui.bg);
    }

    @Override void fill() {
        LinearLayout h = Ui.row(a), n = Ui.col(a);
        n.addView(Ui.fit(a, L.t("Halo, ") + Store.user, 16, Ui.text, 8));
        Ui.add(n, Ui.fit(a, Fmt.lengkap(Fmt.today()), 13, Ui.sub, 5), 1);
        state = Ui.fit(a, "", 13, Ui.amber, 7);
        problem();
        Ui.add(n, state, 2);
        Foto.Avatar av = new Foto.Avatar(a);            // hanya tampil; ganti foto lewat Menu
        Ui.add(h, av, 46, 46, 0, 0, 0, 12, 0);
        Ui.grow(h, n, 0);
        final int next = Ui.dark ? 1 : 2;
        round(h, Ui.dark ? "sun" : "moon", Ui.dark ? L.t("Ganti ke mode terang") : L.t("Ganti ke mode gelap"), () -> {
            App.prefs().edit().putInt("theme", next).apply();
            a.recreate();
        });
        final boolean hide = Store.flag("hide");
        round(h, hide ? "eye-off" : "eye", hide ? L.t("Tampilkan saldo") : L.t("Sembunyikan saldo"), () -> { Store.setFlag("hide", !hide); refresh(); });

        android.view.View[] v = Hero.build(a, h, this::refresh);
        top = (LinearLayout) v[1];
        top.setPadding(top.getPaddingLeft(), a.top + Ui.dp(12), top.getPaddingRight(), top.getPaddingBottom());
        v[0].addOnLayoutChangeListener((x, l, t, r, b, ol, ot, or, ob) -> waves = b - t);
        body.addView(v[0], new LinearLayout.LayoutParams(Ui.M, Ui.W));

        final LinearLayout p = Ui.col(a);
        Ui.pad(p, 20, 0, 20, 0);
        body.addView(p);
        // ── menu cepat ──
        String[][] menu = {{"file-text", L.t("Rekap PDF")}, {"file-spreadsheet", L.t("Rekap Excel")}, {"m-scan", L.t("Scan struk")}, {"m-riwayat", L.t("Kalender")},
                {"m-budget", L.t("Budget")}, {"m-tabungan", L.t("Tabungan")}, {"repeat", L.t("Terjadwal")}, {"c-dompet", L.t("Dompet")}};
        Runnable[] go = {() -> new DataPage(a).quick(true), () -> new DataPage(a).quick(false), () -> Scan.open(a), () -> { Store.setFlag("kalender", true); Store.setFlag("kal_tutup", false); a.showTab(1); },
                () -> a.openSub(new Budget(a)), () -> a.openSub(new Goals(a)), () -> a.openSub(new Recurring(a)), () -> a.openSub(new Dompet(a))};
        LinearLayout r = null;
        for (int i = 0; i < menu.length; i++) {
            if (i % 4 == 0) { r = Ui.row(a); r.setGravity(Gravity.TOP); Ui.add(p, r, i == 0 ? 20 : 16); }
            LinearLayout q = Ui.col(a);
            q.setGravity(Gravity.CENTER_HORIZONTAL);
            q.addView(Screen.sign(a, menu[i][0], 54), new LinearLayout.LayoutParams(Ui.dp(54), Ui.dp(54)));
            Ui.add(q, Ui.center(Ui.fit(a, menu[i][1], 12.5f, Ui.text, 7)), 7);
            q.setContentDescription(menu[i][1]);
            Ui.press(q, go[i]);
            Ui.add(r, q, 0, Ui.W, 1, i % 4 == 0 ? 0 : 6, 0, 0, 0);
        }

        title(p, L.t("Terbaru"), L.t("Riwayat"), () -> a.showTab(1));
        final List<Tx> recent = Dompet.txs();
        if (recent.isEmpty()) p.addView(Ui.empty(a, "c-dompet", L.t("Belum ada catatan"), L.t("Tekan tombol tambah di bawah untuk mencatat transaksi pertama.")));
        for (int i = 0; i < Math.min(5, recent.size()); i++) {
            final Tx x = recent.get(i);
            TxRow w = new TxRow(a);
            w.bind(x, true);
            Ui.press(w, () -> a.openForm(x, x.income));
            p.addView(w);
        }

        LinearLayout t = Ui.row(a);
        Ui.grow(t, Ui.fit(a, L.t("Arus kas"), 19, Ui.text, 8), 0);
        String[] nm = {L.t("Minggu"), L.t("Bulan"), L.t("Tahun")};
        for (int i = 0; i < 3; i++) {
            final int k = i;
            TextView x = Ui.center(Ui.text(a, nm[i], 14, i == chart ? Ui.INK : Ui.sub, 7));
            x.setBackground(Ui.tap(i == chart ? Ui.NOTE : 0, 17));
            Ui.pad(x, 12, 0, 12, 0);
            Ui.press(x, () -> { chart = k; first = true; refresh(); });
            Ui.add(t, x, Ui.W, 34, 0, 2, 0, 0, 0);
        }
        Ui.add(p, t, 24);
        bars = new Charts.Bars(a);
        Ui.add(p, bars, Ui.M, 116, 0, 0, 12, 0, 0);
        series(bars, chart, first);
    }
    private void title(LinearLayout p, String s, String more, Runnable go) {
        LinearLayout r = Ui.row(a);
        Ui.grow(r, Ui.text(a, s, 19, Ui.text, 8), 0);
        TextView m = Ui.text(a, more, 15, Ui.link, 7);
        Ui.pad(m, 10, 8, 0, 8);
        Ui.press(m, go);
        r.addView(m);
        Ui.add(p, r, 16);
    }
    private void round(LinearLayout h, String icon, String label, Runnable go) {
        ImageView i = new ImageView(a);
        i.setImageDrawable(new Icon(icon, Ui.text, Ui.dp(22), 2.2f));
        i.setScaleType(ImageView.ScaleType.CENTER);
        i.setBackground(Ui.tap(Ui.tema.card, 23));
        i.setContentDescription(label);
        Ui.press(i, go);
        Ui.add(h, i, 46, 46, 0, 8, 0, 0, 0);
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
