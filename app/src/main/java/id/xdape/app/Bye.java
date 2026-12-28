package id.xdape.app;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.view.HapticFeedbackConstants;
import android.view.View;

/**
 * Animasi logout: gelombang merah menutup layar, panah mengambil ancang-ancang lalu melesat keluar pintu,
 * pintu terbanting (layar bergetar, HP ikut bergetar), lalu merahnya terbuka dari tengah memperlihatkan layar login.
 */
final class Bye extends View {
    /** Semua waktu dalam milidetik sejak mulai. */
    static final int COVER = 430, DASH = 720, SLAM = 1010, OPEN = 1980, END = 2420;
    private static final int RED = 0xffd63a30, HOT = 0xffff6a5c, DEEP = 0xff8e1c15, WHITE = 0xffffffff;
    private final String small;
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path q = new Path();
    private final RectF r = new RectF();
    private boolean hit;
    float t;

    Bye(Context c, String small) { super(c); this.small = small; setClickable(true); setElevation(Ui.dp(60)); setContentDescription("Sampai jumpa"); }

    void play(Runnable covered, Runnable done) {
        ValueAnimator a = ValueAnimator.ofFloat(0, END);
        a.setDuration(END);
        a.setInterpolator(x -> x);
        a.addUpdateListener(x -> {
            t = (Float) x.getAnimatedValue();
            if (!hit && t >= SLAM) { hit = true; performHapticFeedback(HapticFeedbackConstants.LONG_PRESS); }
            invalidate();
        });
        a.start();
        postDelayed(covered, COVER + 20);
        postDelayed(done, END + 30);
    }

    // ── gerak ──
    private float seg(float a, float b) { return Math.min(1, Math.max(0, (t - a) / (b - a))); }
    private static float out(float x) { return 1 - (1 - x) * (1 - x) * (1 - x); }
    private static float in(float x) { return x * x * x; }
    /** Lewat sedikit dari tujuan lalu kembali. */
    private static float back(float x) { float y = x - 1; return 1 + 2.7f * y * y * y + 1.7f * y * y; }

    @Override protected void onDraw(Canvas c) {
        float w = getWidth(), h = getHeight(), far = (float) Math.hypot(w, h), cx = w / 2, cy = h * .42f;
        float open = seg(OPEN, END);
        p.setStyle(Paint.Style.FILL);
        if (open > 0) {                                            // lubang membesar dari tengah pintu
            float hole = far * in(open) * .95f + Ui.dp(8) * open;
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(far);
            p.setColor(RED);
            c.drawCircle(cx, cy, hole + far / 2, p);
            p.setStrokeWidth(Ui.dp(14) * (1 - open) + 1);
            p.setColor(HOT);
            c.drawCircle(cx, cy, hole, p);
        } else {                                                   // dua gelombang, yang terang di depan
            p.setColor(HOT);
            c.drawCircle(cx, h * .86f, far * out(seg(0, 340)), p);
            p.setColor(RED);
            c.drawCircle(cx, h * .86f, far * out(seg(80, COVER)), p);
        }
        float gone = seg(OPEN - 130, OPEN + 60);
        if (t < 250 || gone >= 1) return;

        // bantingan: getaran yang cepat mereda
        float after = Math.max(0, t - SLAM), jolt = t >= SLAM ? (float) Math.exp(-after / 95f) : 0;
        c.save();
        c.translate(Ui.dp(13) * jolt * (float) Math.cos(after / 13f), Ui.dp(6) * jolt * (float) Math.sin(after / 10f));
        float pop = 1.3f * back(seg(250, 520)) * (1 + .10f * jolt) * (1 - in(gone));
        c.save();
        c.translate(cx, cy);
        c.scale(Math.max(.001f, pop), Math.max(.001f, pop));
        burst(c, after);
        door(c);
        c.restore();
        c.save();
        c.translate(cx, cy);
        c.scale(1.3f, 1.3f);
        arrow(c, w / 2, 1);
        c.restore();
        words(c, cx, cy, gone);
        c.restore();
    }

