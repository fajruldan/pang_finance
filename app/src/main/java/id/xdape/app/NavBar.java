package id.xdape.app;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Outline;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.Gravity;
import android.view.View;
import android.view.ViewOutlineProvider;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * Menu bawah dengan tiga bentuk (Tema.bar): Penuh menempel di bawah, Melayang dengan tombol tambah terpisah, dan Kapsul
 * dengan tombol tambah di tengah. Saat halaman digulir ke bawah tulisannya hilang dan menunya mengecil jadi ikon saja.
 */
final class NavBar extends LinearLayout {
    interface Tap { void on(int tab); }
    static final int ADD = 2;
    private static final String[] ICON = {"c-rumah", "m-riwayat", null, "m-rekap", "m-menu"};
    private static final String[] NAME = {"Beranda", "Riwayat", null, "Rekap", "Menu"};
    private final int style = Tema.bar;
    private final LinearLayout[] item = new LinearLayout[5];
    private final ImageView[] ic = new ImageView[5];
    private final TextView[] tx = new TextView[5];
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF r = new RectF();
    private View add;
    private int sel = -1, low;                                   // low: ruang garis navigasi HP di bawah menu Penuh (px)
    private float small;                                        // 0 lengkap, 1 ikon saja
    private boolean mini;
    private ValueAnimator anim;

