package id.xdape.app;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Kalender satu bulan seperti kalender dinding Indonesia: mulai hari Minggu, Minggu berwarna merah. */
final class Kalender extends View {
    interface Got { void on(String date); }
    private final Got got;
    private final boolean money;                 // tampilkan uang masuk dan keluar di tiap tanggal
    private String ym = Fmt.today().substring(0, 7), sel = "";
    private long[] in = new long[32], out = new long[32];
    private boolean hide;
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF r = new RectF();

    Kalender(Context c, boolean money, Got got) { super(c); this.money = money; this.got = got; }

    void set(String ym, String sel, long[] in, long[] out, boolean hide) {
        this.ym = ym; this.sel = sel; this.hide = hide;
        if (in != null) { this.in = in; this.out = out; }
        setContentDescription(L.t("Kalender ") + Fmt.ymLabel(ym));
        requestLayout();
        invalidate();
    }
    private int first() { return Fmt.dow(ym + "-01"); }
    private int days() { return Fmt.daysIn(Fmt.year(ym + "-01"), Fmt.month(ym + "-01")); }
    private int cell() { return Ui.dp(money ? 57 : 46); }
    private int head() { return Ui.dp(30); }
    int tall() { return head() + (first() + days() + 6) / 7 * cell() + getPaddingTop() + getPaddingBottom(); }

    @Override protected void onMeasure(int w, int h) { setMeasuredDimension(MeasureSpec.getSize(w), tall()); }

    // ── geser kiri atau kanan untuk ganti bulan ──
    interface Swipe { void on(int step); }       // 1 = bulan berikutnya, -1 = sebelumnya
    Swipe swipe;
    String max = "";                             // bulan terakhir yang boleh dibuka, "" = bebas
    /** Bulan ini, atau bulan yang lebih depan kalau di sana sudah ada transaksi. */
    static String last() {
        String m = Fmt.today().substring(0, 7);
        for (Tx x : Dompet.txs()) if (x.date.compareTo(m + "-99") > 0) m = x.date.substring(0, 7);
        return m;
    }
    static final String START = "2026-01";       // catatan dimulai tahun 2026
    /** Bulan paling awal yang bisa dibuka. Hanya lebih awal dari START kalau memang ada transaksinya. */
    static String low() {
        String m = START, now = Fmt.today().substring(0, 7);
        if (now.compareTo(m) < 0) m = now;                                  // jam HP salah: jangan sampai buntu
        for (Tx x : Dompet.txs()) if (x.date.compareTo(m) < 0 && Fmt.valid(x.date)) m = x.date.substring(0, 7);
        return m;
    }
    String min = "";                             // bulan paling awal yang boleh dibuka, "" = bebas
    private boolean stuck(float dx) { return dx < 0 ? max.length() > 0 && ym.compareTo(max) >= 0 : min.length() > 0 && ym.compareTo(min) <= 0; }
    private float downX, downY, shift;           // shift = geseran tanggal di layar
    private boolean drag;
    private int move;                            // nomor animasi terakhir; yang lama berhenti sendiri

    private void glide(final float from) {
        final int me = ++move;
        shift = from;
        Charts.run(this, f -> { if (me == move) shift = from * (1 - f); }, 240);
    }
    @Override public boolean onTouchEvent(MotionEvent e) {
        int a = e.getActionMasked();
        float dx = e.getX() - downX;
        if (a == MotionEvent.ACTION_DOWN) { downX = e.getX(); downY = e.getY(); drag = false; return true; }
        if (a == MotionEvent.ACTION_MOVE) {
            if (!drag && swipe != null && Math.abs(dx) > Ui.dp(10) && Math.abs(dx) > Math.abs(e.getY() - downY)) {
                drag = true;
                move++;
                getParent().requestDisallowInterceptTouchEvent(true);       // daftar tidak ikut bergulir
            }
            if (drag) { shift = stuck(dx) ? dx / 5 : dx; invalidate(); }          // mentok: hanya bergeser sedikit
            return true;
        }
        if (a == MotionEvent.ACTION_UP && drag) {
            drag = false;
            if (stuck(dx)) glide(shift);
            else if (Math.abs(dx) > Math.min(Ui.dp(56), getWidth() / 5f)) {
                swipe.on(dx < 0 ? 1 : -1);
                glide(dx < 0 ? getWidth() : -getWidth());                   // bulan baru masuk dari sisi seberang
            } else glide(dx);
            return true;
        }
        if (a == MotionEvent.ACTION_UP) {
            int d = at(e.getX(), e.getY());
            if (d > 0) got.on(ym + "-" + Fmt.two(d));
            return true;
        }
        if (a == MotionEvent.ACTION_CANCEL && drag) { drag = false; glide(shift); }
        return true;
    }
    private int at(float x, float y) {
        float w = (getWidth() - getPaddingLeft() - getPaddingRight()) / 7f;
        int c = (int) ((x - getPaddingLeft()) / w), k = (int) Math.floor((y - getPaddingTop() - head()) / cell());
        int d = k * 7 + c - first() + 1;
        return c < 0 || c > 6 || k < 0 || d < 1 || d > days() ? 0 : d;
    }

