package id.xdape.app;

import android.view.Gravity;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Pilih warna, gaya ikon, dan bentuk menu bawah. Contohnya langsung berubah; baru dipasang setelah tombol di bawah ditekan. */
final class Tampil extends Screen.Page {
    private static int tab;
    private int warna = Tema.warna, ikon = Tema.ikon, bar = Tema.bar, mode = App.prefs().getInt("theme", 0);
    private boolean used;
    private TextView go;
    Tampil(MainActivity a) { super(a, 4); }
    @Override boolean sub() { return true; }
    @Override boolean alone() { return true; }
    @Override void leave() { if (!used) { Ui.init(a); a.bars(!Ui.dark); } }        // keluar tanpa memasang: kembali seperti semula

    @Override View wrap(android.widget.ScrollView s) {
        FrameLayout f = new FrameLayout(a);
        f.addView(s, Ui.fl(Ui.M, Ui.M, 0));
        holder = new FrameLayout(a);
        f.addView(holder, Ui.fl(Ui.M, Ui.W, Gravity.BOTTOM));
        foot();
        return frame = f;
    }
    private FrameLayout holder, frame;
    private int low;
    @Override void room(int bottom) { low = bottom; body.setPadding(Ui.dp(20), Ui.dp(12), Ui.dp(20), Ui.dp(96) + bottom); foot(); }
    private void foot() {
        if (holder == null) return;
        holder.removeAllViews();
        holder.setBackgroundColor(Ui.bg);
        holder.setPadding(Ui.dp(20), Ui.dp(10), Ui.dp(20), Ui.dp(16) + low);
        holder.addView(go = Ui.btn(a, L.t("Pakai tampilan ini"), true, this::use), Ui.fl(Ui.M, Ui.W, 0));
        if (frame != null) frame.setBackgroundColor(Ui.bg);
    }
    private void use() {
        used = true;
        App.prefs().edit().putInt("warna", warna).putInt("ikon", ikon).putInt("bar", bar).putInt("theme", mode).apply();
        a.recreate();
    }
    /** Pasang pilihan sementara ke halaman ini saja. */
    private void look() {
        boolean night = (a.getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK) == android.content.res.Configuration.UI_MODE_NIGHT_YES;
        Tema.ikon = ikon;
        Ui.set(warna, mode == 2 || mode == 0 && night);
        a.bars(!Ui.dark);
        refresh();
        foot();
    }

    @Override void fill() {
        body.addView(header(L.t("Tampilan"), null));
        Ui.add(body, sample(), Ui.M, 308, 0, 0, 12, 0, 0);
        Ui.add(body, seg(new String[]{L.t("Warna"), L.t("Ikon"), L.t("Menu bawah")}, tab, k -> { tab = k; refresh(); }), 14);
        if (tab == 0) colors(); else if (tab == 1) icons(); else bars();
    }
    private LinearLayout seg(String[] n, int on, Sheet.Pick p) {
        LinearLayout l = Ui.row(a);
        l.setBackground(Ui.box(Ui.raised, 26));
        Ui.pad(l, 4, 4, 4, 4);
        for (int i = 0; i < n.length; i++) {
            final int k = i;
            TextView t = Ui.center(Ui.fit(a, n[i], 15, i == on ? Ui.INK : Ui.text, 7));
            t.setBackground(Ui.tap(i == on ? Ui.NOTE : 0, 22));
            Ui.press(t, () -> { if (k != on) p.on(k); });
            Ui.add(l, t, 0, 44, 1, 0, 0, 0, 0);
        }
        return l;
    }

