package id.xdape.app;

import android.content.Context;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.content.res.ColorStateList;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.animation.Interpolator;
import android.view.animation.PathInterpolator;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Warna, huruf, dan pabrik komponen kecil. */
final class Ui {
    static final int M = ViewGroup.LayoutParams.MATCH_PARENT, W = ViewGroup.LayoutParams.WRAP_CONTENT;
    // warna uang kertas dari logo: tetap sama di terang maupun gelap
    static final int NOTE = 0xff7de953, NOTE_IN = 0xffa9f98d, INK = 0xff0d1b08;

    static boolean dark;
    static int bg, sheet, surface, raised, line, text, sub, muted, green, red, amber, greenBg, redBg, amberBg;
    static float density = 1, scale = 1;
    private static Typeface f5, f7, f8;
    static final Interpolator OUT = new PathInterpolator(.2f, .8f, .2f, 1f);

    static void init(Context c) {
        density = c.getResources().getDisplayMetrics().density;
        scale = Math.min(1.2f, Math.max(.9f, c.getResources().getConfiguration().fontScale));      // ikut ukuran huruf HP, dibatasi supaya tata letak tetap utuh
        if (f5 == null) {
            f5 = Typeface.createFromAsset(c.getAssets(), "fonts/medium.ttf");
            f7 = Typeface.createFromAsset(c.getAssets(), "fonts/bold.ttf");
            f8 = Typeface.createFromAsset(c.getAssets(), "fonts/extrabold.ttf");
        }
        int t = App.prefs().getInt("theme", 0);          // 0 ikut HP, 1 terang, 2 gelap
        int night = c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        dark = t == 2 || (t == 0 && night == Configuration.UI_MODE_NIGHT_YES);
        if (dark) {
            // AMOLED: latar hitam pekat (piksel mati), permukaan hampir hitam dengan rona hijau
            bg = 0xff000000; sheet = 0xff070a06; surface = 0xff0f150d; raised = 0xff1a2417; line = 0xff223020;
            text = 0xfff2f7ef; sub = 0xffb3c0ad; muted = 0xff84927e;
            green = 0xff7de953; red = 0xffff5f57; amber = 0xffffc857;
            greenBg = 0xff143010; redBg = 0xff33150f; amberBg = 0xff2e210a;
        } else {
            bg = sheet = 0xfff2f6ef; surface = 0xffffffff; raised = 0xffe8eee4; line = 0xffdde5d8;
            text = 0xff10190d; sub = 0xff4a5846; muted = 0xff66745f;
            green = 0xff1d7a26; red = 0xffc62f26; amber = 0xff925a00;
            greenBg = 0xffddf7d0; redBg = 0xfffde4e1; amberBg = 0xfffdefcf;
        }
    }

    static int dp(float v) { return Math.round(v * density); }
    static Typeface font(int w) { return w >= 8 ? f8 : w >= 7 ? f7 : f5; }
    static int alpha(int c, float a) { return (c & 0xffffff) | (Math.round(255 * a) << 24); }

