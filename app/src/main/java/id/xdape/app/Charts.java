package id.xdape.app;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.view.MotionEvent;
import android.view.View;

/** Grafik yang digambar sendiri: ringan dan ikut warna tema. */
final class Charts {
    static void run(final View v, final Setter s, int ms) {
        ValueAnimator a = ValueAnimator.ofFloat(0, 1);
        a.setDuration(ms);
        a.setInterpolator(Ui.OUT);
        a.addUpdateListener(x -> { s.set((Float) x.getAnimatedValue()); v.invalidate(); });
        a.start();
    }
    interface Setter { void set(float f); }

    /** Batang pemasukan & pengeluaran. Sentuh satu kolom untuk melihat angkanya. */
    static final class Bars extends View {
        String[] labels = {};
        long[] in = {}, out = {};
        private int sel = -1;
        private float t = 1;
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF r = new RectF();
        Bars(Context c) { super(c); }

        void set(String[] l, long[] i, long[] o, boolean anim) {
            labels = l; in = i; out = o; sel = -1;
            if (anim) run(this, f -> t = f, 550); else { t = 1; invalidate(); }
        }
        @Override public boolean onTouchEvent(MotionEvent e) {
            if (labels.length == 0) return false;
            int a = e.getActionMasked();
            if (a == MotionEvent.ACTION_DOWN || a == MotionEvent.ACTION_UP) {
                int i = Math.min(labels.length - 1, Math.max(0, (int) (e.getX() / getWidth() * labels.length)));
                if (a == MotionEvent.ACTION_UP) { sel = sel == i ? -1 : i; invalidate(); }
                return true;
            }
            return a != MotionEvent.ACTION_CANCEL;
        }
        @Override protected void onDraw(Canvas c) {
            int n = labels.length;
            if (n == 0) return;
            float top = Ui.dp(30), base = getHeight() - Ui.dp(24), h = base - top, slot = getWidth() / (float) n;
            long max = 1;
            for (int i = 0; i < n; i++) max = Math.max(max, Math.max(in[i], out[i]));
            float bw = Math.min(Ui.dp(11), slot * .3f), gap = Ui.dp(1.5f);
            p.setStyle(Paint.Style.FILL);
            p.setTextAlign(Paint.Align.CENTER);
            for (int i = 0; i < n; i++) {
                float cx = slot * i + slot / 2;
                if (i == sel) { p.setColor(Ui.raised); r.set(slot * i + gap, top - Ui.dp(6), slot * (i + 1) - gap, getHeight()); c.drawRoundRect(r, Ui.dp(10), Ui.dp(10), p); }
                bar(c, cx - bw - gap, bw, base, h * in[i] / max * t, Ui.green, in[i] > 0);
                bar(c, cx + gap, bw, base, h * out[i] / max * t, Ui.red, out[i] > 0);
                p.setColor(i == sel ? Ui.text : Ui.muted);
                p.setTypeface(Ui.font(i == sel ? 7 : 5));
                p.setTextSize(Ui.dp(n > 9 ? 10 : 11.5f));
                c.drawText(labels[i], cx, getHeight() - Ui.dp(6), p);
            }
            p.setTextSize(Ui.dp(12.5f));
            p.setTypeface(Ui.font(7));
            p.setTextAlign(Paint.Align.LEFT);
            long a = 0, b = 0;
            if (sel >= 0) { a = in[sel]; b = out[sel]; } else for (int i = 0; i < n; i++) { a += in[i]; b += out[i]; }
            String s = "Masuk ", u = "Keluar ", va = Fmt.shortRp(a);
            float y = Ui.dp(12), d = Ui.dp(4);
            p.setColor(Ui.green); c.drawCircle(d, y - d, d, p);
            p.setColor(Ui.text); c.drawText(s, d * 3, y, p);
            p.setColor(Ui.green); c.drawText(va, d * 3 + p.measureText(s), y, p);
            float x = d * 3 + p.measureText(s) + p.measureText(va) + Ui.dp(16);
            p.setColor(Ui.red); c.drawCircle(x + d, y - d, d, p);
            p.setColor(Ui.text); c.drawText(u, x + d * 3, y, p);
            p.setColor(Ui.red); c.drawText(Fmt.shortRp(b), x + d * 3 + p.measureText(u), y, p);
        }
        private void bar(Canvas c, float x, float w, float base, float h, int color, boolean any) {
            p.setColor(any ? color : Ui.line);
            r.set(x, base - Math.max(h, Ui.dp(3)), x + w, base);
            c.drawRoundRect(r, w * .38f, w * .38f, p);
        }
    }