    // ── contoh ──
    private View sample() {
        FrameLayout f = new FrameLayout(a);
        f.setBackground(Ui.box(Ui.bg, 30, Ui.line));
        f.setClipToOutline(true);
        FrameLayout h = new FrameLayout(a);
        Air air = new Air(a);
        air.back = Ui.tema.hero; air.rear = Ui.tema.a2; air.rear2 = Ui.tema.b2; air.front = Ui.tema.a; air.front2 = Ui.tema.b;
        air.bottom = Ui.dp(26); air.top = Ui.dp(29); air.level = Ui.dp(84); air.gap = Ui.dp(10); air.amp = Ui.dp(5.5f);
        h.addView(air, Ui.fl(Ui.M, Ui.M, 0));
        LinearLayout c = Ui.col(a);
        Ui.pad(c, 14, 13, 14, 12);
        long bal = 0;
        boolean hide = Store.flag("hide");
        for (Tx x : Dompet.txs()) bal += x.signed();
        long[] v = Store.sum(Store.range(Fmt.today().substring(0, 7) + "-01", Fmt.today()));
        if (Dompet.on()) for (Tx x : Store.moves) bal += Dompet.flow(x, Dompet.actives());
        TextView title = Ui.center(Ui.text(a, L.t("Total saldo"), 14, Ui.text, 7)), sum = Ui.center(Ui.fit(a, hide ? "Rp ••••••••" : Fmt.signed(bal), 31, Ui.text, 9));
        c.addView(title, new LinearLayout.LayoutParams(Ui.M, Ui.W));
        Ui.add(c, sum, 1);
        air.ink(title, Ui.text, 0xffffffff); air.ink(sum, Ui.text, 0xffffffff);
        Ui.add(c, new View(a), Ui.M, 0, 1, 0, 0, 0, 0);
        LinearLayout r = Ui.row(a);
        for (int i = 0; i < 2; i++) {
            LinearLayout q = Ui.col(a);
            q.setBackground(Ui.box(Ui.tema.card, 17));
            Ui.pad(q, 8, 6, 8, 7);
            q.addView(Ui.center(Ui.text(a, i == 0 ? L.t("Masuk") : L.t("Keluar"), 13, Ui.text, 5)), new LinearLayout.LayoutParams(Ui.M, Ui.W));
            q.addView(Ui.center(Ui.fit(a, hide ? "Rp ••••••" : Fmt.rp(v[i]), 15, i == 0 ? Ui.green : Ui.red, 9)), new LinearLayout.LayoutParams(Ui.M, Ui.W));
            Ui.grow(r, q, i * 8);
        }
        c.addView(r);
        h.addView(c, Ui.fl(Ui.M, Ui.M, 0));
        f.addView(h, Ui.fl(Ui.M, 176, 0));
        LinearLayout t = Ui.row(a);
        Ui.pad(t, 10, 0, 10, 0);
        for (String[] k : KAT) {
            LinearLayout q = Ui.col(a);
            q.setGravity(Gravity.CENTER_HORIZONTAL);
            q.addView(Cats.badge(a, k[0], 42), new LinearLayout.LayoutParams(Ui.dp(42), Ui.dp(42)));
            Ui.add(q, Ui.center(Ui.fit(a, L.t(k[1]), 12, Ui.text, 7)), 3);
            Ui.grow(t, q, 0);
        }
        FrameLayout.LayoutParams lp = Ui.fl(Ui.M, Ui.W, Gravity.TOP);
        lp.topMargin = Ui.dp(186);
        f.addView(t, lp);
        f.addView(mini(bar), Ui.fl(Ui.M, 56, Gravity.BOTTOM));
        return f;
    }
    private static final String[][] KAT = {{"🍔 Makanan", "Makanan"}, {"🛵 Transport", "Transport"}, {"🛒 Belanja", "Belanja"}, {"💡 Tagihan & Utilitas", "Tagihan"}, {"🏠 Rumah", "Rumah"}};

    /** Gambar kecil menu bawah. */
    private View mini(int style) {
        FrameLayout f = new FrameLayout(a);
        LinearLayout l = Ui.row(a), p = style == Tema.MELAYANG ? Ui.row(a) : l;
        String[] ic = {"c-rumah", "m-riwayat", null, "m-rekap", "m-menu"};
        for (int i = 0; i < 5; i++) {
            if (i == 2) { if (style != Tema.MELAYANG) Ui.add(p, plus(style), style == Tema.PENUH ? 82 : 0, 44, style == Tema.PENUH ? 0 : 1, 0, 0, 0, 0); continue; }
            ImageView v = new ImageView(a);
            v.setImageDrawable(new Icon(ic[i], i == 0 ? Ui.link : Ui.sub, Ui.dp(21), 2.2f));
            v.setScaleType(ImageView.ScaleType.CENTER);
            Ui.add(p, v, 0, 44, 1, 0, 0, 0, 0);
        }
        FrameLayout.LayoutParams lp = Ui.fl(Ui.M, style == Tema.PENUH ? 50 : 44, Gravity.BOTTOM);
        if (style == Tema.PENUH) {
            View line = new View(a);
            line.setBackgroundColor(Ui.line);
            FrameLayout.LayoutParams q = Ui.fl(Ui.M, Ui.W, Gravity.TOP);
            q.height = Ui.dp(1.5f);
            q.topMargin = Ui.dp(5);
            f.addView(line, q);
        } else {
            lp.setMargins(Ui.dp(12), 0, Ui.dp(12), Ui.dp(8));
            p.setBackground(Ui.box(Ui.tema.card, 22, Ui.line));
            if (style == Tema.MELAYANG) { Ui.add(l, p, 0, 44, 1, 0, 0, 0, 0); Ui.add(l, plus(style), 44, 44, 0, 8, 0, 0, 0); }
        }
        f.addView(l, lp);
        return f;
    }
    private View plus(int style) {
        FrameLayout f = new FrameLayout(a);
        if (style == Tema.PENUH) {
            LinearLayout b = Ui.row(a);
            b.setGravity(Gravity.CENTER);
            b.setBackground(Ui.box(Ui.NOTE, 18));
            Ui.add(b, ico(16, 3.2f), 16, 16, 0, 0, 0, 3, 0);
            b.addView(Ui.text(a, L.t("Catat"), 14, Ui.INK, 8));
            f.addView(b, Ui.fl(80, 36, Gravity.CENTER));
        } else {
            ImageView i = ico(20, 3f);
            i.setBackground(Ui.box(Ui.NOTE, 22));
            f.addView(i, Ui.fl(style == Tema.MELAYANG ? 44 : 38, style == Tema.MELAYANG ? 44 : 38, Gravity.CENTER));
        }
        return f;
    }
    private ImageView ico(int size, float line) {
        ImageView i = new ImageView(a);
        i.setImageDrawable(new Icon("plus", Ui.INK, Ui.dp(size), line));
        i.setScaleType(ImageView.ScaleType.CENTER);
        return i;
    }

