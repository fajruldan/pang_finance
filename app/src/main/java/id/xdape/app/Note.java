package id.xdape.app;

import android.graphics.Canvas;
import android.graphics.ColorFilter;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PixelFormat;
import android.graphics.RectF;
import android.graphics.drawable.Drawable;

/** Latar kartu saldo: selembar uang seperti di logo, dengan bingkai yang sudutnya melengkung ke dalam. */
final class Note extends Drawable {
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF r = new RectF();
    private final Path frame = new Path();

    @Override protected void onBoundsChange(android.graphics.Rect b) {
        float in = Ui.dp(10), k = Ui.dp(20);
        float l = b.left + in, t = b.top + in, rr = b.right - in, bb = b.bottom - in;
        frame.reset();
        frame.moveTo(l + k, t);
        frame.lineTo(rr - k, t);
        r.set(rr - k, t - k, rr + k, t + k);   frame.arcTo(r, 180, -90);
        frame.lineTo(rr, bb - k);
        r.set(rr - k, bb - k, rr + k, bb + k); frame.arcTo(r, 270, -90);
        frame.lineTo(l + k, bb);
        r.set(l - k, bb - k, l + k, bb + k);   frame.arcTo(r, 0, -90);
        frame.lineTo(l, t + k);
        r.set(l - k, t - k, l + k, t + k);     frame.arcTo(r, 90, -90);
        frame.close();
    }
    @Override public void draw(Canvas c) {
        float rad = Ui.dp(24);
        p.setStyle(Paint.Style.FILL);
        p.setColor(Ui.NOTE);
        r.set(getBounds());
        c.drawRoundRect(r, rad, rad, p);
        p.setColor(Ui.NOTE_IN);
        c.drawPath(frame, p);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(Ui.dp(2));
        p.setStrokeJoin(Paint.Join.ROUND);
        p.setColor(Ui.INK);
        c.drawPath(frame, p);
    }
    @Override public void setAlpha(int a) { }
    @Override public void setColorFilter(ColorFilter f) { }
    @Override public int getOpacity() { return PixelFormat.TRANSLUCENT; }
}
