package id.xdape.app;

import android.graphics.Canvas;
import android.graphics.ColorFilter;
import android.graphics.DashPathEffect;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PixelFormat;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.RenderEffect;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.style.TypefaceSpan;
import android.view.Gravity;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONObject;

import java.util.List;

/**
 * Kartu Total Saldo di Beranda. Ukuran, warna, dan hurufnya mengikuti .balance-hero versi HP di index.html situs:
 * kalau di sana berubah, samakan di sini.
 */
final class Hero {
    static final String[] PERIOD = {"7 Hari", "Bulan Ini", "Bln Lalu", "Semua"};
    static int period = 3;                              // sama seperti situs: selalu mulai dari Semua
    private static Typeface f5, f6;

    // warna tema situs
    private final int surface, raised, border, border2, text, sub, muted, green, red, amber, glow;
    private final MainActivity a;
    private final Runnable changed;

    private Hero(MainActivity a, Runnable changed) {
        this.a = a;
        this.changed = changed;
        if (f5 == null) {
            f5 = Typeface.createFromAsset(a.getAssets(), "fonts/gs-medium.ttf");
            f6 = Typeface.createFromAsset(a.getAssets(), "fonts/gs-semibold.ttf");
        }
        boolean d = Ui.dark;
        surface = d ? 0xff111111 : 0xffffffff; raised = d ? 0xff181818 : 0xffefefed;
        border = d ? 0x12ffffff : 0x14000000; border2 = d ? 0x1fffffff : 0x29000000;
        text = d ? 0xffffffff : 0xff111111; sub = d ? 0xffaaaaaa : 0xff555555; muted = d ? 0xff666666 : 0xff6b6b6b;
        green = d ? 0xff4ade80 : 0xff16a34a; red = d ? 0xfff87171 : 0xffdc2626; amber = d ? 0xfffbbf24 : 0xffb45309;
        glow = d ? 0x0affffff : 0x08000000;
    }

    static List<Tx> txs() {
        String t = Fmt.today(), ym = t.substring(0, 7);
        if (period == 0) return Store.range(Fmt.plus(t, -6), t);
        if (period == 1) return Store.range(ym + "-01", t);
        if (period == 2) { String m = Fmt.ymPlus(ym, -1); return Store.range(m + "-01", Fmt.ymLast(m)); }
        return Store.txs;
    }

    /** changed dipanggil setelah periode atau tombol mata ditekan. */
    static View build(MainActivity a, Runnable changed) { return new Hero(a, changed).make(); }