    static final class Donut extends View {
        long[] v = {}; int[] col = {}; String mid = "", small = "";
        private int midCol = Ui.text;
        private float t = 1;
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF r = new RectF();
        Donut(Context c) { super(c); }
        void set(long[] v, int[] col, String mid, int midCol, String small, boolean anim) {
            this.midCol = midCol;
            this.v = v; this.col = col; this.mid = mid; this.small = small;
            if (anim) run(this, f -> t = f, 700); else { t = 1; invalidate(); }
        }
        @Override protected void onDraw(Canvas c) {
            float w = Ui.dp(22), d = Math.min(getWidth(), getHeight()) - w, cx = getWidth() / 2f, cy = getHeight() / 2f;
            r.set(cx - d / 2, cy - d / 2, cx + d / 2, cy + d / 2);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(w);
            p.setColor(Ui.raised);
            c.drawArc(r, 0, 360, false, p);
            double sum = 0;
            for (long x : v) sum += x;
            float a = -90;
            if (sum > 0) for (int i = 0; i < v.length; i++) {
                float sw = (float) (v[i] / sum * 360) * t, gap = v.length > 1 && sw > 4 ? 2f : 0;
                p.setColor(col[i]);
                c.drawArc(r, a + gap / 2, Math.max(sw - gap, .5f), false, p);
                a += sw;
            }
            p.setStyle(Paint.Style.FILL);
            p.setTextAlign(Paint.Align.CENTER);
            p.setTypeface(Ui.font(8));
            p.setTextSize(Ui.dp(19));
            p.setColor(midCol);
            c.drawText(mid, cx, cy + Ui.dp(3), p);
            p.setTypeface(Ui.font(5));
            p.setTextSize(Ui.dp(12));
            p.setColor(Ui.muted);
            c.drawText(small, cx, cy + Ui.dp(21), p);
        }
    }

    /** Garis pengeluaran (terisi) dan pemasukan sepanjang rentang. */
    static final class Lines extends View {
        long[] in = {}, out = {}; String left = "", right = "";
        private float t = 1;
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path q = new Path();
        Lines(Context c) { super(c); }
        void set(long[] i, long[] o, String l, String r, boolean anim) {
            in = i; out = o; left = l; right = r;
            if (anim) run(this, f -> t = f, 700); else { t = 1; invalidate(); }
        }
        @Override protected void onDraw(Canvas c) {
            int n = in.length;
            if (n < 2) return;
            float top = Ui.dp(8), base = getHeight() - Ui.dp(24), h = base - top;
            long max = 1;
            for (int i = 0; i < n; i++) max = Math.max(max, Math.max(in[i], out[i]));
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(Ui.dp(1));
            p.setColor(Ui.line);
            for (int i = 0; i < 3; i++) c.drawLine(0, top + h * i / 2, getWidth(), top + h * i / 2, p);
            c.save();
            c.clipRect(0, 0, getWidth() * t, getHeight());
            line(c, in, max, base, h, Ui.green, false);
            line(c, out, max, base, h, Ui.red, true);
            c.restore();
            p.setStyle(Paint.Style.FILL);
            p.setTypeface(Ui.font(5));
            p.setTextSize(Ui.dp(11.5f));
            p.setColor(Ui.muted);
            p.setTextAlign(Paint.Align.LEFT);
            c.drawText(left, 0, getHeight() - Ui.dp(5), p);
            c.drawText(Fmt.shortRp(max), Ui.dp(2), top + Ui.dp(13), p);
            p.setTextAlign(Paint.Align.RIGHT);
            c.drawText(right, getWidth(), getHeight() - Ui.dp(5), p);
        }
        private void line(Canvas c, long[] v, long max, float base, float h, int color, boolean fill) {
            int n = v.length;
            float dx = getWidth() / (float) (n - 1);
            q.reset();
            for (int i = 0; i < n; i++) {
                float x = dx * i, y = base - h * v[i] / max;
                if (i == 0) q.moveTo(x, y);
                else { float py = base - h * v[i - 1] / max, m = dx / 2; q.cubicTo(x - m, py, x - m, y, x, y); }
            }
            p.setColor(color);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(Ui.dp(2.2f));
            p.setStrokeCap(Paint.Cap.ROUND);
            c.drawPath(q, p);
            if (fill) {
                q.lineTo(getWidth(), base); q.lineTo(0, base); q.close();
                p.setStyle(Paint.Style.FILL);
                p.setColor(Ui.alpha(color, .10f));
                c.drawPath(q, p);
            }
        }
    }

    static final class Bar extends View {
        private final float f; private final int color; private float t = 1;
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF r = new RectF();
        Bar(Context c, float f, int color, boolean anim) { super(c); this.f = Math.min(1, Math.max(0, f)); this.color = color; if (anim) run(this, x -> t = x, 600); }
        @Override protected void onDraw(Canvas c) {
            float h = getHeight(), w = getWidth();
            p.setColor(Ui.raised);
            r.set(0, 0, w, h);
            c.drawRoundRect(r, h / 2, h / 2, p);
            if (f <= 0) return;
            p.setColor(color);
            r.set(0, 0, Math.max(h, w * f * t), h);
            c.drawRoundRect(r, h / 2, h / 2, p);
        }
    }

    static final class Toggle extends View {
        boolean on; private float t;
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF r = new RectF();
        Toggle(Context c, boolean on) { super(c); this.on = on; t = on ? 1 : 0; }
        void flip() { on = !on; final float a = t, b = on ? 1 : 0; run(this, f -> t = a + (b - a) * f, 220); }
        @Override protected void onDraw(Canvas c) {
            float h = getHeight(), k = h / 2 - Ui.dp(4);
            r.set(0, 0, getWidth(), h);
            p.setColor(Ui.raised); c.drawRoundRect(r, h / 2, h / 2, p);
            p.setColor(Ui.alpha(Ui.NOTE, t)); c.drawRoundRect(r, h / 2, h / 2, p);
            p.setColor(on ? Ui.INK : Ui.muted);
            c.drawCircle(h / 2 + (getWidth() - h) * t, h / 2, k, p);
        }
    }
    private Charts() {}
}
