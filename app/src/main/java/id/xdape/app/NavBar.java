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
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Menu bawah melayang: empat halaman dan tombol tambah di tengah. Saat halaman digulir ke bawah tulisannya hilang dan menunya mengecil jadi ikon saja. */
final class NavBar extends LinearLayout {
    interface Tap { void on(int tab); }
    static final int ADD = 2;
    private static final String[] ICON = {"house", "clipboard-list", null, "chart-column", "grid"};
    private static final String[] NAME = {"Beranda", "Riwayat", null, "Rekap", "Menu"};
    static final int TALL = 68, LESS = 16;                      // tinggi penuh dan pengurangannya saat ringkas (dp)
    private final LinearLayout[] item = new LinearLayout[5];
    private final ImageView[] ic = new ImageView[5];
    private final TextView[] tx = new TextView[5];
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF r = new RectF();
    private int sel = -1;
    private float pos, small;                                   // small: 0 lengkap, 1 ikon saja
    private boolean mini;
    private ValueAnimator anim;

    NavBar(Context c, final Tap tap) {
        super(c);
        setWillNotDraw(false);
        setGravity(Gravity.CENTER_VERTICAL);
        setElevation(Ui.dp(10));
        setOutlineProvider(new ViewOutlineProvider() {
            @Override public void getOutline(View v, Outline o) { o.setRoundRect(side(), top(), v.getWidth() - side(), v.getHeight(), Ui.dp(34)); }
        });
        Ui.pad(this, 6, 0, 6, 0);
        for (int i = 0; i < 5; i++) {
            final int k = i;
            LinearLayout l = item[i] = Ui.col(c);
            l.setGravity(Gravity.CENTER);
            if (i == ADD) {
                ImageView add = Ui.icon(c, "plus", Ui.INK, 26);
                add.setBackground(Ui.tap(Ui.NOTE, 27));
                add.setContentDescription("Catat transaksi");
                Ui.press(add, () -> tap.on(ADD));
                l.addView(add, new LayoutParams(Ui.dp(54), Ui.dp(54)));
                addView(l, new LayoutParams(0, Ui.M, 1));
                continue;
            }
            ic[i] = Ui.icon(c, ICON[i], Ui.muted, 23);
            tx[i] = Ui.center(Ui.fit(c, NAME[i], 11.5f / Ui.scale, Ui.muted, 7));     // tidak ikut diperbesar: lebar menu tetap
            l.addView(ic[i], new LayoutParams(Ui.dp(24), Ui.dp(24)));
            Ui.add(l, tx[i], Ui.W, Ui.W, 0, 0, 3, 0, 0);
            l.setContentDescription(NAME[i]);
            Ui.press(l, () -> tap.on(k));
            addView(l, new LayoutParams(0, Ui.M, 1));
        }
    }
    private int side() { return Math.round(Ui.dp(30) * small); }
    private int top() { return Math.round(Ui.dp(LESS) * small); }

    void select(int i) {
        if (i == sel) return;
        for (int k = 0; k < 5; k++) if (k != ADD) {
            int c = k == i ? Ui.green : Ui.muted;
            ((Icon) ic[k].getDrawable()).color(c);
            tx[k].setTextColor(c);
        }
        if (sel < 0) { pos = i; invalidate(); }
        else { final float from = pos; final int to = i; Charts.run(this, f -> pos = from + (to - from) * f, 320); }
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
        float mid = (top() + getHeight()) / 2f, w = getWidth() / 2f, k = w > 0 ? (w - side()) / w : 1;
        for (int i = 0; i < 5; i++) {
            if (i == ADD) {                                     // tombol tambah ikut mengecil supaya tetap di dalam menu
                item[i].setTranslationY(top() / 2f);
                item[i].setScaleX(1 - .24f * small);
                item[i].setScaleY(1 - .24f * small);
                continue;
            }
            float y = item[i].getTop() + ic[i].getTop() + ic[i].getHeight() / 2f, x = (item[i].getLeft() + item[i].getRight()) / 2f;
            ic[i].setTranslationY((mid - y) * small);
            tx[i].setAlpha(Math.max(0, 1 - small * 1.8f));
            item[i].setTranslationX((x - w) * (k - 1));
        }
        invalidateOutline();
        invalidate();
    }
    @Override protected void onDraw(Canvas c) {
        float in = Ui.dp(1) / 2f, rad = Ui.dp(34);
        r.set(side() + in, top() + in, getWidth() - side() - in, getHeight() - in);
        rad = Math.min(rad, (r.bottom - r.top) / 2);
        p.setStyle(Paint.Style.FILL);
        p.setColor(Ui.surface);
        c.drawRoundRect(r, rad, rad, p);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(Ui.dp(1));
        p.setColor(Ui.line);
        c.drawRoundRect(r, rad, rad, p);
        p.setStyle(Paint.Style.FILL);
        float w = (getWidth() - getPaddingLeft() - getPaddingRight()) / 5f, half = getWidth() / 2f, k = (half - side()) / half;
        float cx = half + (getPaddingLeft() + w * pos + w / 2 - half) * k, hw = Math.min(w * k / 2 - Ui.dp(2), Ui.dp(33 - 5 * small)), gap = Ui.dp(6);
        p.setColor(Ui.alpha(Ui.greenBg, Math.min(1, Math.abs(pos - ADD) * 1.4f)));    // memudar saat melewati tombol tengah
        r.set(cx - hw, top() + gap, cx + hw, getHeight() - gap);
        rad = (r.bottom - r.top) / 2;
        c.drawRoundRect(r, Math.min(rad, Ui.dp(26)), Math.min(rad, Ui.dp(26)), p);
    }
}