    /** Budget yang terpakai 80% ke atas, satu baris per kategori. */
    static void alerts(MainActivity a, LinearLayout body) {
        Hero h = new Hero(a, null);
        long[] spent = Store.budgetSpent();
        boolean first = true;
        for (int i = 0; i < spent.length; i++) {
            JSONObject b = Store.budgets.optJSONObject(i);
            long lim = b.optLong("limit");
            long pct = lim > 0 ? Math.round(spent[i] * 100.0 / lim) : 0;
            if (pct < 80) continue;
            boolean over = pct >= 100;
            String icon = b.optString("icon") + " ", name = b.optString("name"), mid = " \u2014 budget ", what = over ? "melebihi batas" : "hampir habis";
            SpannableString s = new SpannableString(icon + name + mid + what + " (" + pct + "%)");
            s.setSpan(new TypefaceSpan(f6), icon.length(), icon.length() + name.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            int w = icon.length() + name.length() + mid.length();
            if (over) s.setSpan(new TypefaceSpan(f6), w, w + what.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            TextView t = Ui.lines(Ui.text(a, s, 14, over ? h.red : h.amber, 5));
            t.setTypeface(f5);
            t.setBackground(Ui.tapLine(over ? 0x14f87171 : 0x12fbbf24, 12, over ? 0x40f87171 : 0x33fbbf24));
            Ui.pad(t, 15, 11, 15, 11);
            Ui.press(t, () -> a.openSub(new Budget(a)));
            Ui.add(body, t, first ? 14 : 6);
            first = false;
        }
    }

    private TextView t(String s, float sp, int color, boolean semi) {
        TextView v = Ui.fit(a, s, sp, color, 5);
        v.setTypeface(semi ? f6 : f5);
        return v;
    }
    private View make() {
        final boolean hide = Store.flag("hide");
        long[] v = Store.sum(txs());
        long bal = v[0] - v[1];
        float vw = a.getResources().getDisplayMetrics().widthPixels / Ui.density / 100f;
        LinearLayout c = Ui.col(a);
        c.setBackground(new Back());
        Ui.pad(c, 21, 21, 21, 19);

        LinearLayout top = Ui.row(a);
        TextView label = t("TOTAL SALDO", 12, muted, true);
        label.setLetterSpacing(.1f);
        Ui.grow(top, label, 0);
        ImageView eye = new ImageView(a);
        eye.setImageDrawable(new Icon(hide ? "eye-off" : "eye", sub, Ui.dp(25), 1.75f));
        eye.setScaleType(ImageView.ScaleType.CENTER);
        eye.setBackground(Ui.tap(0, 12));
        eye.setContentDescription(hide ? "Tampilkan saldo" : "Sembunyikan saldo");
        Ui.press(eye, () -> { Store.setFlag("hide", !hide); changed.run(); });
        Ui.add(top, eye, 36, 36, 0, 0, -6, -8, -6);
        c.addView(top);

        TextView amount = t(Fmt.signed(bal), vw <= 3.8f ? 30 : Math.min(42, 9.4f * vw), text, true);
        amount.setLetterSpacing(-.025f);
        blur(amount, hide, 14);
        Ui.add(c, amount, 2);

        if (v[0] > 0) {
            long rate = Math.round(bal * 100.0 / v[0]);
            TextView r = t((rate >= 0 ? "+" : "") + rate + "% tabungan", 13, rate >= 20 ? green : rate >= 0 ? amber : red, false);
            r.setBackground(Ui.box(0x144ade80, 100, 0x264ade80));
            r.setGravity(Gravity.CENTER);
            Ui.pad(r, 11, 0, 11, 0);
            blur(r, false, 0);
            Ui.add(c, r, Ui.W, 25, 0, 0, 4, 0, 0);
        }

        Ui.add(c, new Rule(false), Ui.M, 1, 0, 0, v[0] > 0 ? 14 : 18, 0, 16);
        LinearLayout two = Ui.row(a);
        two.addView(stat("arrow-up-right", "Pemasukan", Fmt.rp(v[0]), green, vw, hide), new LinearLayout.LayoutParams(0, Ui.W, 1));
        Ui.grow(two, stat("arrow-down-left", "Pengeluaran", Fmt.rp(v[1]), red, vw, hide), 16);
        c.addView(two);
        Ui.add(c, new Rule(true), Ui.M, 1, 0, 0, 14, 0, 12);

        int wait = 0;
        if (Store.syncError.length() > 0) for (Tx x : Store.txs) if (!x.synced) wait++;
        LinearLayout p = Ui.row(a);
        Ui.grow(p, name("hourglass", "Pending"), 0);
        TextView n = t("" + wait, Math.min(18, Math.max(13, 4.2f * vw)), amber, true);
        blur(n, hide, 6);
        p.addView(n);
        p.setMinimumHeight(Ui.dp(22));
        c.addView(p);

        LinearLayout row = Ui.row(a);
        for (int i = 0; i < 4; i++) {
            final int k = i;
            boolean on = i == period;
            TextView x = t(PERIOD[i], Math.min(13.5f, Math.max(11.5f, 3.4f * vw)), on ? text : sub, on);
            x.setGravity(Gravity.CENTER);
            Ui.pad(x, 2, 0, 2, 0);
            x.setBackground(Ui.tapLine(on ? raised : 0, 100, on ? sub : border2));
            Ui.press(x, () -> { if (period == k) return; period = k; changed.run(); });
            Ui.add(row, x, 0, 40, 1, i == 0 ? 0 : 6, 0, 0, 0);
        }
        Ui.add(c, row, 28);
        return c;
    }

    private LinearLayout name(String icon, String s) {
        LinearLayout h = Ui.row(a);
        ImageView i = new ImageView(a);
        i.setImageDrawable(new Icon(icon, muted, Ui.dp(18.75f), 1.75f));
        Ui.add(h, i, 19, 19, 0, 0, 0, 5, 0);
        h.addView(t(s, 12.5f, muted, false));
        return h;
    }
    private LinearLayout stat(String icon, String label, String v, int color, float vw, boolean hide) {
        LinearLayout l = Ui.col(a);
        l.addView(name(icon, label));
        TextView n = t(v, Math.min(18, Math.max(13, 4.2f * vw)), color, true);
        n.setMinHeight(Ui.dp(22));
        n.setGravity(Gravity.CENTER_VERTICAL);
        blur(n, hide, 6);
        Ui.add(l, n, 4);
        return l;
    }
    /** Nominal disamarkan seperti di situs, dan tidak dibacakan pembaca layar. */
    private static void blur(TextView v, boolean on, int r) {
        if (!on) return;
        v.setRenderEffect(RenderEffect.createBlurEffect(Ui.dp(r), Ui.dp(r), Shader.TileMode.DECAL));
        v.setContentDescription("Disembunyikan");
    }

    /** Garis pemisah: penuh atau putus-putus. */
    private final class Rule extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path q = new Path();
        Rule(boolean dash) {
            super(a);
            p.setStyle(Paint.Style.STROKE);
            p.setColor(border);
            if (dash) p.setPathEffect(new DashPathEffect(new float[]{Ui.dp(3), Ui.dp(2)}, 0));
        }
        @Override protected void onDraw(Canvas c) {
            float h = getHeight();
            p.setStrokeWidth(h);
            q.reset();
            q.moveTo(0, h / 2);
            q.lineTo(getWidth(), h / 2);
            c.drawPath(q, p);
        }
    }

    /** Permukaan kartu dengan cahaya tipis dari pojok kanan atas. */
    private final class Back extends Drawable {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF r = new RectF();
        @Override public void draw(Canvas c) {
            float k = Ui.dp(28), w = Ui.dp(1);
            r.set(getBounds());
            p.setStyle(Paint.Style.FILL);
            p.setColor(surface);
            c.drawRoundRect(r, k, k, p);
            float far = (float) Math.hypot(r.right, r.bottom);
            p.setColor(0xff000000);
            p.setShader(new RadialGradient(r.right, 0, far * .7f, glow, glow & 0xffffff, Shader.TileMode.CLAMP));
            c.drawRoundRect(r, k, k, p);
            p.setShader(null);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(w);
            p.setColor(border);
            r.set(w / 2, w / 2, getBounds().right - w / 2, getBounds().bottom - w / 2);
            c.drawRoundRect(r, k - w / 2, k - w / 2, p);
        }
        @Override public void setAlpha(int a) { }
        @Override public void setColorFilter(ColorFilter f) { }
        @Override public int getOpacity() { return PixelFormat.TRANSLUCENT; }
    }
}