    private static String mini(long n) {
        if (n >= 1000000) { long d = Math.round(n / 1e5); String u = L.en ? "M" : "jt"; return d >= 100 || d % 10 == 0 ? d / 10 + u : d / 10 + (L.en ? "." : ",") + d % 10 + u; }
        return n >= 1000 ? Math.round(n / 1e3) + (L.en ? "K" : "rb") : Long.toString(n);
    }
    @Override protected void onDraw(Canvas c) {
        float x0 = getPaddingLeft(), w = (getWidth() - x0 - getPaddingRight()) / 7f, y0 = getPaddingTop(), h = cell();
        String today = Fmt.today();
        p.setTextAlign(Paint.Align.CENTER);
        p.setStyle(Paint.Style.FILL);
        for (int i = 0; i < 7; i++) {
            p.setTypeface(Ui.font(7));
            p.setTextSize(Ui.dp(14));
            p.setColor(i == 0 ? Ui.red : Ui.muted);
            c.drawText(Fmt.HR[i], x0 + w * i + w / 2, y0 + Ui.dp(16), p);
        }
        c.save();
        c.clipRect(0, 0, getWidth(), getHeight());
        c.translate(shift, 0);
        for (int d = 1; d <= days(); d++) {
            int k = first() + d - 1;
            float x = x0 + w * (k % 7), y = y0 + head() + h * (k / 7), cx = x + w / 2, g = Ui.dp(2);
            String s = ym + "-" + Fmt.two(d);
            boolean on = s.equals(sel), now = s.equals(today);
            r.set(x + g, y + g, x + w - g, y + h - g);
            if (on) {
                p.setColor(Ui.NOTE);
                c.drawRoundRect(r, Ui.dp(15), Ui.dp(15), p);
            }
            if (now && !on) {
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(Ui.dp(2));
                p.setColor(Ui.link);
                r.inset(Ui.dp(1), Ui.dp(1));
                c.drawRoundRect(r, Ui.dp(14), Ui.dp(14), p);
                p.setStyle(Paint.Style.FILL);
            }
            p.setTypeface(Ui.font(now || on ? 8 : 7));
            p.setTextSize(Ui.dp(17));
            p.setColor(on ? Ui.INK : k % 7 == 0 ? Ui.red : Ui.text);
            c.drawText("" + d, cx, y + (money ? Ui.dp(19) : h / 2 + Ui.dp(5)), p);
            if (!money) continue;
            if (hide) {
                if (in[d] > 0) { p.setColor(on ? Ui.INK : Ui.green); c.drawCircle(cx - (out[d] > 0 ? Ui.dp(4) : 0), y + Ui.dp(33), Ui.dp(2.5f), p); }
                if (out[d] > 0) { p.setColor(on ? Ui.INK : Ui.red); c.drawCircle(cx + (in[d] > 0 ? Ui.dp(4) : 0), y + Ui.dp(33), Ui.dp(2.5f), p); }
                continue;
            }
            float ty = y + Ui.dp(33);
            if (in[d] > 0) { small(c, "+" + mini(in[d]), cx, ty, w, on ? Ui.INK : Ui.green); ty += Ui.dp(14); }
            if (out[d] > 0) small(c, "-" + mini(out[d]), cx, ty, w, on ? Ui.INK : Ui.red);
        }
        c.restore();
    }
    private void small(Canvas c, String s, float x, float y, float w, int color) {
        p.setTypeface(Ui.font(7));
        p.setTextSize(Ui.dp(12.5f));
        float n = p.measureText(s), max = w - Ui.dp(3);
        if (n > max) p.setTextSize(Ui.dp(12.5f) * max / n);
        p.setColor(color);
        c.drawText(s, x, y, p);
    }

