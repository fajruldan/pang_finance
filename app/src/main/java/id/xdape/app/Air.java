package id.xdape.app;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;
import android.os.SystemClock;
import android.view.View;

/** Air bergelombang: tinggi permukaannya menunjukkan sisa uang. Warnanya bisa berupa campuran dua warna. */
final class Air extends View {
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path clip = new Path(), wave = new Path();
    private final RectF r = new RectF();
    int back, front, front2, rear, rear2;               // rear = 0: satu lapis saja
    float level;                                          // jarak permukaan dari atas (px)
    float amp = Ui.dp(7), gap = Ui.dp(14), len = Ui.dp(206);
    float top, bottom;                                    // lengkung sudut atas dan bawah (px)
    private boolean move;

    Air(Context c) {
        super(c);
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
        move = android.provider.Settings.Global.getFloat(c.getContentResolver(), "animator_duration_scale", 1f) > 0;       // animasi dimatikan di Setelan HP: airnya diam
    }

    @Override protected void onDraw(Canvas c) {
        float w = getWidth(), h = getHeight();
        if (w <= 0) return;
        c.save();
        clip.reset();
        r.set(0, 0, w, h);
        clip.addRoundRect(r, new float[]{top, top, top, top, bottom, bottom, bottom, bottom}, Path.Direction.CW);
        p.setShader(null);
        p.setColor(back);
        c.drawPath(clip, p);
        c.clipPath(clip);
        boolean run = move;
        long t = run ? SystemClock.uptimeMillis() : 0;
        if (rear != 0) layer(c, w, h, level, 1 - t % 14000 / 14000f, -1, rear, rear2);
        layer(c, w, h, rear != 0 ? level + gap : level, t % 9000 / 9000f, 1, front, front2);
        c.restore();
        if (run && isShown()) postInvalidateDelayed(33);           // cukup 30 gambar per detik, hemat baterai
    }
    private void layer(Canvas c, float w, float h, float y, float shift, int dir, int a, int b) {
        if (y >= h + amp) return;
        wave.reset();
        float x = -shift * len, half = len / 2;
        wave.moveTo(x, y);
        for (int d = dir; x < w + len; x += half, d = -d) wave.quadTo(x + half / 2, y + amp * d, x + half, y);
        wave.lineTo(x, h);
        wave.lineTo(-len, h);
        wave.close();
        p.setColor(a);
        p.setShader(a == b ? null : new LinearGradient(0, 0, w, 0, a, b, Shader.TileMode.CLAMP));
        c.drawPath(wave, p);
        p.setShader(null);
    }
}
