package id.xdape.app;

import android.view.Gravity;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.ScrollView;

/** Satu halaman. */
abstract class Screen {
    final MainActivity a;
    final int tab;
    View view;
    Screen(MainActivity a, int tab) { this.a = a; this.tab = tab; }
    abstract View build();
    abstract void refresh();
    void sync() { }
    boolean sub() { return false; }
    /** Halaman tanpa menu bawah. */
    boolean alone() { return false; }
    /** Halaman ini baru saja ditinggalkan. */
    void leave() { }
    /** Halaman yang warnanya sampai ke belakang jam dan baterai. */
    boolean bleed() { return false; }
    /** Tab yang sedang terbuka ditekan lagi: kembali ke paling atas. */
    void top() { }
    /** Ruang kosong di bawah isi, supaya baris terakhir tidak tertutup menu melayang. */
    void room(int bottom) { }

    /** Judul halaman; sub-halaman mendapat tombol kembali. */
    LinearLayout header(String title, View right) {
        LinearLayout h = Ui.row(a);
        h.setMinimumHeight(Ui.dp(48));
        if (sub()) Ui.add(h, back(), 46, 46, 0, 0, 0, 12, 0);
        Ui.grow(h, Ui.one(Ui.text(a, title, sub() ? 24 : 28, Ui.text, 8)), 0);
        if (right != null) h.addView(right);
        return h;
    }
    private View back() {
        android.widget.ImageView i = new android.widget.ImageView(a);
        i.setImageDrawable(new Icon("back", Ui.text, Ui.dp(23), 2.6f));
        i.setScaleType(android.widget.ImageView.ScaleType.CENTER);
        i.setBackground(Ui.tap(Ui.raised, 23));
        i.setContentDescription(L.t("Kembali"));
        Ui.press(i, a::back);
        return i;
    }
    View plus(String label, Runnable r) {
        android.widget.ImageView i = new android.widget.ImageView(a);
        i.setImageDrawable(new Icon("plus", Ui.INK, Ui.dp(22), 3f));
        i.setScaleType(android.widget.ImageView.ScaleType.CENTER);
        i.setBackground(Ui.tap(Ui.NOTE, 23));
        i.setContentDescription(label);
        Ui.press(i, r);
        i.setLayoutParams(new LinearLayout.LayoutParams(Ui.dp(46), Ui.dp(46)));
        return i;
    }

    /** Halaman gulir biasa: isi dibangun ulang setiap data berubah, posisi gulir tetap. */
    abstract static class Page extends Screen {
        LinearLayout body;
        ScrollView scroll;
        boolean first = true;
        Page(MainActivity a, int tab) { super(a, tab); }
        abstract void fill();
        @Override View build() {
            ScrollView s = scroll = scroller();
            s.setVerticalScrollBarEnabled(false);
            s.setOnScrollChangeListener((v, x, y, ox, oy) -> { if (a.shows(this)) a.scrolled(y - oy, y <= 0); });
            s.setClipToPadding(false);
            body = Ui.col(a);
            Ui.pad(body, 20, 12, 20, 116);
            s.addView(body);
            refresh();
            return wrap(s);
        }
        ScrollView scroller() { return new ScrollView(a); }
        View wrap(ScrollView s) { return s; }
        @Override void top() { if (scroll != null) scroll.smoothScrollTo(0, 0); }
        @Override void room(int bottom) { if (body != null) body.setPadding(Ui.dp(20), Ui.dp(12), Ui.dp(20), Ui.dp(104) + bottom); }
        @Override void refresh() {
            if (body == null) return;
            body.removeAllViews();
            fill();
            first = false;
        }
        LinearLayout card(int top) { return Ui.add(body, Ui.card(a), top); }
        void section(String s) { Ui.add(body, Ui.text(a, s, 19, Ui.text, 8), Ui.M, Ui.W, 0, 0, 24, 0, 2); }
        /** Baris menu: ikon berwarna, judul, keterangan, dan isi di kanan. */
        LinearLayout item(LinearLayout p, String icon, String title, String sub, View right, Runnable r) {
            LinearLayout l = Ui.row(a);
            l.setMinimumHeight(Ui.dp(69));
            Ui.pad(l, 0, 9, 0, 9);
            Ui.add(l, sign(a, icon, 42), 42, 42, 0, 0, 0, 14, 0);
            LinearLayout t = Ui.col(a);
            t.addView(Ui.text(a, title, 17, Ui.text, 7));
            if (sub != null && sub.length() > 0) Ui.add(t, Ui.text(a, sub, 14, Ui.sub, 5), 3);
            Ui.grow(l, t, 0);
            if (right != null) { LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(right.getLayoutParams() == null ? Ui.W : right.getLayoutParams().width, right.getLayoutParams() == null ? Ui.W : right.getLayoutParams().height); lp.leftMargin = Ui.dp(10); lp.gravity = Gravity.CENTER_VERTICAL; l.addView(right, lp); }
            else if (r != null) Ui.add(l, Ui.icon(a, "chevron-right", Ui.sub, 20), 20, 20, 0, 8, 0, 0, 0);
            if (r != null) Ui.press(l, r);
            p.addView(l, new LinearLayout.LayoutParams(Ui.M, Ui.W));
            rule(p);
            return l;
        }
        /** Garis tipis pemisah baris. */
        void rule(LinearLayout p) {
            View v = new View(a);
            v.setBackgroundColor(Ui.line);
            p.addView(v, new LinearLayout.LayoutParams(Ui.M, Ui.dp(1.5f)));
        }
    }
    /** Ikon menu berwarna. PDF selalu merah dan Excel selalu hijau, apa pun gaya ikonnya. */
    static View sign(MainActivity a, String icon, int size) {
        boolean pdf = icon.equals("file-text"), xls = icon.equals("file-spreadsheet");
        if (!pdf && !xls) return Ui.badge(a, icon, tone(icon), tone(icon) >> 3, size);
        android.widget.ImageView i = new android.widget.ImageView(a);
        i.setImageDrawable(new Icon(icon, 0xffffffff, Ui.dp(size * .57f), 2.2f));
        i.setScaleType(android.widget.ImageView.ScaleType.CENTER);
        i.setBackground(Ui.box(pdf ? 0xffdc2626 : 0xff15803d, size / 3));
        return i;
    }
    private static final int[] TONE = {0xff0797b8, 0xff0c9a68, 0xff7c3aed, 0xff1877f2, 0xfff0560b, 0xff4f46e5, 0xffe0218a};
    /** Warna ikon menu, tetap untuk tiap ikon. */
    static int tone(String icon) {
        switch (icon) {
            case "m-budget": case "m-scan": case "sparkles": return TONE[0];
            case "m-tabungan": case "coins": return TONE[1];
            case "repeat": case "bell": return TONE[2];
            case "c-dompet": case "wallet": case "refresh-cw": return TONE[3];
            case "m-data": return TONE[4];
            case "m-log": case "eye-off": return TONE[5];
            case "m-tampil": case "id-card": return TONE[6];
            case "m-atur": return 0xff5b6b80;
            case "log-out": case "trash-2": return 0xffdc2626;
            default: return TONE[Math.floorMod(icon.hashCode(), TONE.length)];
        }
    }
}
