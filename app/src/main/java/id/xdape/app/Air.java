package id.xdape.app;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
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
    float lean = Ui.dp(34), deep = Ui.dp(34);             // paling jauh permukaan depan dan belakang naik di tepi saat HP dimiringkan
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
        if (!awake || covered || LIVE.isEmpty() || !moves() && !tilts()) { sense(false); if (queued) c.removeFrameCallback(BEAT); queued = false; return; }
        if (queued) return;
        queued = true;
        if (wait > 0) c.postFrameCallbackDelayed(BEAT, wait); else c.postFrameCallback(BEAT);
    }
    private static void beat(long ns) {
        queued = false;
        long now = ns / 1000000;
        boolean any = true, still = false;
        if (now - last >= 15 || now < last) {                  // paling banyak 60 gambar per detik, juga di layar 120 Hz
            boolean swing = tilts() && swing(Math.min(.05f, (now - last) / 1000f));
            still = !moves() && !swing;                         // gelombang dimatikan dan HP tidak bergerak: tidak perlu digambar ulang
            last = now;
            any = false;
            for (int i = LIVE.size() - 1; i >= 0; i--) {
                Air a = LIVE.get(i);
                if (a.isShown() && a.getLocalVisibleRect(SEEN)) { if (!still) a.invalidate(); any = true; }
            }
            sense(any && tilts());
        }
        next(!any ? 250 : still ? 80 : 0);                                   // sedang tergulir keluar layar: cukup diperiksa sesekali
    }
    // ── air ikut miring: sensor hanya hidup selama pilihannya menyala dan airnya terlihat ──
    private static int slant = -1;
    static boolean tilts() { if (slant < 0) slant = App.prefs().getInt("miring", 0); return slant == 1; }
    /** false = HP ini tidak punya sensornya. */
    static boolean tilts(boolean yes) {
        if (yes && sensor() == null) return false;
        slant = yes ? 1 : 0;
        App.prefs().edit().putInt("miring", slant).apply();
        if (!yes) { goal = tilt = speed = 0; for (Air a : LIVE) a.invalidate(); }
        next(0);
        return true;
    }
    private static float goal, tilt, speed;                 // kemiringan permukaan: tujuan, sekarang, dan lajunya
    private static SensorManager sm;
    private static boolean sensing;
    private static Sensor sensor() {
        if (sm == null) sm = (SensorManager) App.ctx().getSystemService(Context.SENSOR_SERVICE);
        return sm == null ? null : sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
    }
    private static final SensorEventListener EAR = new SensorEventListener() {
        @Override public void onSensorChanged(SensorEvent e) { gravity(e.values[0], e.values[1]); }
        @Override public void onAccuracyChanged(Sensor s, int n) { }
    };
    private static void sense(boolean yes) {
        if (yes == sensing) return;
        Sensor s = yes ? sensor() : null;
        if (yes && s == null) return;
        sensing = yes;
        if (yes) sm.registerListener(EAR, s, SensorManager.SENSOR_DELAY_UI); else sm.unregisterListener(EAR);      // sekitar 16 kali per detik, sisanya dihaluskan sendiri
    }
    /** Permukaan air selalu tegak lurus gravitasi. HP yang tergeletak datar tidak punya arah, jadi airnya rata. */
    static void gravity(float x, float y) {
        float to = x * x + y * y < 4 ? 0 : Math.max(-1.2f, Math.min(1.2f, (float) Math.atan2(x, Math.max(.1f, Math.abs(y)))));
        goal += (to - goal) * .5f;
    }
    /** Pegas teredam: air berayun sedikit sebelum tenang. false = sudah diam. */
    private static boolean swing(float dt) {
        speed += ((goal - tilt) * 60 - speed * 7) * dt;
        tilt += speed * dt;
        return Math.abs(goal - tilt) > .002f || Math.abs(speed) > .004f;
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
        if (rear != 0) layer(c, w, h, level + bob(t, 5200, .3f), 1 - t % 9000 / 9000f, 1, rear, slope(w, deep));
        layer(c, w, h, (rear != 0 ? level + gap : level) + bob(t, 4100, .42f), t % 6000 / 6000f, 0, front, slope(w, lean));
        c.restore();
    }
    /** Kemiringan garis permukaan, dibatasi supaya tepinya tidak naik lebih dari `max`. */
    private static float slope(float w, float max) {
        if (tilt == 0) return 0;
        float m = max * 2 / w;
        return m * (float) Math.tanh(Math.tan(tilt) / m);        // makin miring makin tertahan, tidak berhenti mendadak
    }
    private float bob(long t, int ms, float part) { return t == 0 ? 0 : (float) Math.sin(t % ms * 2 * Math.PI / ms) * amp * part; }
    private void layer(Canvas c, float w, float h, float y, float shift, int i, int color, float k) {
        float rise = Math.abs(k) * w / 2;
        if (y - rise >= h + amp) return;
        float x = -shift * len;
        p.setColor(color);
        if (mix[i] != null) { still.setTranslate(-x, 0); mix[i].setLocalMatrix(still); p.setShader(mix[i]); }       // campuran warnanya diam, hanya bentuknya yang bergeser
        if (k != 0) { c.save(); c.translate(w / 2, 0); c.skew(0, k); c.translate(-w / 2, 0); }
        c.save();
        c.translate(x, y);
        c.drawPath(wave[i], p);
        c.restore();
        if (mix[i] != null) { still.reset(); mix[i].setLocalMatrix(still); }
        c.drawRect(0, y + amp, w, h + rise, p);
        if (k != 0) c.restore();
        p.setShader(null);
    }
}