    /** Gelombang kejut dan serpihan saat pintu terbanting. */
    private void burst(Canvas c, float after) {
        if (t < SLAM) return;
        for (int i = 0; i < 3; i++) {
            float k = Math.min(1, Math.max(0, (after - i * 90) / 620f));
            if (k <= 0 || k >= 1) continue;
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(Ui.dp(9) * (1 - k) + 1);
            p.setColor(Ui.alpha(i == 0 ? WHITE : HOT, (i == 0 ? .75f : .9f) * (1 - k)));
            c.drawCircle(0, 0, Ui.dp(60) + Ui.dp(210) * out(k), p);
        }
        float k = Math.min(1, after / 700f);
        if (k >= 1) return;
        p.setStyle(Paint.Style.FILL);
        for (int i = 0; i < 18; i++) {
            double g = Math.PI * 2 * i / 18 + (i % 3) * .11;
            float d = Ui.dp(58) + Ui.dp(70 + i * 37 % 90) * out(k), fall = Ui.dp(70) * k * k;
            p.setColor(Ui.alpha(i % 3 == 0 ? HOT : WHITE, 1 - k));
            c.drawCircle((float) Math.cos(g) * d, (float) Math.sin(g) * d + fall, Ui.dp(3 + i % 3) * (1 - k * .6f), p);
        }
    }

    private void door(Canvas c) {
        float x = Ui.dp(43), y = Ui.dp(64), e = Ui.dp(7);
        p.setStyle(Paint.Style.FILL);
        p.setColor(WHITE);
        r.set(-x - e, -y - e, x + e, y + e);
        c.drawRoundRect(r, Ui.dp(13), Ui.dp(13), p);
        p.setColor(DEEP);
        r.set(-x, -y, x, y);
        c.drawRoundRect(r, Ui.dp(6), Ui.dp(6), p);
        // daun pintu berengsel di kiri; 1 = terbuka lebar, 0 = tertutup
        float o = out(seg(400, 640)) * (1 - in(seg(SLAM - 130, SLAM))), edge = -x + 2 * x * (1 - .74f * o), skew = Ui.dp(15) * o;
        q.reset();
        q.moveTo(-x, -y); q.lineTo(edge, -y + skew * .2f - skew); q.lineTo(edge, y + skew); q.lineTo(-x, y); q.close();
        p.setColor(o > .02f ? 0xffffd9d5 : 0xffffefed);
        c.drawPath(q, p);
        p.setColor(RED);
        c.drawCircle(edge - Ui.dp(11) * (1 - .55f * o), Ui.dp(3), Ui.dp(5), p);
    }

    /** Mundur sedikit, lalu melesat keluar layar dengan garis kecepatan. */
    private void arrow(Canvas c, float half, float pop) {
        float show = out(seg(430, 560)), go = seg(DASH, SLAM - 60);
        if (show <= 0 || go >= 1) return;
        float pull = (float) Math.sin(Math.PI / 2 * seg(560, DASH)) * Ui.dp(16) * (1 - go);
        float x = Ui.dp(12) - pull + (half + Ui.dp(150)) * go * go, len = Ui.dp(26) + Ui.dp(46) * go, head = Ui.dp(15);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setStrokeJoin(Paint.Join.ROUND);
        p.setColor(Ui.alpha(WHITE, show));
        p.setStrokeWidth(Ui.dp(9) * Math.min(1, pop));
        c.drawLine(x - len, 0, x + head, 0, p);
        q.reset();
        q.moveTo(x, -head); q.lineTo(x + head, 0); q.lineTo(x, head);
        c.drawPath(q, p);
        if (go <= 0) return;
        p.setStrokeWidth(Ui.dp(4));
        for (int i = -1; i <= 1; i++) {
            float end = x - len - Ui.dp(14 + 10 * Math.abs(i));
            p.setColor(Ui.alpha(WHITE, .7f * go));
            c.drawLine(end - Ui.dp(30 + 100 * go), Ui.dp(19) * i, end, Ui.dp(19) * i, p);
        }
    }

    /** Judul dicap ke layar bersamaan dengan bantingan. */
    private void words(Canvas c, float cx, float cy, float gone) {
        float a = seg(SLAM - 20, SLAM + 110);
        if (a <= 0) return;
        float k = 1 + 1.1f * (1 - out(a));
        p.setStyle(Paint.Style.FILL);
        p.setTextAlign(Paint.Align.CENTER);
        c.save();
        c.translate(cx, cy + Ui.dp(158));
        c.scale(k, k);
        p.setColor(Ui.alpha(WHITE, a * (1 - gone)));
        p.setTypeface(Ui.font(8));
        p.setTextSize(Ui.dp(32));
        c.drawText("Sampai jumpa", 0, 0, p);
        c.restore();
        float b = out(seg(SLAM + 170, SLAM + 420));
        p.setColor(Ui.alpha(WHITE, .9f * b * (1 - gone)));
        p.setTypeface(Ui.font(5));
        p.setTextSize(Ui.dp(15));
        c.drawText(small, cx, cy + Ui.dp(189) + Ui.dp(14) * (1 - b), p);
    }
}
