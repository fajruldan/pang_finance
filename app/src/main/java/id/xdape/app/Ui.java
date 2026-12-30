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
    /** Warna tombol di atas warna utama. */
    static final int INK = 0xffffffff;
    static Tema.Set tema;                                // susunan warna yang sedang dipakai

    static boolean dark;
    /** bg layar, surface kolom dan kartu, raised alas pilihan, link teks yang bisa ditekan, NOTE warna utama. green dan red hanya untuk uang masuk, uang keluar, berhasil, dan bahaya. */
    static int bg, sheet, surface, raised, line, text, sub, muted, link, NOTE, green, red, amber, greenBg, redBg, amberBg;
    static float density = 1, scale = 1;
    private static Typeface f5, f7, f8, f9;
    static final Interpolator OUT = new PathInterpolator(.2f, .8f, .2f, 1f);

    static void init(Context c) {
        density = c.getResources().getDisplayMetrics().density;
        scale = Math.min(1.2f, Math.max(.9f, c.getResources().getConfiguration().fontScale));      // ikut ukuran huruf HP, dibatasi supaya tata letak tetap utuh
        if (f5 == null) {
            f5 = Typeface.createFromAsset(c.getAssets(), "fonts/medium.ttf");
            f7 = Typeface.createFromAsset(c.getAssets(), "fonts/bold.ttf");
            f8 = Typeface.createFromAsset(c.getAssets(), "fonts/extrabold.ttf");
            f9 = Typeface.createFromAsset(c.getAssets(), "fonts/angka.ttf");
        }
        int t = App.prefs().getInt("theme", 0);          // 0 ikut HP, 1 terang, 2 gelap
        int night = c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        dark = t == 2 || (t == 0 && night == Configuration.UI_MODE_NIGHT_YES);
        Tema.load();
        set(Tema.warna, dark);
    }
    static void set(int warna, boolean d) {
        dark = d;
        Tema.Set t = tema = new Tema.Set(warna, d);
        bg = t.surf; sheet = t.sheet; surface = t.field; raised = t.tint; line = t.line;
        text = t.ink; sub = muted = t.sub; link = t.link; NOTE = t.a;
        green = t.green; red = t.red; amber = t.amber;
        greenBg = d ? 0xff0c2b1b : 0xffdff5e8; redBg = d ? 0xff34140f : 0xfffde5e2; amberBg = d ? 0xff2e210a : 0xfffdefcf;
    }

    static int dp(float v) { return Math.round(v * density); }
    /** 5 biasa, 7 sedang, 8 judul, 9 angka uang yang utama. */
    static Typeface font(int w) { return w >= 9 ? f9 : w >= 8 ? f8 : w >= 7 ? f7 : f5; }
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
        return new RippleDrawable(ColorStateList.valueOf(alpha(dark ? Color.WHITE : text, .12f)), Color.alpha(color) == 0 ? null : box(color, r), box(Color.WHITE, r));
    }
    /** Sama seperti tap, dengan garis tepi. */
    static Drawable tapLine(int color, float r, int stroke) { return new RippleDrawable(ColorStateList.valueOf(alpha(dark ? Color.WHITE : text, .12f)), box(color, r, stroke), box(Color.WHITE, r)); }
    static LinearLayout card(Context c) { LinearLayout l = col(c); l.setBackground(box(surface, 28)); pad(l, 18, 18, 18, 18); return l; }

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
        t.setBackground(box(alpha(color, dark ? .22f : .20f), size * .33f));
        return t;
    }
    /** Ikon garis di atas kotak berwarna, menurut gaya ikon yang dipilih. */
    static ImageView badge(Context c, String name, int color, int key, int size) {
        int[] k = Tema.badge(color, key, Tema.ikon, dark, NOTE);
        ImageView i = new ImageView(c);
        i.setImageDrawable(new Icon(name, k[1], dp(size * .57f), 2.2f));
        i.setScaleType(ImageView.ScaleType.CENTER);
        i.setBackground(box(k[0], size * .33f));
        return i;
    }

    // ── tombol ──
    static TextView btn(Context c, String s, boolean primary, Runnable r) {
        TextView t = center(fit(c, s, 17, primary ? INK : text, 8));
        t.setBackground(tap(primary ? NOTE : raised, 28));
        t.setMinHeight(dp(56));
        pad(t, 12, 0, 12, 0);
        press(t, r);
        return t;
    }
    static TextView danger(Context c, String s, Runnable r) {
        TextView t = btn(c, s, false, r);
        t.setTextColor(red);
        t.setBackground(tap(redBg, 28));
        return t;
    }
    static TextView chip(Context c, String s, boolean on, Runnable r) {
        TextView t = center(fit(c, s, 15, on ? INK : text, 7));
        t.setBackground(tap(on ? NOTE : raised, 21));
        t.setMinHeight(dp(42));
        pad(t, 16, 0, 16, 0);
        press(t, r);
        return t;
    }
    static Drawable none() { return new ColorDrawable(Color.TRANSPARENT); }

    static View empty(Context c, String icon, String title, String body) {
        LinearLayout l = col(c);
        l.setGravity(Gravity.CENTER_HORIZONTAL);
        pad(l, 24, 36, 24, 36);
        ImageView i = icon(c, icon, link, 30);
        i.setBackground(box(raised, 24));
        add(l, i, 68, 68, 0, 0, 0, 0, 0);
        add(l, center(text(c, title, 18, text, 8)), 16);
        add(l, center(lines(text(c, body, 15, muted, 5))), 6);
        return l;
    }
    private Ui() {}
}
