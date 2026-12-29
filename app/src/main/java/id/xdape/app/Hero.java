package id.xdape.app;

import android.graphics.Canvas;
import android.graphics.ColorFilter;
import android.graphics.Paint;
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
 * Kartu Total Saldo di Beranda, versi ringkas: saldo, masuk, keluar. Warna dan hurufnya mengikuti situs.
 * Periode dipilih lewat tombol kecil di kanan atas.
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
        surface = d ? Ui.surface : 0xffffffff; raised = d ? Ui.raised : 0xffefefed;
        border = d ? Ui.line : 0x14000000; border2 = d ? 0x1fffffff : 0x29000000;
        text = d ? 0xffffffff : 0xff111111; sub = d ? 0xffaaaaaa : 0xff555555; muted = d ? Ui.muted : 0xff6b6b6b;
        green = d ? 0xff4ade80 : 0xff16a34a; red = d ? 0xfff87171 : 0xffdc2626; amber = d ? 0xfffbbf24 : 0xffb45309;
        glow = d ? 0x247de953 : 0x08000000;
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
    /** Batas tanggal saldo yang sedang ditampilkan; null = sampai sekarang. */
    static String until() { return period == 2 ? Fmt.ymLast(Fmt.ymPlus(Fmt.today().substring(0, 7), -1)) : null; }
    private View make() {
        final boolean hide = Store.flag("hide");
        // Dompet menyala: kartu ini hanya menjumlahkan dompet yang diaktifkan.
        final List<String> act = Dompet.on() ? Dompet.actives() : null;
        List<Tx> mine = txs();
        if (act != null) { mine = new java.util.ArrayList<>(); for (Tx x : txs()) if (act.contains(Dompet.of(x))) mine.add(x); }
        long[] v = Store.sum(mine);
        // Saldo = uang yang benar-benar tersisa, termasuk sisa sebelum periode ini; "Bln Lalu" = sisa pada akhir bulan lalu.
        // Periode hanya memilih pemasukan dan pengeluarannya. Hitungannya sama dengan renderBalance() di situs.
        String now = Fmt.today(), ym = now.substring(0, 7), from = period == 0 ? Fmt.plus(now, -6) : (period == 2 ? Fmt.ymPlus(ym, -1) : ym) + "-01";
        long bal = 0, carry = 0, moved = 0;
        for (Tx x : Store.txs) {
            if (act != null && !act.contains(Dompet.of(x))) continue;
            long k = x.income ? x.amount : -x.amount;
            if (period != 2 || x.date.compareTo(ym + "-01") < 0) bal += k;
            if (period != 3 && x.date.compareTo(from) < 0) carry += k;
        }
        if (act != null) for (Tx x : Store.moves) {
            long k = Dompet.flow(x, act);
            if (period != 2 || x.date.compareTo(ym + "-01") < 0) { bal += k; if (period == 3 || x.date.compareTo(from) >= 0) moved += k; }
            if (period != 3 && x.date.compareTo(from) < 0) carry += k;
        }
        LinearLayout c = Ui.col(a);
        c.setBackground(new Back());
        Ui.pad(c, 18, 10, 10, 16);

        LinearLayout top = Ui.row(a);
        Ui.grow(top, act == null ? t("Total saldo", 13, muted, false) : Ui.one(t(act.size() == 1 ? "Saldo " + Dompet.name(act.get(0)) : "Total " + act.size() + " dompet", 13, muted, false)), 0);
        LinearLayout per = Ui.row(a);
        per.setBackground(Ui.tapLine(0, 100, border2));
        Ui.pad(per, 12, 0, 8, 0);
        per.addView(t(PERIOD[period], 12.5f, sub, true));
        ImageView down = new ImageView(a);
        down.setImageDrawable(new Icon("chevron-right", sub, Ui.dp(14), 2f));
        down.setRotation(90);
        Ui.add(per, down, 14, 14, 0, 4, 0, 0, 0);
        per.setContentDescription("Periode: " + PERIOD[period]);
        Ui.press(per, () -> Sheet.choose(a, "Periode saldo", PERIOD, period, k -> { period = k; changed.run(); }));
        Ui.add(top, per, Ui.W, 32, 0, 8, 0, 0, 0);
        ImageView eye = new ImageView(a);
        eye.setImageDrawable(new Icon(hide ? "eye-off" : "eye", sub, Ui.dp(21), 1.75f));
        eye.setScaleType(ImageView.ScaleType.CENTER);
        eye.setBackground(Ui.tap(0, 12));
        eye.setContentDescription(hide ? "Tampilkan saldo" : "Sembunyikan saldo");
        Ui.press(eye, () -> { Store.setFlag("hide", !hide); changed.run(); });
        Ui.add(top, eye, 40, 40, 0, 2, 0, 0, 0);
        c.addView(top);

        TextView amount = t(Fmt.signed(bal), 28, text, true);
        amount.setLetterSpacing(-.025f);
        blur(amount, hide, 14);
        Ui.add(c, amount, Ui.M, Ui.W, 0, 0, 0, 8, 0);

        extra(c, "Termasuk sisa sebelumnya ", carry, hide);
        extra(c, moved > 0 ? "Pindahan dari dompet lain " : "Dipindah ke dompet lain ", moved, hide);

        LinearLayout two = Ui.row(a);
        Ui.grow(two, stat("arrow-down-left", "Pemasukan", Fmt.rp(v[0]), green, hide), 0);
        Ui.grow(two, stat("arrow-up-right", "Pengeluaran", Fmt.rp(v[1]), red, hide), 10);
        Ui.add(c, two, Ui.M, Ui.W, 0, 0, 10, 8, 0);
        return c;
    }

    private void extra(LinearLayout c, String label, long v, boolean hide) {
        if (v == 0) return;
        LinearLayout r = Ui.row(a);
        r.addView(t(label, 12.5f, muted, false));
        TextView n = t(Fmt.signed(v), 12.5f, sub, true);
        blur(n, hide, 5);
        Ui.grow(r, n, 0);
        Ui.add(c, r, Ui.M, Ui.W, 0, 0, 4, 8, 0);
    }
    /** Panah dan nominal dalam satu baris; warnanya sudah membedakan masuk dan keluar. */
    private LinearLayout stat(String icon, String label, String v, int color, boolean hide) {
        LinearLayout l = Ui.row(a);
        ImageView i = new ImageView(a);
        i.setImageDrawable(new Icon(icon, color, Ui.dp(16), 2f));
        i.setContentDescription(label);
        Ui.add(l, i, 16, 16, 0, 0, 0, 5, 0);
        TextView n = t(v, 14.5f, color, true);
        blur(n, hide, 6);
        Ui.grow(l, n, 0);
        return l;
    }
    /** Nominal disamarkan seperti di situs, dan tidak dibacakan pembaca layar. */
    private static void blur(TextView v, boolean on, int r) {
        if (!on) return;
        v.setRenderEffect(RenderEffect.createBlurEffect(Ui.dp(r), Ui.dp(r), Shader.TileMode.DECAL));
        v.setContentDescription("Disembunyikan");
    }

    /** Permukaan kartu dengan cahaya tipis dari pojok kanan atas. */
    private final class Back extends Drawable {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF r = new RectF();
        @Override public void draw(Canvas c) {
            float k = Ui.dp(22), w = Ui.dp(1);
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
