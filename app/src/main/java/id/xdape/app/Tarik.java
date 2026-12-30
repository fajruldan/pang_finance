package id.xdape.app;

import android.animation.ValueAnimator;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** Halaman gulir yang bisa ditarik ke bawah dari paling atas untuk memperbarui data. */
final class Tarik extends ScrollView {
    private static final int GAP = 60;                  // dp, tinggi ruang saat sedang memperbarui, sekaligus batas lepas
    private final Runnable refresh;
    private final LinearLayout tip;
    private final ImageView icon;
    private final TextView text;
    private float x0, y0, offset;
    private boolean pull, busy, ready;
    private ValueAnimator slide, spin;

    Tarik(MainActivity a, Runnable refresh) {
        super(a);
        this.refresh = refresh;
        setOverScrollMode(OVER_SCROLL_NEVER);           // efek melar bawaan bertabrakan dengan tarikan
        tip = Ui.row(a);
        tip.setGravity(Gravity.CENTER);
        icon = Ui.icon(a, "refresh-cw", Ui.link, 20);
        Ui.add(tip, icon, 22, 22, 0, 0, 0, 10, 0);
        text = Ui.text(a, "", 14, Ui.text, 7);
        tip.addView(text);
        tip.setAlpha(0);
    }
    private int over;                                   // tinggi bilah status di atas petunjuk (px)
    void inset(int top) { over = top; tip.setPadding(0, top, 0, 0); tip.getLayoutParams().height = Ui.dp(GAP) + top; tip.requestLayout(); }
    private int gap() { return Ui.dp(GAP) + over / 2; }
    /** Petunjuk ada di belakang isi, terlihat saat isinya turun. */
    View wrap() {
        FrameLayout f = new FrameLayout(getContext());
        f.setBackgroundColor(Ui.tema.hero);
        f.addView(tip, Ui.fl(Ui.M, GAP, Gravity.TOP));
        f.addView(this, Ui.fl(Ui.M, Ui.M, 0));
        return f;
    }

    // ── sentuhan ──
    /** true = tarikan baru saja dimulai. Selama isi belum di paling atas, titik awalnya ikut bergeser. */
    private boolean begin(MotionEvent e) {
        int act = e.getActionMasked();
        if (act == MotionEvent.ACTION_DOWN || getScrollY() > 0) { x0 = e.getX(); y0 = e.getY(); pull = false; return false; }
        if (act != MotionEvent.ACTION_MOVE || busy || pull) return false;
        float dy = e.getY() - y0;
        if (dy < Ui.dp(10) || dy < Math.abs(e.getX() - x0) * 1.3f) return false;
        pull = true;
        ready = false;
        y0 = e.getY();
        if (slide != null) slide.cancel();
        return true;
    }
    @Override public boolean onInterceptTouchEvent(MotionEvent e) { return begin(e) || super.onInterceptTouchEvent(e); }
    @SuppressWarnings("ClickableViewAccessibility")
    @Override public boolean onTouchEvent(MotionEvent e) {
        if (begin(e)) {                                 // guliran biasa dihentikan dulu
            MotionEvent c = MotionEvent.obtain(e);
            c.setAction(MotionEvent.ACTION_CANCEL);
            super.onTouchEvent(c);
            c.recycle();
        }
        if (!pull) return super.onTouchEvent(e);
        int act = e.getActionMasked();
        if (act == MotionEvent.ACTION_MOVE) {
            float d = Math.max(0, e.getY() - y0), far = Ui.dp(150) + over;
            move(far * d / (d + far));                  // makin jauh makin berat
            boolean now = offset >= gap();
            if (now && !ready) performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
            ready = now;
            text.setText(ready ? L.t("Lepas untuk memperbarui") : L.t("Tarik untuk memperbarui"));
            icon.setRotation(offset * 3);
        } else if (act == MotionEvent.ACTION_UP || act == MotionEvent.ACTION_CANCEL) {
            pull = false;
            if (ready && act == MotionEvent.ACTION_UP) start(); else glide(0);
        }
        return true;
    }

    // ── gerak ──
    private void move(float y) {
        offset = y;
        View body = getChildAt(0);
        if (body != null) body.setTranslationY(y);
        tip.setAlpha(Math.min(1, y / gap()));
        tip.setTranslationY((y - gap()) / 2);
    }
    private void glide(float to) {
        if (slide != null) slide.cancel();
        slide = ValueAnimator.ofFloat(offset, to);
        slide.setDuration(220);
        slide.addUpdateListener(v -> move((Float) v.getAnimatedValue()));
        slide.start();
    }
    private void start() {
        busy = true;
        text.setText(L.t("Memperbarui..."));
        glide(gap());
        spin = ValueAnimator.ofFloat(0, 360);
        spin.setDuration(800);
        spin.setInterpolator(x -> x);
        spin.setRepeatCount(ValueAnimator.INFINITE);
        spin.addUpdateListener(v -> icon.setRotation((Float) v.getAnimatedValue()));
        spin.start();
        refresh.run();
    }
    /** Sinkron selesai. Kalau berhasil, tulisannya sempat terbaca sebelum tertutup. */
    void done(boolean ok) {
        if (!busy) return;
        if (spin != null) spin.cancel();
        icon.setRotation(0);
        text.setText(ok ? L.t("Data sudah terbaru") : L.t("Belum berhasil"));
        postDelayed(() -> { busy = false; if (!pull) glide(0); }, ok ? 700 : 300);
    }
    @Override protected void onDetachedFromWindow() {
        super.onDetachedFromWindow();
        if (spin != null) spin.cancel();
        if (slide != null) slide.cancel();
        if (busy || offset > 0) { busy = false; pull = false; move(0); }      // pindah tab di tengah jalan
    }
}