    // ── teks ──
    /** Satu baris yang mengecil kalau sempit; dipakai untuk angka uang dan label tombol. */
    static TextView fit(Context c, CharSequence s, float sp, int color, int weight) {
        Fit t = new Fit(c);
        style(t, s, sp, color, weight);
        t.want(sp * density * scale);
        return one(t);
    }
    static TextView text(Context c, CharSequence s, float sp, int color, int weight) {
        TextView t = new TextView(c);
        style(t, s, sp, color, weight);
        return t;
    }
    private static void style(TextView t, CharSequence s, float sp, int color, int weight) {
        t.setText(s);
        size(t, sp);
        t.setTextColor(color);
        t.setTypeface(font(weight));
        t.setFontFeatureSettings("tnum");
        t.setIncludeFontPadding(false);
    }
    static void size(TextView t, float sp) { t.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, sp * density * scale); }
    static TextView one(TextView t) { t.setSingleLine(true); t.setEllipsize(TextUtils.TruncateAt.END); return t; }
    static TextView center(TextView t) { t.setGravity(Gravity.CENTER); return t; }
    static TextView lines(TextView t) { t.setLineSpacing(0, 1.35f); return t; }

    // ── tata letak ──
    static LinearLayout col(Context c) { LinearLayout l = new LinearLayout(c); l.setOrientation(LinearLayout.VERTICAL); return l; }
    static LinearLayout row(Context c) { LinearLayout l = new LinearLayout(c); l.setOrientation(LinearLayout.HORIZONTAL); l.setGravity(Gravity.CENTER_VERTICAL); return l; }
    /** Tambah anak dengan ukuran dp (atau M / W) dan jarak kiri, atas, kanan, bawah dalam dp. */
    static <T extends View> T add(LinearLayout p, T v, int w, int h, float weight, int l, int t, int r, int b) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(w > 0 ? dp(w) : w, h > 0 ? dp(h) : h, weight);
        lp.setMargins(dp(l), dp(t), dp(r), dp(b));
        p.addView(v, lp);
        return v;
    }
    static <T extends View> T add(LinearLayout p, T v, int top) { return add(p, v, M, W, 0, 0, top, 0, 0); }
    static <T extends View> T grow(LinearLayout p, T v, int left) { return add(p, v, 0, W, 1, left, 0, 0, 0); }
    static FrameLayout.LayoutParams fl(int w, int h, int gravity) { return new FrameLayout.LayoutParams(w > 0 ? dp(w) : w, h > 0 ? dp(h) : h, gravity); }
    static void pad(View v, int l, int t, int r, int b) { v.setPadding(dp(l), dp(t), dp(r), dp(b)); }

    // ── latar ──
    static GradientDrawable box(int color, float r) { GradientDrawable g = new GradientDrawable(); g.setColor(color); g.setCornerRadius(dp(r)); return g; }
    static GradientDrawable box(int color, float r, int stroke) { GradientDrawable g = box(color, r); g.setStroke(dp(1), stroke); return g; }
    static Drawable tap(int color, float r) {
        return new RippleDrawable(ColorStateList.valueOf(alpha(dark ? Color.WHITE : INK, .12f)), Color.alpha(color) == 0 ? null : box(color, r), box(Color.WHITE, r));
    }
    /** Sama seperti tap, dengan garis tepi. */
    static Drawable tapLine(int color, float r, int stroke) { return new RippleDrawable(ColorStateList.valueOf(alpha(dark ? Color.WHITE : INK, .12f)), box(color, r, stroke), box(Color.WHITE, r)); }
    static LinearLayout card(Context c) { LinearLayout l = col(c); l.setBackground(box(surface, 22)); pad(l, 18, 18, 18, 18); return l; }

    // ── sentuhan: mengecil sedikit saat ditekan ──
    static void press(final View v, final Runnable r) {
        v.setOnTouchListener((x, e) -> {
            int a = e.getActionMasked();
            if (a == MotionEvent.ACTION_DOWN) x.animate().scaleX(.97f).scaleY(.97f).setDuration(90).start();
            else if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) x.animate().scaleX(1).scaleY(1).setDuration(180).setInterpolator(OUT).start();
            return false;
        });
        v.setOnClickListener(x -> r.run());
    }

    // ── ikon ──
    static ImageView icon(Context c, String name, int color, int size) {
        ImageView i = new ImageView(c);
        i.setImageDrawable(new Icon(name, color, dp(size)));
        i.setScaleType(ImageView.ScaleType.CENTER);
        return i;
    }
    static ImageView iconBtn(Context c, String name, int color, String label, Runnable r) {
        ImageView i = icon(c, name, color, 22);
        i.setBackground(tap(Color.TRANSPARENT, 22));
        i.setContentDescription(label);
        press(i, r);
        return i;
    }
    /** Emoji kategori di atas lingkaran warna kategorinya. */
    static TextView emoji(Context c, String e, int color, int size) {
        TextView t = center(text(c, e, size * .44f, text, 5));
        t.setBackground(box(alpha(color, dark ? .22f : .20f), size * .36f));
        return t;
    }

    // ── tombol ──
    static TextView btn(Context c, String s, boolean primary, Runnable r) {
        TextView t = center(fit(c, s, 15.5f, primary ? INK : text, 7));
        t.setBackground(tap(primary ? NOTE : raised, 17));
        t.setMinHeight(dp(54));
        pad(t, 12, 0, 12, 0);
        press(t, r);
        return t;
    }
    static TextView danger(Context c, String s, Runnable r) {
        TextView t = btn(c, s, false, r);
        t.setTextColor(red);
        t.setBackground(tap(redBg, 17));
        return t;
    }
    static TextView chip(Context c, String s, boolean on, Runnable r) {
        TextView t = center(fit(c, s, 13.5f, on ? INK : sub, 7));
        t.setBackground(tap(on ? NOTE : raised, 19));
        t.setMinHeight(dp(38));
        pad(t, 13, 0, 13, 0);
        press(t, r);
        return t;
    }
    static Drawable none() { return new ColorDrawable(Color.TRANSPARENT); }

    static View empty(Context c, String icon, String title, String body) {
        LinearLayout l = col(c);
        l.setGravity(Gravity.CENTER_HORIZONTAL);
        pad(l, 24, 36, 24, 36);
        ImageView i = icon(c, icon, green, 30);
        i.setBackground(box(greenBg, 24));
        add(l, i, 68, 68, 0, 0, 0, 0, 0);
        add(l, center(text(c, title, 16.5f, text, 7)), 16);
        add(l, center(lines(text(c, body, 13.5f, muted, 5))), 6);
        return l;
    }
    private Ui() {}
}
