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
    /** Tab yang sedang terbuka ditekan lagi: kembali ke paling atas. */
    void top() { }
    /** Ruang kosong di bawah isi, supaya baris terakhir tidak tertutup menu melayang. */
    void room(int bottom) { }

    /** Judul halaman; sub-halaman mendapat tombol kembali. */
    LinearLayout header(String title, View right) {
        LinearLayout h = Ui.row(a);
        h.setMinimumHeight(Ui.dp(48));
        if (sub()) Ui.add(h, Ui.iconBtn(a, "back", Ui.text, "Kembali", a::back), 44, 44, 0, -12, 0, 2, 0);
        Ui.grow(h, Ui.one(Ui.text(a, title, 25, Ui.text, 8)), 0);
        if (right != null) h.addView(right);
        return h;
    }
    View plus(String label, Runnable r) {
        android.widget.ImageView i = Ui.icon(a, "plus", Ui.INK, 22);
        i.setBackground(Ui.tap(Ui.NOTE, 15));
        i.setContentDescription(label);
        Ui.press(i, r);
        i.setLayoutParams(new LinearLayout.LayoutParams(Ui.dp(44), Ui.dp(44)));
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
            Ui.pad(body, 18, 10, 18, 116);
            s.addView(body);
            refresh();
            return wrap(s);
        }
        ScrollView scroller() { return new ScrollView(a); }
        View wrap(ScrollView s) { return s; }
        @Override void top() { if (scroll != null) scroll.smoothScrollTo(0, 0); }
        @Override void room(int bottom) { if (body != null) body.setPadding(Ui.dp(18), Ui.dp(10), Ui.dp(18), Ui.dp(104) + bottom); }
        @Override void refresh() {
            if (body == null) return;
            body.removeAllViews();
            fill();
            first = false;
        }
        LinearLayout card(int top) { return Ui.add(body, Ui.card(a), top); }
        void section(String s) { Ui.add(body, Ui.text(a, s, 14, Ui.sub, 7), Ui.M, Ui.W, 0, 4, 24, 0, 2); }
        /** Baris menu: ikon, judul, keterangan, dan isi di kanan. */
        LinearLayout item(LinearLayout p, String icon, String title, String sub, View right, Runnable r) {
            LinearLayout l = Ui.row(a);
            l.setMinimumHeight(Ui.dp(64));
            Ui.pad(l, 12, 10, 14, 10);
            android.widget.ImageView i = Ui.icon(a, icon, Ui.green, 20);
            i.setBackground(Ui.box(Ui.greenBg, 13));
            Ui.add(l, i, 40, 40, 0, 0, 0, 12, 0);
            LinearLayout t = Ui.col(a);
            t.addView(Ui.text(a, title, 15.5f, Ui.text, 7));
            if (sub != null && sub.length() > 0) Ui.add(t, Ui.text(a, sub, 13, Ui.muted, 5), 4);
            Ui.grow(l, t, 0);
            if (right != null) { LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(right.getLayoutParams() == null ? Ui.W : right.getLayoutParams().width, right.getLayoutParams() == null ? Ui.W : right.getLayoutParams().height); lp.leftMargin = Ui.dp(10); lp.gravity = Gravity.CENTER_VERTICAL; l.addView(right, lp); }
            else if (r != null) Ui.add(l, Ui.icon(a, "chevron-right", Ui.muted, 18), 20, 20, 0, 8, 0, 0, 0);
            if (r != null) { l.setBackground(Ui.tap(Ui.surface, 20)); Ui.press(l, r); } else l.setBackground(Ui.box(Ui.surface, 20));
            Ui.add(p, l, 8);
            return l;
        }
    }
}