    // ── pilihan ──
    private void colors() {
        LinearLayout r = null;
        for (int i = 0; i < Tema.WARNA.length; i++) {
            final int k = i;
            if (i % 4 == 0) { r = Ui.row(a); Ui.add(body, r, i == 0 ? 16 : 10); }
            LinearLayout c = Ui.col(a);
            c.setGravity(Gravity.CENTER_HORIZONTAL);
            FrameLayout ring = new FrameLayout(a);
            int[] w = Tema.WARNA[i];
            android.graphics.drawable.GradientDrawable g = Ui.box(w[0], 27);
            if (w.length > 1) { g.setOrientation(android.graphics.drawable.GradientDrawable.Orientation.TL_BR); g.setColors(w); }
            View dot = new View(a);
            dot.setBackground(g);
            if (i == warna) { android.graphics.drawable.GradientDrawable o = Ui.box(Ui.bg, 33); o.setStroke(Ui.dp(3), Ui.text); ring.setBackground(o); }
            ring.addView(dot, Ui.fl(54, 54, Gravity.CENTER));
            if (i == warna) { ImageView ok = new ImageView(a); ok.setImageDrawable(new Icon("check", 0xffffffff, Ui.dp(27), 3.4f)); ring.addView(ok, Ui.fl(27, 27, Gravity.CENTER)); }
            c.addView(ring, new LinearLayout.LayoutParams(Ui.dp(66), Ui.dp(66)));
            Ui.add(c, Ui.center(Ui.fit(a, L.t(Tema.NAMA[i]), 13, Ui.text, 7)), 1);
            c.setContentDescription(L.t("Warna ") + L.t(Tema.NAMA[i]) + (i == warna ? L.t(", dipilih") : ""));
            Ui.press(c, () -> { warna = k; look(); });
            Ui.grow(r, c, 0);
        }
        Ui.add(body, seg(new String[]{L.t("Ikut HP"), L.t("Terang"), L.t("Gelap")}, mode, k -> { mode = k; look(); }), 16);
    }
    private LinearLayout option(boolean on, Runnable r) {
        LinearLayout l = Ui.col(a);
        android.graphics.drawable.GradientDrawable g = Ui.box(Ui.raised, 22);
        if (on) g.setStroke(Ui.dp(3), Ui.link);
        l.setBackground(g);
        Ui.press(l, r);
        return l;
    }
    private void icons() {
        for (int i = 0; i < Tema.IKON.length; i++) {
            final int k = i;
            LinearLayout o = option(i == ikon, () -> { ikon = k; look(); }), r = Ui.row(a);
            o.setContentDescription(L.t("Ikon ") + L.t(Tema.IKON[i]) + (i == ikon ? L.t(", dipilih") : ""));
            r.setMinimumHeight(Ui.dp(60));
            Ui.pad(r, 14, 0, 14, 0);
            Ui.grow(r, Ui.fit(a, L.t(Tema.IKON[i]), 16, Ui.text, 7), 0);
            int was = Tema.ikon;
            Tema.ikon = i;
            for (String[] q : KAT) Ui.add(r, Cats.badge(a, q[0], 32), 32, 32, 0, 6, 0, 0, 0);
            Tema.ikon = was;
            o.addView(r);
            Ui.add(body, o, i == 0 ? 16 : 9);
        }
    }
    private void bars() {
        for (int i = 0; i < Tema.BAR.length; i++) {
            final int k = i;
            LinearLayout o = option(i == bar, () -> { bar = k; refresh(); }), r = Ui.row(a);
            o.setContentDescription(L.t("Menu bawah ") + L.t(Tema.BAR[i][0]) + (i == bar ? L.t(", dipilih") : ""));
            Ui.pad(o, 12, 10, 12, 12);
            r.addView(Ui.text(a, L.t(Tema.BAR[i][0]), 16, Ui.text, 8));
            Ui.grow(r, Ui.fit(a, L.t(Tema.BAR[i][1]), 14, Ui.sub, 5), 8);
            Ui.add(o, r, Ui.M, Ui.W, 0, 4, 0, 4, 7);
            View m = mini(i);
            m.setBackground(Ui.box(Ui.bg, 16));
            m.setClipToOutline(true);
            o.addView(m, new LinearLayout.LayoutParams(Ui.M, Ui.dp(56)));
            Ui.add(body, o, i == 0 ? 16 : 9);
        }
    }
}
