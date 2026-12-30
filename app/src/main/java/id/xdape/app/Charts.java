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
            String s = L.t("Masuk "), u = L.t("Keluar "), va = Fmt.shortRp(a);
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

    /** Batang pengeluaran per hari atau per bulan. Sentuh satu batang untuk melihat angkanya. */
    static final class Days extends View {
        private final long[] v; private final String[] lab; private final int now; private final String mark;
        private int sel = -1;
        private float t = 1;
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path q = new Path();
        private final RectF r = new RectF();
        Days(Context c, long[] v, String[] lab, int now, String mark, boolean anim) {
            super(c);
            this.v = v; this.lab = lab; this.now = now; this.mark = mark;
            setContentDescription(L.t("Grafik pengeluaran"));
            if (anim) run(this, f -> t = f, 600);
        }
        @Override public boolean onTouchEvent(MotionEvent e) {
            if (e.getActionMasked() == MotionEvent.ACTION_UP) {
                int i = Math.max(0, Math.min(v.length - 1, (int) (e.getX() / getWidth() * v.length)));
                sel = sel == i ? -1 : i;
                invalidate();
            }
            return e.getActionMasked() != MotionEvent.ACTION_CANCEL;
        }
        @Override protected void onDraw(Canvas c) {
            int n = v.length;
            float base = getHeight() - Ui.dp(22), slot = getWidth() / (float) n, w = Math.min(Ui.dp(26), slot * .74f), room = base - (sel >= 0 ? Ui.dp(22) : 0);
            long max = 1;
            for (long x : v) max = Math.max(max, x);
            p.setStyle(Paint.Style.FILL);
            p.setTextSize(Ui.dp(13));
            for (int i = 0; i < n; i++) {
                float cx = slot * (i + .5f), h = v[i] > 0 ? Math.max(Ui.dp(4), room * v[i] / max * t) : Ui.dp(2), a = Math.min(w / 2, Ui.dp(5)), b = Math.min(Ui.dp(2), h / 2);
                a = Math.min(a, h);
                p.setColor(v[i] == 0 ? Ui.line : sel >= 0 ? i == sel ? Ui.NOTE : Ui.tema.a2 : i == now ? Ui.text : Ui.NOTE);
                r.set(cx - w / 2, base - h, cx + w / 2, base);
                q.reset();
                q.addRoundRect(r, new float[]{a, a, a, a, b, b, b, b}, Path.Direction.CW);
                c.drawPath(q, p);
            }
            float free = -1;
            for (int i = 0; i < n; i++) {
                boolean me = i == now;
                String s = me && mark.length() > 0 && n > 7 ? mark : lab[i];
                if (s.length() == 0) continue;
                p.setTypeface(Ui.font(me ? 7 : 5));
                float m = p.measureText(s), x = Math.max(0, Math.min(getWidth() - m, slot * (i + .5f) - m / 2));
                if (!me && now > i && n > 7 && mark.length() > 0) { float nm = p.measureText(mark), nx = Math.max(0, Math.min(getWidth() - nm, slot * (now + .5f) - nm / 2)); if (x + m > nx - Ui.dp(6)) continue; }
                if (x < free) continue;
                p.setColor(me ? Ui.text : Ui.sub);
                p.setTextAlign(Paint.Align.LEFT);
                c.drawText(s, x, getHeight() - Ui.dp(4), p);
                free = x + m + Ui.dp(4);
            }
            if (sel < 0) return;
            String s = (lab[sel].length() > 0 && n <= 12 ? lab[sel] : L.t("Tgl ") + (sel + 1)) + ": " + (Store.flag("hide") ? "Rp ••••" : Fmt.rp(v[sel]));
            p.setTypeface(Ui.font(7));
            p.setTextSize(Ui.dp(14));
            p.setColor(Ui.text);
            float m = p.measureText(s);
            c.drawText(s, Math.max(0, Math.min(getWidth() - m, slot * (sel + .5f) - m / 2)), Ui.dp(13), p);
        }
    }

    /** Tren pengeluaran dan pemasukan seperti di situs: skala nominal, label hari, titik tiap hari. Sentuh atau geser untuk melihat rinciannya. */
    static final class Lines extends View {
        private long[] in = {}, out = {};
        private String[] lab = {}, full = {};
        private float t = 1, dx, dy;
        private int sel = -1;
        private boolean drag;
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path q = new Path();
        private final RectF r = new RectF();
        Lines(Context c) { super(c); }
        /** lab = label sumbu bawah, full = judul kotak rincian. */
        void set(long[] in, long[] out, String[] lab, String[] full, boolean anim) {
            this.in = in; this.out = out; this.lab = lab; this.full = full; sel = -1;
            setContentDescription(L.t("Grafik tren pengeluaran dan pemasukan"));
            if (anim) run(this, f -> t = f, 700); else { t = 1; invalidate(); }
        }
        private float left, right, top, base;

        /** Jarak garis skala yang enak dibaca (1, 2, 2,5, 5 kali kelipatan sepuluh), paling banyak lima garis. */
        static long step(long max) {
            long p = 1;
            while (p * 50 < max) p *= 10;
            for (long k : new long[]{10, 20, 25, 50}) if ((k != 25 || p >= 10000) && p * k * 5 >= max * 10) return Math.max(1, p * k / 10);
            return p * 10;
        }
        @Override protected void onDraw(Canvas c) {
            int n = in.length;
            if (n < 2) return;
            long max = 1;
            for (int i = 0; i < n; i++) max = Math.max(max, Math.max(in[i], out[i]));
            long st = step(max), lines = (max + st - 1) / st, peak = st * lines;
            p.setTypeface(Ui.font(5));
            p.setTextSize(Ui.dp(12));
            // keterangan warna di tengah atas
            String a = L.t("Pengeluaran"), b = L.t("Pemasukan");
            float dot = Ui.dp(10), gap = Ui.dp(6), wa = p.measureText(a), wb = p.measureText(b), x = (getWidth() - wa - wb - 2 * (dot + gap) - Ui.dp(18)) / 2;
            p.setTextAlign(Paint.Align.LEFT);
            for (int k = 0; k < 2; k++) {
                p.setStyle(Paint.Style.FILL);
                p.setColor(k == 0 ? Ui.red : Ui.green);
                r.set(x, Ui.dp(3), x + dot, Ui.dp(3) + dot);
                c.drawRoundRect(r, Ui.dp(3), Ui.dp(3), p);
                p.setColor(Ui.sub);
                c.drawText(k == 0 ? a : b, x + dot + gap, Ui.dp(12.5f), p);
                x += dot + gap + wa + Ui.dp(18);
            }
            // skala nominal
            p.setTextSize(Ui.dp(11));
            float wide = 0;
            for (long k = 0; k <= lines; k++) wide = Math.max(wide, p.measureText(Fmt.shortRp(st * k)));
            left = wide + Ui.dp(12); right = getWidth() - Ui.dp(6); top = Ui.dp(32); base = getHeight() - Ui.dp(24);
            float h = base - top;
            p.setTextAlign(Paint.Align.RIGHT);
            for (long k = 0; k <= lines; k++) {
                float y = base - h * k / lines;
                p.setColor(Ui.line);
                p.setStrokeWidth(Ui.dp(1));
                c.drawLine(left - Ui.dp(4), y, right, y, p);
                p.setColor(Ui.muted);
                c.drawText(Fmt.shortRp(st * k), wide, y + Ui.dp(4), p);
            }
            // label hari atau bulan, dilewati beberapa kalau tidak muat
            float each = (right - left) / (n - 1), lw = 0;
            for (String s : lab) lw = Math.max(lw, p.measureText(s));
            int skip = Math.max(1, (int) Math.ceil((lw + Ui.dp(8)) / each));
            p.setTextAlign(Paint.Align.CENTER);
            for (int i = 0; i < n; i += skip) c.drawText(lab[i], Math.min(getWidth() - p.measureText(lab[i]) / 2, left + each * i), getHeight() - Ui.dp(5), p);
            if (sel >= 0) {
                p.setColor(Ui.muted);
                p.setStrokeWidth(Ui.dp(1));
                c.drawLine(left + each * sel, top, left + each * sel, base, p);
            }
            c.save();
            c.clipRect(0, 0, t >= 1 ? getWidth() : left + (right - left) * t, getHeight());
            line(c, in, peak, h, each, Ui.green, .06f);
            line(c, out, peak, h, each, Ui.red, .09f);
            c.restore();
            if (sel >= 0) tip(c, left + each * sel);
        }
        private void line(Canvas c, long[] v, long max, float h, float each, int color, float shade) {
            int n = v.length;
            q.reset();
            for (int i = 0; i < n; i++) {
                float x = left + each * i, y = base - h * v[i] / max;
                if (i == 0) q.moveTo(x, y);
                else { float py = base - h * v[i - 1] / max, m = each / 2; q.cubicTo(x - m, py, x - m, y, x, y); }
            }
            p.setColor(color);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(Ui.dp(2));
            p.setStrokeCap(Paint.Cap.ROUND);
            c.drawPath(q, p);
            q.lineTo(right, base); q.lineTo(left, base); q.close();
            p.setStyle(Paint.Style.FILL);
            p.setColor(Ui.alpha(color, shade));
            c.drawPath(q, p);
            p.setColor(color);
            for (int i = 0; i < n; i++) c.drawCircle(left + each * i, base - h * v[i] / max, Ui.dp(i == sel ? 4.5f : n > 14 ? 2 : 3), p);
        }
        /** Kotak rincian untuk hari yang disentuh. */
        private void tip(Canvas c, float at) {
            String o = L.t("Keluar ") + Fmt.rp(out[sel]), i = L.t("Masuk ") + Fmt.rp(in[sel]);
            p.setTypeface(Ui.font(7));
            p.setTextSize(Ui.dp(12.5f));
            float w = Math.max(p.measureText(full[sel]), Math.max(p.measureText(o), p.measureText(i))) + Ui.dp(24), x = at + Ui.dp(10);
            if (x + w > getWidth()) x = Math.max(0, at - Ui.dp(10) - w);
            r.set(x, top, x + w, top + Ui.dp(66));
            p.setStyle(Paint.Style.FILL);
            p.setColor(Ui.raised);
            c.drawRoundRect(r, Ui.dp(12), Ui.dp(12), p);
            p.setTextAlign(Paint.Align.LEFT);
            p.setColor(Ui.text); c.drawText(full[sel], x + Ui.dp(12), top + Ui.dp(20), p);
            p.setColor(Ui.red); c.drawText(o, x + Ui.dp(12), top + Ui.dp(38), p);
            p.setColor(Ui.green); c.drawText(i, x + Ui.dp(12), top + Ui.dp(55), p);
        }
        @Override public boolean onTouchEvent(android.view.MotionEvent e) {
            int a = e.getActionMasked();
            if (in.length < 2) return false;
            if (a == android.view.MotionEvent.ACTION_DOWN) { dx = e.getX(); dy = e.getY(); drag = false; return true; }
            if (a == android.view.MotionEvent.ACTION_MOVE && !drag && Math.abs(e.getX() - dx) > Ui.dp(8) && Math.abs(e.getX() - dx) > Math.abs(e.getY() - dy)) {
                drag = true;                                  // geser mendatar: baca grafik; geser tegak: halaman tetap bergulir
                getParent().requestDisallowInterceptTouchEvent(true);
            }
            if (drag && a == android.view.MotionEvent.ACTION_MOVE || !drag && a == android.view.MotionEvent.ACTION_UP) {
                int k = Math.max(0, Math.min(in.length - 1, Math.round((e.getX() - left) / (right - left) * (in.length - 1))));
                sel = !drag && k == sel ? -1 : k;
                invalidate();
            }
            return true;
        }
    }

    static final class Bar extends View {
        private final float f; private final int color; private float t = 1;
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF r = new RectF();
        Bar(Context c, float f, int color, boolean anim) { super(c); this.f = Math.min(1, Math.max(0, f)); this.color = color; if (anim) run(this, x -> t = x, 600); }
        @Override protected void onDraw(Canvas c) {
            float h = getHeight(), w = getWidth();
            p.setColor(Ui.line);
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
            p.setColor(Ui.tema.off); c.drawRoundRect(r, h / 2, h / 2, p);
            p.setColor(Ui.alpha(Ui.NOTE, t)); c.drawRoundRect(r, h / 2, h / 2, p);
            p.setColor(0xffffffff);
            c.drawCircle(h / 2 + (getWidth() - h) * t, h / 2, k, p);
        }
    }
    private Charts() {}
}