    NavBar(Context c, final Tap tap) {
        super(c);
        setWillNotDraw(false);
        setClipChildren(false);
        setClipToPadding(false);
        setGravity(Gravity.CENTER_VERTICAL);
        if (style != Tema.PENUH) {
            setElevation(Ui.dp(10));
            setOutlineProvider(new ViewOutlineProvider() {
                @Override public void getOutline(View v, Outline o) { box(); o.setRoundRect(Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom), Math.min(Ui.dp(34), r.height() / 2)); }
            });
        }
        for (int i = 0; i < 5; i++) if (i != ADD || style != Tema.MELAYANG) cell(c, i, tap);
        if (style == Tema.MELAYANG) cell(c, ADD, tap);
    }
    private void cell(Context c, final int i, final Tap tap) {
        LinearLayout l = item[i] = Ui.col(c);
        l.setGravity(Gravity.CENTER);
        if (i == ADD) {
            if (style == Tema.PENUH) {
                LinearLayout b = Ui.row(c);
                b.setGravity(Gravity.CENTER);
                b.setBackground(Ui.tap(Ui.NOTE, 26));
                ImageView q = new ImageView(c);
                q.setImageDrawable(new Icon("plus", Ui.INK, Ui.dp(21), 3.2f));
                Ui.add(b, q, 21, 21, 0, 0, 0, 5, 0);
                b.addView(Ui.text(c, L.t("Catat"), 17 / Ui.scale, Ui.INK, 8));
                add = b;
                l.addView(b, new LayoutParams(Ui.dp(104), Ui.dp(52)));
                addView(l, new LayoutParams(Ui.dp(112), Ui.M));
            } else {
                int d = style == Tema.MELAYANG ? 68 : 54;
                ImageView q = new ImageView(c);
                q.setImageDrawable(new Icon("plus", Ui.INK, Ui.dp(style == Tema.MELAYANG ? 30 : 26), 3f));
                q.setScaleType(ImageView.ScaleType.CENTER);
                q.setBackground(Ui.tap(Ui.NOTE, d / 2f));
                add = q;
                l.addView(q, new LayoutParams(Ui.dp(d), Ui.dp(d)));
                if (style == Tema.MELAYANG) { q.setElevation(Ui.dp(10)); LayoutParams lp = new LayoutParams(Ui.dp(68), Ui.M); lp.leftMargin = Ui.dp(10); addView(l, lp); l.setClipChildren(false); }
                else addView(l, new LayoutParams(0, Ui.M, 1));
            }
            add.setContentDescription(L.t("Catat transaksi"));
            Ui.press(add, () -> tap.on(ADD));
            return;
        }
        ic[i] = new ImageView(c);
        ic[i].setImageDrawable(new Icon(ICON[i], Ui.sub, Ui.dp(25), 2.2f));
        ic[i].setScaleType(ImageView.ScaleType.CENTER);
        tx[i] = Ui.center(Ui.fit(c, L.t(NAME[i]), 13 / Ui.scale, Ui.sub, 7));     // tidak ikut diperbesar: lebar menu tetap
        l.addView(ic[i], new LayoutParams(Ui.dp(26), Ui.dp(25)));
        Ui.add(l, tx[i], Ui.W, Ui.W, 0, 0, 3, 0, 0);
        l.setContentDescription(L.t(NAME[i]));
        Ui.press(l, () -> tap.on(i));
        addView(l, new LayoutParams(0, Ui.M, 1));
    }
    /** Tempatkan menu menurut bentuknya dan tepi layar HP. */
    void edges(int left, int right, int bottom) {
        FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) getLayoutParams();
        lp.gravity = Gravity.BOTTOM;
        if (style == Tema.PENUH) {
            low = bottom;
            lp.height = Ui.dp(78) + bottom;
            lp.setMargins(0, 0, 0, 0);
            setPadding(left + Ui.dp(6), 0, right + Ui.dp(6), bottom);
        } else {
            lp.height = Ui.dp(68);
            lp.setMargins(left + Ui.dp(16), 0, right + Ui.dp(16), bottom > 0 ? bottom + Ui.dp(6) : Ui.dp(18));
            setPadding(style == Tema.MELAYANG ? Ui.dp(8) : Ui.dp(6), 0, style == Tema.MELAYANG ? 0 : Ui.dp(6), 0);
        }
        setLayoutParams(lp);
    }
    private float side() { return style == Tema.KAPSUL ? Ui.dp(30) * small : 0; }
    private float top() { return Ui.dp(style == Tema.PENUH ? 22 : 16) * small; }
    private void box() { r.set(side(), top(), getWidth() - side() - (style == Tema.MELAYANG ? Ui.dp(78) : 0), getHeight()); }

    void select(int i) {
        if (i == sel) return;
        for (int k = 0; k < 5; k++) if (k != ADD) {
            int c = k == i ? Ui.link : Ui.sub;
            ((Icon) ic[k].getDrawable()).color(c);
            tx[k].setTextColor(c);
            tx[k].setTypeface(Ui.font(k == i ? 8 : 7));
        }
        if (sel >= 0) { final ImageView v = ic[i]; v.setScaleX(.8f); v.setScaleY(.8f); v.animate().scaleX(1).scaleY(1).setDuration(260).setInterpolator(Ui.OUT).start(); }
        sel = i;
    }

    /** true = sembunyikan tulisan. */
    void mini(boolean on) {
        if (on == mini) return;
        mini = on;
        if (anim != null) anim.cancel();
        final float from = small, to = on ? 1 : 0;
        anim = ValueAnimator.ofFloat(0, 1);
        anim.setDuration(240);
        anim.setInterpolator(Ui.OUT);
        anim.addUpdateListener(x -> { small = from + (to - from) * (Float) x.getAnimatedValue(); place(); });
        anim.start();
    }
    boolean isMini() { return mini; }

    // hanya digeser dan digambar ulang, tanpa menghitung ulang tata letak: tetap mulus saat menggulir
    private void place() {
        float mid = (top() + getHeight() - low) / 2f, w = getWidth() / 2f, k = w > 0 ? (w - side()) / w : 1, s = 1 - (style == Tema.PENUH ? .12f : .22f) * small;
        for (int i = 0; i < 5; i++) {
            if (i == ADD) {                                     // tombol tambah ikut mengecil supaya tetap di dalam menu
                item[i].setTranslationY(top() / 2f);
                add.setScaleX(s);
                add.setScaleY(s);
                continue;
            }
            float y = item[i].getTop() + ic[i].getTop() + ic[i].getHeight() / 2f, x = (item[i].getLeft() + item[i].getRight()) / 2f;
            ic[i].setTranslationY((mid - y) * small);
            tx[i].setAlpha(Math.max(0, 1 - small * 1.8f));
            item[i].setTranslationX((x - w) * (k - 1));
        }
        if (style != Tema.PENUH) invalidateOutline();
        invalidate();
    }
    @Override protected void onDraw(Canvas c) {
        box();
        p.setStyle(Paint.Style.FILL);
        if (style == Tema.PENUH) {
            p.setColor(Ui.bg);
            c.drawRect(r.left, r.top, r.right, r.bottom, p);
            p.setColor(Ui.line);
            c.drawRect(r.left, r.top, r.right, r.top + Ui.dp(1.5f), p);
            return;
        }
        float rad = Math.min(Ui.dp(34), r.height() / 2);
        p.setColor(Ui.tema.card);
        c.drawRoundRect(r, rad, rad, p);
    }
}
