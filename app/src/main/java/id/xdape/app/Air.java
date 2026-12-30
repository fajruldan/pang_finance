package id.xdape.app;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;
import android.os.SystemClock;
import android.view.Choreographer;
import android.view.View;

import java.util.ArrayList;

/**
 * Air bergelombang: tinggi permukaannya menunjukkan sisa uang. Warnanya bisa berupa campuran dua warna.
 * Bentuk gelombangnya dibuat sekali saja, lalu tiap gambar hanya digeser, jadi ringan walau terus bergerak.
 */
final class Air extends View {
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path clip = new Path();
    private final Path[] wave = new Path[2];
    private final Shader[] mix = new Shader[2];
    private final Matrix still = new Matrix();
    private float madeW, madeH;
    int back, front, front2, rear, rear2;               // rear = 0: satu lapis saja
    float level;                                          // jarak permukaan dari atas (px)
    float amp = Ui.dp(7), gap = Ui.dp(14), len = Ui.dp(206);
    float top, bottom;                                    // lengkung sudut atas dan bawah (px)

    Air(Context c) {
        super(c);
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
    }

    // ── penggerak: satu untuk semua air yang sedang tampil ──
    private static final ArrayList<Air> LIVE = new ArrayList<>();
    private static boolean awake, covered, queued;
    private static long last;
    private static final android.graphics.Rect SEEN = new android.graphics.Rect();
    private static final Choreographer.FrameCallback BEAT = Air::beat;

    private static int on = -1;                         // pilihan di Pengaturan
    static boolean moves() { if (on < 0) on = App.prefs().getInt("ombak", 1); return on == 1; }
    static void moves(boolean yes) { on = yes ? 1 : 0; App.prefs().edit().putInt("ombak", on).apply(); next(0); }
    /** Berhenti total saat aplikasi tidak di layar. */
    static void awake(boolean on) { awake = on; next(0); }
    /** Berhenti selama tertutup lembar atau form. */
    static void covered(boolean on) { covered = on; next(0); }

    private static void next(long wait) {
        Choreographer c = Choreographer.getInstance();
        if (!awake || covered || LIVE.isEmpty() || !moves()) { if (queued) c.removeFrameCallback(BEAT); queued = false; return; }
        if (queued) return;
        queued = true;
        if (wait > 0) c.postFrameCallbackDelayed(BEAT, wait); else c.postFrameCallback(BEAT);
    }
    private static void beat(long ns) {
        queued = false;
        long now = ns / 1000000;
        boolean any = true;
        if (now - last >= 15 || now < last) {                  // paling banyak 60 gambar per detik, juga di layar 120 Hz
            last = now;
            any = false;
            for (int i = LIVE.size() - 1; i >= 0; i--) {
                Air a = LIVE.get(i);
                if (a.isShown() && a.getLocalVisibleRect(SEEN)) { a.invalidate(); any = true; }
            }
        }
        next(any ? 0 : 250);                                   // sedang tergulir keluar layar: cukup diperiksa sesekali
    }
    @Override protected void onAttachedToWindow() { super.onAttachedToWindow(); LIVE.add(this); next(0); }
    @Override protected void onDetachedFromWindow() { LIVE.remove(this); super.onDetachedFromWindow(); }

    // ── gambar ──
    private void make(float w, float h) {
        madeW = w; madeH = h;
        clip.reset();
        clip.addRoundRect(new RectF(0, 0, w, h), new float[]{top, top, top, top, bottom, bottom, bottom, bottom}, Path.Direction.CW);
        for (int i = 0; i < 2; i++) {
            Path q = wave[i] = new Path();
            float x = -len, half = len / 2;
            q.moveTo(x, 0);
            for (int d = i == 0 ? 1 : -1; x < w + len; x += half, d = -d) q.quadTo(x + half / 2, amp * d, x + half, 0);
            q.lineTo(x, amp + 2);
            q.lineTo(-len, amp + 2);
            q.close();
        }
        mix[0] = front == front2 ? null : new LinearGradient(0, 0, w, 0, front, front2, Shader.TileMode.CLAMP);
        mix[1] = rear == rear2 ? null : new LinearGradient(0, 0, w, 0, rear, rear2, Shader.TileMode.CLAMP);
    }
    @Override protected void onDraw(Canvas c) {
        float w = getWidth(), h = getHeight();
        if (w <= 0) return;
        if (w != madeW || h != madeH) make(w, h);
        p.setShader(null);
        p.setColor(back);
        c.drawPath(clip, p);
        c.save();
        c.clipPath(clip);
        long t = moves() ? SystemClock.uptimeMillis() : 0;
        // permukaannya ikut naik turun sedikit, dan dua lapisnya bergerak berlawanan arah
        if (rear != 0) layer(c, w, h, level + bob(t, 5200, .3f), 1 - t % 9000 / 9000f, 1, rear);
        layer(c, w, h, (rear != 0 ? level + gap : level) + bob(t, 4100, .42f), t % 6000 / 6000f, 0, front);
        c.restore();
    }
    private float bob(long t, int ms, float part) { return t == 0 ? 0 : (float) Math.sin(t % ms * 2 * Math.PI / ms) * amp * part; }
    private void layer(Canvas c, float w, float h, float y, float shift, int i, int color) {
        if (y >= h + amp) return;
        float x = -shift * len;
        p.setColor(color);
        if (mix[i] != null) { still.setTranslate(-x, 0); mix[i].setLocalMatrix(still); p.setShader(mix[i]); }       // campuran warnanya diam, hanya bentuknya yang bergeser
        c.save();
        c.translate(x, y);
        c.drawPath(wave[i], p);
        c.restore();
        if (mix[i] != null) { still.reset(); mix[i].setLocalMatrix(still); }
        c.drawRect(0, y + amp, w, h, p);
        p.setShader(null);
    }
}
