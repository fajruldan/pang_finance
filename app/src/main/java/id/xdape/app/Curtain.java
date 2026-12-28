package id.xdape.app;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PathMeasure;
import android.view.View;

/** Animasi layar penuh: centang hijau saat masuk. Animasi logout ada di Bye. */
final class Curtain extends View {
    private final String title, small;
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path tick = new Path(), part = new Path();
    private final PathMeasure pm = new PathMeasure();
    float t;

    Curtain(Context c, String title, String small) { super(c); this.title = title; this.small = small; setClickable(true); setElevation(Ui.dp(60)); }

    void play(final Runnable covered, final Runnable done) {
        Charts.run(this, f -> t = f, 1100);
        postDelayed(covered, 520);
        postDelayed(() -> animate().alpha(0).setDuration(280).withEndAction(done).start(), 1450);
    }
    private static float seg(float t, float a, float b) { return Math.min(1, Math.max(0, (t - a) / (b - a))); }

    @Override protected void onDraw(Canvas c) {
        float w = getWidth(), h = getHeight(), cx = w / 2, cy = h * .44f, R = Ui.dp(46);
        int back = Ui.NOTE, ink = Ui.INK;
        p.setStyle(Paint.Style.FILL);
        p.setColor(back);
        c.drawCircle(cx, h * .72f, (float) Math.hypot(w, h) * seg(t, 0, .55f), p);
        float k = seg(t, .45f, .75f);
        if (k <= 0) return;
        p.setColor(Ui.NOTE_IN);
        c.drawCircle(cx, cy, R * (.6f + .4f * k), p);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setStrokeJoin(Paint.Join.ROUND);
        p.setColor(ink);
        tick.reset();
        tick.moveTo(cx - R * .42f, cy + R * .02f); tick.lineTo(cx - R * .1f, cy + R * .34f); tick.lineTo(cx + R * .45f, cy - R * .3f);
        pm.setPath(tick, false);
        part.reset();
        pm.getSegment(0, pm.getLength() * seg(t, .55f, .95f), part, true);
        part.rLineTo(0, 0);
        p.setStrokeWidth(Ui.dp(6));
        c.drawPath(part, p);
        p.setStyle(Paint.Style.FILL);
        p.setTextAlign(Paint.Align.CENTER);
        p.setColor(Ui.alpha(ink, k));
        p.setTypeface(Ui.font(8));
        p.setTextSize(Ui.dp(23));
        c.drawText(title, cx, cy + R + Ui.dp(48), p);
        p.setTypeface(Ui.font(5));
        p.setTextSize(Ui.dp(14.5f));
        c.drawText(small, cx, cy + R + Ui.dp(73), p);
    }
}