    /** Pemilih tanggal berbahasa Indonesia. */
    static void pick(final MainActivity a, final String cur, final Got g) { open(a, cur.substring(0, 7), cur, false, g, null); }

    interface More { void on(String ym); }          // "" = semua waktu
    /** Untuk Riwayat: uang masuk dan keluar terlihat di tiap tanggal, bulan dan tahun bebas. */
    static void browse(MainActivity a, String ym, String sel, Got g, More whole) { open(a, ym, sel, true, g, whole); }

    private static void open(final MainActivity a, final String ym, final String cur, final boolean money, final Got g, final More whole) {
        final Sheet s = new Sheet(a, L.t("Pilih tanggal"), false);
        final String max = money ? last() : "";                               // pemilih tanggal di form tetap bebas
        final String min = low();
        final String[] m = {max.length() > 0 && ym.compareTo(max) > 0 ? max : ym};
        final android.widget.ImageView[] nx = new android.widget.ImageView[2];
        final Kalender[] k = new Kalender[1];
        final TextView label = Ui.center(Ui.text(a, "", 17, Ui.text, 7));
        final Runnable show = () -> {
            if (max.length() > 0 && m[0].compareTo(max) > 0) m[0] = max;
            if (m[0].compareTo(min) < 0) m[0] = min;
            nx[0].setAlpha(m[0].equals(max) ? .25f : 1f);
            nx[1].setAlpha(m[0].equals(min) ? .25f : 1f);
            label.setText(Fmt.ymLabel(m[0]));
            long[] in = new long[32], out = new long[32];
            if (money) for (Tx t : Store.range(m[0] + "-01", Fmt.ymLast(m[0]))) { if (t.income) in[Fmt.day(t.date)] += t.amount; else out[Fmt.day(t.date)] += t.amount; }
            k[0].set(m[0], cur, in, out, Store.flag("hide"));
        };
        k[0] = new Kalender(a, money, d -> { a.close(s); g.on(d); });
        k[0].max = max;
        k[0].min = min;
        k[0].swipe = n -> { m[0] = Fmt.ymPlus(m[0], n); show.run(); };
        LinearLayout r = Ui.row(a);
        r.setBackground(Ui.box(Ui.surface, 24));
        nx[1] = Ui.iconBtn(a, "back", Ui.text, L.t("Bulan sebelumnya"), () -> { m[0] = Fmt.ymPlus(m[0], -1); show.run(); });
        Ui.add(r, nx[1], 48, 48, 0, 0, 0, 0, 0);
        label.setMinHeight(Ui.dp(48));
        final int y0 = Fmt.year(min + "-01"), y1 = money ? Fmt.year(max + "-01") : Fmt.year(Fmt.today()) + 10;
        final String[] ys = new String[Math.max(1, y1 - y0 + 1)];
        for (int i = 0; i < ys.length; i++) ys[i] = "" + (y0 + i);
        Ui.press(label, () -> Sheet.choose(a, L.t("Pilih tahun"), ys, Fmt.year(m[0] + "-01") - y0, i -> { m[0] = ys[i] + m[0].substring(4); show.run(); }));
        Ui.grow(r, label, 0);
        nx[0] = Ui.iconBtn(a, "chevron-right", Ui.text, L.t("Bulan berikutnya"), () -> { m[0] = Fmt.ymPlus(m[0], 1); show.run(); });
        Ui.add(r, nx[0], 48, 48, 0, 0, 0, 0, 0);
        s.body.addView(r, new LinearLayout.LayoutParams(Ui.M, Ui.W));
        Ui.add(s.body, k[0], 12);
        show.run();
        if (whole != null) {
            LinearLayout f = Ui.row(a);
            Ui.grow(f, Ui.btn(a, L.t("Semua waktu"), false, () -> { a.close(s); whole.on(""); }), 0);
            Ui.grow(f, Ui.btn(a, L.t("Sebulan penuh"), true, () -> { a.close(s); whole.on(m[0]); }), 10);
            s.footer(f);
        } else s.footer(Ui.btn(a, L.t("Hari ini"), false, () -> { a.close(s); g.on(Fmt.today()); }));
        a.open(s);
    }
}
