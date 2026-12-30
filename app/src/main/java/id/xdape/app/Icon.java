package id.xdape.app;

import android.graphics.Canvas;
import android.graphics.ColorFilter;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PixelFormat;
import android.graphics.drawable.Drawable;

import java.util.HashMap;

/** Ikon garis yang tajam di semua ukuran layar tanpa berkas gambar. */
final class Icon extends Drawable {
    private static final HashMap<String, Path> CACHE = new HashMap<>();
    private final Path path;
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final int size;

    Icon(String name, int color, int size) { this(name, color, size, 2f); }
    Icon(String name, int color, int size, float line) {
        path = get(name);
        this.size = size;
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(name.equals("x") ? line : line * .74f);           // garis halus; tombol X tetap tebal
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setStrokeJoin(Paint.Join.ROUND);
        p.setColor(color);
    }
    void color(int c) { p.setColor(c); invalidateSelf(); }

    static Path get(String name) {
        Path q = CACHE.get(name);
        if (q == null) { q = parse(IconData.D.get(name)); CACHE.put(name, q); }
        return q;
    }
    private static Path parse(String s) {
        Path q = new Path();
        if (s == null) return q;
        float[] v = new float[6];
        int i = 0, n = s.length();
        while (i < n) {
            char c = s.charAt(i++);
            int k = 0;
            while (i < n && s.charAt(i) < 'A') {
                int j = i;
                while (j < n && s.charAt(j) != ' ' && s.charAt(j) < 'A') j++;
                v[k++] = Float.parseFloat(s.substring(i, j));
                i = j < n && s.charAt(j) == ' ' ? j + 1 : j;
            }
            if (c == 'M') q.moveTo(v[0], v[1]);
            else if (c == 'L') q.lineTo(v[0], v[1]);
            else if (c == 'C') q.cubicTo(v[0], v[1], v[2], v[3], v[4], v[5]);
            else if (c == 'Q') q.quadTo(v[0], v[1], v[2], v[3]);
            else if (c == 'Z') q.close();
        }
        return q;
    }

    static void draw(Canvas c, String name, float cx, float cy, float size, Paint p) {
        c.save();
        c.translate(cx - size / 2, cy - size / 2);
        c.scale(size / 24f, size / 24f);
        c.drawPath(get(name), p);
        c.restore();
    }
    @Override public void draw(Canvas c) {
        c.save();
        c.translate(getBounds().left, getBounds().top);
        c.scale(getBounds().width() / 24f, getBounds().height() / 24f);
        c.drawPath(path, p);
        c.restore();
    }
    @Override public int getIntrinsicWidth() { return size; }
    @Override public int getIntrinsicHeight() { return size; }
    @Override public void setAlpha(int a) { p.setAlpha(a); }
    @Override public void setColorFilter(ColorFilter f) { p.setColorFilter(f); }
    @Override public int getOpacity() { return PixelFormat.TRANSLUCENT; }
}
