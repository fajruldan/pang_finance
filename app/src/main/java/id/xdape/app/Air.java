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
import android.widget.TextView;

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
        if (!yes) { goal = tilt = speed = aim = before = rate = 0; fall = -1; for (Air a : LIVE) a.invalidate(); }
        next(0);
        return true;
    }
    private static float goal, tilt, speed;                 // kemiringan permukaan: tujuan, sekarang, dan lajunya
    private static float aim, before, rate;                 // arah gravitasi terakhir, dan seberapa cepat HP diputar
    // ── tumpah: air yang terbawa ke atas jatuh sebagai air terjun dan rintik ──
    private static final float END = 2, DROP = .42f;        // lamanya, dan waktu jatuh dari atas ke bawah (detik)
    private static float fall = -1, from;                   // sudah berapa lama (-1 = tidak), dan kemiringan air sebelum tumpah
    private static float smooth(float v) { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); }
    private static float gone() { return smooth(fall); }                       // bagian yang sudah lepas dari atas
    private static float back() { return smooth((fall - .36f) / 1.05f); }      // bagian yang sudah sampai di bawah
    private static float rnd(int i, int k) { double v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return (float) (v - Math.floor(v)); }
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
    /** Permukaan air selalu tegak lurus gravitasi, sampai HP terbalik sekalipun. HP yang hampir datar tidak punya arah, jadi airnya rata. */
    static void gravity(float x, float y) {
        aim = x * x + y * y < 12 ? 0 : follow((float) Math.atan2(x, y));
        goal += turn(aim - goal) * .5f;
    }
    /** Miring sedikit ditahan supaya tenang selama HP dipegang biasa, dari sekitar 50 derajat mengikuti sepenuhnya. */
    private static float follow(float v) {
        float s = Math.max(0, Math.min(1, (Math.abs(v) - .17f) / .7f));
        return v * (.3f + .7f * s * s * (3 - 2 * s));
    }
    /** Selisih sudut lewat jalan terdekat, supaya air tidak berputar balik saat melewati 180 derajat. */
    private static float turn(float v) { return (float) (v - 2 * Math.PI * Math.round(v / (2 * Math.PI))); }
    /** Pegas teredam: air berayun sedikit sebelum tenang. false = sudah diam. */
    private static boolean swing(float dt) {
        rate += (Math.abs(goal - before) / Math.max(.001f, dt) - rate) * Math.min(1, dt * 12);
        before = goal;
        if (fall >= 0 && (fall += dt) > END) fall = -1;
        float gap = turn(goal - tilt), far = Math.abs(gap);
        if (far > 1.83f && (fall < 0 || fall > 1)) {           // HP dibalik: airnya terbawa ke atas, lalu tumpah
            from = tilt; fall = 0; speed = 0;
            tilt = goal = before = aim;
            return true;
        }
        // selama HP diputar cepat, air tertinggal dulu di tempatnya
        speed += (gap * (far > .5f && (rate > 2.5f || fall >= 0) ? 6 : 60) - speed * 9) * dt;
        tilt += speed * dt;
        float full = tilt - turn(tilt);
        if (full != 0) tilt -= full;
        full = goal - turn(goal);
        if (full != 0) { goal -= full; before -= full; }
        return fall >= 0 || far > .5f || Math.abs(goal - tilt) > .002f || Math.abs(speed) > .004f;
    }

    @Override protected void onAttachedToWindow() { super.onAttachedToWindow(); LIVE.add(this); next(0); }
    @Override protected void onDetachedFromWindow() { LIVE.remove(this); super.onDetachedFromWindow(); }

    // ── gambar ──
    private float wide;                                  // garis tengah kotaknya: cukup lebar untuk segala arah
    private void make(float w, float h) {
        madeW = w; madeH = h;
        wide = (float) Math.hypot(w, h);
        clip.reset();
        clip.addRoundRect(new RectF(0, 0, w, h), new float[]{top, top, top, top, bottom, bottom, bottom, bottom}, Path.Direction.CW);
        for (int i = 0; i < 2; i++) {
            Path q = wave[i] = new Path();
            float x = -len, half = len / 2;
            q.moveTo(x, 0);
            for (int d = i == 0 ? 1 : -1; x < wide + len; x += half, d = -d) q.quadTo(x + half / 2, amp * d, x + half, 0);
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
        if (!inks.isEmpty() && keyNow() != lastKey) post(inkRun);    // tulisan baru (misal setelah ganti tema) ikut menyesuaikan walau air diam
        p.setShader(null);
        p.setColor(back);
        c.drawPath(clip, p);
        c.save();
        c.clipPath(clip);
        long t = moves() ? SystemClock.uptimeMillis() : 0;
        if (fall >= 0) {
            c.save();
            water(c, w, h, t, from, 1 - gone());
            c.restore();
            c.rotate((float) Math.toDegrees(tilt), w / 2, h / 2);
            spill(c, w, h);
            c.rotate(-(float) Math.toDegrees(tilt), w / 2, h / 2);
            water(c, w, h, t, tilt, back());
        } else water(c, w, h, t, tilt, 1);
        c.restore();
    }
    /** Kedua lapis air pada satu kemiringan; `part` = seberapa banyak airnya, 1 = penuh. */
    private void water(Canvas c, float w, float h, long t, float lean, float part) {
        if (part <= 0) return;
        c.rotate((float) Math.toDegrees(lean), w / 2, h / 2);
        float hide = part < .12f ? amp * 2 * (1 - part / .12f) : 0, shake = fall < 0 ? 0 : (float) Math.sin(fall * 17) * amp * .7f * Math.min(1, fall * 3) * (1 - smooth(fall / END));
        // permukaannya ikut naik turun sedikit, dan dua lapisnya bergerak berlawanan arah
        if (rear != 0) layer(c, w, h, surface(w, h, h - (h - level) * part, lean) + bob(t, 5200, .3f) - shake + hide, 1 - t % 9000 / 9000f, 1, rear, lean);
        layer(c, w, h, line(w, h, lean, part) + bob(t, 4100, .42f) + shake + hide, t % 6000 / 6000f, 0, front, lean);
    }
    /** Air terjun, rintik, dan cipratannya. Letaknya dihitung dari waktu saja, tidak ada yang disimpan. */
    private void spill(Canvas c, float w, float h) {
        float sin = (float) Math.abs(Math.sin(tilt)), cos = (float) Math.abs(Math.cos(tilt)), tall = w * sin + h * cos, across = w * cos + h * sin;
        float top = (h - tall) / 2, left = (w - across) / 2, pull = 2 * tall / (DROP * DROP), stop = line(w, h, tilt, back()) + amp, d = Ui.dp(1);
        float bend = tilt - from, lean = (float) Math.cos(bend), roof = line(w, h, from, 1 - gone()) - h / 2;
        int n = across > Ui.dp(260) ? 48 : 20;
        for (int turn = 0; turn < 2; turn++) {                    // warna muda dulu, supaya yang tua tampak di depan
            if (turn == 0 && rear == 0) continue;
            p.setColor(turn == 0 ? rear : front);
            if (mix[1 - turn] != null) { fixed(0, 0, tilt); mix[1 - turn].setLocalMatrix(still); p.setShader(mix[1 - turn]); } else p.setShader(null);
            for (int i = 0; i < n; i++) {
                if (rear != 0 && (i % 3 == 0) != (turn == 0)) continue;
                boolean big = i % 4 == 1;                        // aliran air terjun; sisanya rintik
                float x = left + across * ((i * 19 % n) + rnd(i, 1)) / n, at = big ? rnd(i, 2) * .25f : rnd(i, 2) * .95f, last = big ? .4f + rnd(i, 3) * .3f : .02f + rnd(i, 3) * .05f;
                float a = fall - at, z = a - last;
                if (a <= 0) continue;
                float head = top + pull * a * a / 2, tail = z <= 0 ? top - 20 * d : top + pull * z * z / 2, wide = big ? (6 + rnd(i, 4) * 16) * d * (1 - .55f * Math.min(1, a / (last + DROP))) : (2.6f + rnd(i, 4) * 3.4f) * d;
                // selama masih tersambung, pangkal alirannya melebar di permukaan air yang menggantung
                if (z <= 0) tail = Math.abs(lean) < .5f ? top : Math.max(top, h / 2 + (roof - (x - w / 2) * (float) Math.sin(bend)) / lean - amp * 3);
                if (tail < stop && head > tail) {
                    if (big) stream(x, tail, Math.min(head, stop + wide), wide / 2, z <= 0, i, d); else drop(x, tail, Math.min(head, stop + wide), wide / 2);
                    c.drawPath(pour, p);
                }
                for (int k = 0; k < (big ? 3 : 1); k++) {
                    float s = a - DROP - k * .16f;
                    if (s <= 0 || s > .5f) continue;
                    float up = (90 + rnd(i, 5 + k) * 110) * d * s - 330 * d * s * s, side = (18 + rnd(i, 8 + k) * 50) * d * s, r = (1.2f + rnd(i, 11 + k) * 1.8f) * d;
                    c.drawCircle(x - side, stop - amp - up, r, p);
                    c.drawCircle(x + side * .8f, stop - amp - up * .75f, r * .8f, p);
                }
            }
        }
        p.setShader(null);
    }
    private final Path pour = new Path();
    /** Satu aliran: tepinya beriak, ujung bawahnya bulat, ekornya meruncing setelah lepas. */
    private void stream(float x, float y0, float y1, float r, boolean held, int i, float d) {
        int n = 9;
        pour.rewind();
        float px = 0, py = 0;
        for (int side = 0; side < 2; side++) for (int k = 0; k <= n; k++) {
            float y = y0 + (y1 - r - y0) * (side == 0 ? k : n - k) / n, far = Math.max(0, y - y0) / d;
            float half = r * (held ? 1 + 1.6f * (float) Math.exp(-Math.max(0, far - amp * 2.2f / d) / 11) : Math.min(1, .08f + far / 90)) + (float) Math.sin(y / d * .07f - fall * 16 + i + side * 2) * r * .22f;
            float q = side == 0 ? x + half : x - half;
            if (side == 0 && k == 0) pour.moveTo(q, y); else pour.quadTo(px, py, (px + q) / 2, (py + y) / 2);
            px = q; py = y;
            if (side == 0 && k == n) { pour.lineTo(q, y); pour.cubicTo(q, y + r * 1.3f, x - r, y + r * 1.3f, x - r, y); px = x - r; }
        }
        pour.close();
    }
    private void drop(float x, float y0, float y1, float r) {
        float m = Math.max(y0, y1 - r);
        pour.rewind();
        pour.moveTo(x, Math.min(y0, m - r * 2));
        pour.quadTo(x + r * .4f, m - r * 1.6f, x + r, m);
        pour.cubicTo(x + r, m + r * 1.3f, x - r, m + r * 1.3f, x - r, m);
        pour.quadTo(x - r * .4f, m - r * 1.6f, x, Math.min(y0, m - r * 2));
        pour.close();
    }
    private float line(float w, float h, float lean, float part) { return surface(w, h, h - (h - (rear != 0 ? level + gap : level)) * part, lean); }
    /**
     * Letak permukaan di kanvas yang sudah diputar, dengan banyaknya air tetap sama ke mana pun HP dimiringkan.
     * Lebar kotak menurut arah gravitasi berbentuk trapesium; yang dicari adalah titik yang bagian atasnya seluas ruang kosong.
     */
    static float surface(float w, float h, float level, float tilt) {
        if (tilt == 0 || h <= 0) return level;
        float a = Math.abs(w * (float) Math.sin(tilt)), b = Math.abs(h * (float) Math.cos(tilt)), lo = Math.max(.01f, Math.min(a, b)), hi = Math.max(a, b);
        float empty = Math.max(0, Math.min(h, level)), e = empty / h, edge = lo / hi / 2, u;
        if (e < edge) u = (float) Math.sqrt(2 * e * lo * hi);
        else if (e <= 1 - edge) u = e * hi + lo / 2;
        else u = a + b - (float) Math.sqrt(2 * (1 - e) * lo * hi);
        return h / 2 - (a + b) / 2 + u + level - empty;
    }
    private float bob(long t, int ms, float part) { return t == 0 ? 0 : (float) Math.sin(t % ms * 2 * Math.PI / ms) * amp * part; }
    private void layer(Canvas c, float w, float h, float y, float shift, int i, int color, float lean) {
        float side = (w - wide) / 2, x = side - shift * len, end = (h + wide) / 2 + amp;
        if (y >= end) return;
        p.setColor(color);
        if (mix[i] != null) { fixed(-x, -y, lean); mix[i].setLocalMatrix(still); p.setShader(mix[i]); }       // campuran warnanya diam terhadap layar, hanya airnya yang bergerak
        c.save();
        c.translate(x, y);
        c.drawPath(wave[i], p);
        c.restore();
        if (mix[i] != null) { fixed(0, 0, lean); mix[i].setLocalMatrix(still); }
        c.drawRect(side, y + amp, side + wide, end, p);
        p.setShader(null);
    }
    private void fixed(float x, float y, float lean) { still.setRotate(-(float) Math.toDegrees(lean), getWidth() / 2f, getHeight() / 2f); still.postTranslate(x, y); }

    // ── tulisan di atas air: bagian yang terendam berganti warna supaya tetap terbaca saat airnya berpindah ──
    /** Warna satu huruf; diganti sesuai letak hurufnya terhadap permukaan air. */
    private static final class Tone extends android.text.style.CharacterStyle {
        int c;
        @Override public void updateDrawState(android.text.TextPaint p) { p.setColor(c); }
    }
    private static final class Ink { TextView t; Tone[] tone; String made; float[] edge; float size; int base, dry, wet; }
    private final ArrayList<Ink> inks = new ArrayList<>();
    private boolean inked;
    private float inkLean, inkLine;
    void ink(TextView t, int dry, int wet) {
        Ink k = new Ink();
        k.t = t; k.base = t.getCurrentTextColor(); k.dry = dry; k.wet = wet;
        inks.add(k);
    }
    private android.widget.ImageView mark;
    private android.graphics.drawable.Drawable markDry, markWet;
    /** Gambar kecil di atas air, misalnya panah: warnanya mengikuti letak titik tengahnya. */
    void ink(android.widget.ImageView v, android.graphics.drawable.Drawable dry, android.graphics.drawable.Drawable wet) { mark = v; markDry = dry; markWet = wet; v.setImageDrawable(wet); }
    private boolean under(View v) {
        float x = v.getWidth() / 2f - madeW / 2, y = v.getHeight() / 2f - madeH / 2;
        for (View q = v; q != null && q != getParent(); q = q.getParent() instanceof View ? (View) q.getParent() : null) { x += q.getLeft(); y += q.getTop(); }
        return y * Math.cos(inkLean) - x * Math.sin(inkLean) + madeH / 2 > inkLine;
    }
    private float lastKey = Float.NaN;
    private final Runnable inkRun = new Runnable() { @Override public void run() { ink(); } };
    private float keyNow() { return tilt * 1000 + fall * 77 + level + madeW * .01f + madeH * .02f; }
    private void ink() {
        lastKey = keyNow();
        boolean old = fall >= 0 && fall < .6f;             // selama tumpah: ikut genangan yang lebih banyak airnya
        inkLean = old ? from : tilt;
        inkLine = line(madeW, madeH, inkLean, fall < 0 ? 1 : old ? 1 - gone() : back());
        boolean yes = (Math.abs(tilt) > .01f || fall >= 0) && madeW > 0;
        if (!yes && !inked) return;
        inked = yes;
        if (mark != null) mark.setImageDrawable(!yes || under(mark) ? markWet : markDry);
        for (Ink k : inks) {
            if (!yes) { if (k.tone != null) paint(k, k.base, -1, -1); continue; }
            float x = k.t.getTotalPaddingLeft(), y = k.t.getTotalPaddingTop();
            View v = k.t;
            while (v != null && v != getParent()) { x += v.getLeft(); y += v.getTop(); v = v.getParent() instanceof View ? (View) v.getParent() : null; }
            paint(k, 0, x - getLeft(), y - getTop());
        }
    }
    /** Mewarnai tulisan huruf demi huruf: yang berada di bawah permukaan air putih, sisanya warna biasa. Tanpa shader, jadi sama di semua HP. */
    private void paint(Ink k, int all, float ox, float oy) {
        TextView t = k.t;
        String s = t.getText().toString();
        int n = s.length();
        if (n == 0) return;
        if (k.tone == null || !s.equals(k.made) || !(t.getText() instanceof android.text.Spanned)) {
            android.text.SpannableString sp = new android.text.SpannableString(s);
            k.tone = new Tone[n];
            for (int i = 0; i < n; i++) { k.tone[i] = new Tone(); k.tone[i].c = k.base; sp.setSpan(k.tone[i], i, i + 1, android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE); }
            k.made = s; k.edge = null;
            t.setText(sp);
        }
        if (k.edge == null || k.size != t.getTextSize()) {
            k.size = t.getTextSize();
            k.edge = new float[n + 1];
            for (int i = 1; i <= n; i++) k.edge[i] = t.getPaint().measureText(s.substring(0, i));
        }
        boolean changed = false;
        float room = t.getWidth() - t.getTotalPaddingLeft() - t.getPaddingRight(), left = (t.getGravity() & 7) == 1 ? (room - k.edge[n]) / 2 : 0;
        float top = k.size * .08f, high = k.size * .98f, cos = (float) Math.cos(inkLean), sin = (float) Math.sin(inkLean);
        for (int i = 0; i < n; i++) {
            int c = all;
            if (ox >= 0 || oy >= 0 || all == 0) {
                int wet = 0;
                for (int a = 0; a < 3; a++) for (int b = 0; b < 5; b++) {
                    float px = ox + left + k.edge[i] + (k.edge[i + 1] - k.edge[i]) * (a + .5f) / 3 - madeW / 2, py = oy + top + high * (b + .5f) / 5 - madeH / 2;
                    if (py * cos - px * sin + madeH / 2 > inkLine) wet++;
                }
                c = wet * 2 > 15 ? k.wet : k.dry;
            }
            if (k.tone[i].c != c) { k.tone[i].c = c; changed = true; }
        }
        if (changed) t.invalidate();
    }
    @Override public void invalidate() { super.invalidate(); if (inks != null) ink(); }
}
