package id.xdape.app;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.Gravity;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Menu bawah melayang: empat halaman dan tombol catat di tengah. */
final class NavBar extends LinearLayout {
    interface Tap { void on(int tab); }
    private static final String[] ICON = {"house", "clipboard-list", null, "chart-column", "grid"};
    private static final String[] NAME = {"Beranda", "Riwayat", null, "Rekap", "Menu"};
    private final ImageView[] ic = new ImageView[5];
    private final TextView[] tx = new TextView[5];
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF r = new RectF();
    private int sel = -1;
    private float pos;

    NavBar(Context c, final Tap tap) {
        super(c);
        setWillNotDraw(false);
        setGravity(Gravity.CENTER_VERTICAL);
        setBackground(Ui.box(Ui.surface, 34, Ui.line));
        setElevation(Ui.dp(10));
        Ui.pad(this, 6, 6, 6, 6);
        for (int i = 0; i < 5; i++) {
            final int k = i;
            LinearLayout l = Ui.col(c);
            l.setGravity(Gravity.CENTER);
            if (i == 2) {
                ImageView add = Ui.icon(c, "plus", Ui.INK, 26);
                add.setBackground(Ui.tap(Ui.NOTE, 27));
                add.setContentDescription("Catat transaksi");
                Ui.press(add, () -> tap.on(2));
                l.addView(add, new LayoutParams(Ui.dp(54), Ui.dp(54)));
            } else {
                ic[i] = Ui.icon(c, ICON[i], Ui.muted, 22);
                tx[i] = Ui.center(Ui.fit(c, NAME[i], 11 / Ui.scale, Ui.muted, 7));     // tidak ikut diperbesar: lebar menu tetap
                l.addView(ic[i], new LayoutParams(Ui.dp(24), Ui.dp(24)));
                Ui.add(l, tx[i], Ui.W, Ui.W, 0, 0, 3, 0, 0);
                l.setContentDescription(NAME[i]);
                Ui.press(l, () -> tap.on(k));
            }
            addView(l, new LayoutParams(0, Ui.M, 1));
        }
    }
    void select(int i) {
        if (i == sel) return;
        for (int k = 0; k < 5; k++) if (ic[k] != null) {
            int c = k == i ? Ui.green : Ui.muted;
            ((Icon) ic[k].getDrawable()).color(c);
            tx[k].setTextColor(c);
        }
        if (sel < 0) { pos = i; invalidate(); }
        else { final float from = pos; final int to = i; Charts.run(this, f -> pos = from + (to - from) * f, 320); }
        sel = i;
    }
    @Override protected void onDraw(Canvas c) {
        float w = (getWidth() - getPaddingLeft() - getPaddingRight()) / 5f, cx = getPaddingLeft() + w * pos + w / 2, hw = Math.min(w / 2, Ui.dp(33));
        float fade = Math.min(1, Math.abs(pos - 2) * 1.4f);         // memudar saat melewati tombol tengah
        p.setColor(Ui.alpha(Ui.greenBg, fade));
        r.set(cx - hw, getPaddingTop(), cx + hw, getHeight() - getPaddingBottom());
        c.drawRoundRect(r, Ui.dp(24), Ui.dp(24), p);
    }
}
