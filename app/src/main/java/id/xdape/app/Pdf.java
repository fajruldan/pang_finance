package id.xdape.app;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.zip.Deflater;
import java.util.zip.DeflaterOutputStream;

/** Penulis PDF kecil dengan huruf Helvetica bawaan PDF, sama seperti yang dipakai situs. Koordinat dari kiri atas, satuan pt. */
final class Pdf {
    // lebar huruf (per 1000) untuk kode 32 sampai 255
    private static final int[] NORMAL = parse(
            "278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556," +
            "1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556," +
            "333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,350," +
            "556,350,222,556,333,1000,556,556,333,1000,667,333,1000,350,611,350,350,222,222,333,333,350,556,1000,333,1000,500,333,944,350,500,667," +
            "278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611," +
            "667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611," +
            "556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500"), BOLD = parse(
            "278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611," +
            "975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556," +
            "333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,350," +
            "556,350,278,556,500,1000,556,556,333,1000,667,333,1000,350,611,350,350,278,278,500,500,350,556,1000,333,1000,556,333,944,350,500,667," +
            "278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611," +
            "722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611," +
            "556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556");
    private static int[] parse(String s) {
        String[] p = s.split(",");
        int[] r = new int[p.length];
        for (int i = 0; i < r.length; i++) r[i] = Integer.parseInt(p[i]);
        return r;
    }

    final int w, h;
    private final ArrayList<StringBuilder> pages = new ArrayList<>();
    private StringBuilder c;
    private float size = 10;
    private boolean bold;
    private int color;
    Pdf(int w, int h) { this.w = w; this.h = h; add(); }

    void add() { c = new StringBuilder(8192); pages.add(c); }
    int count() { return pages.size(); }
    void page(int i) { c = pages.get(i); }

    private static String n(double v) {
        String s = String.format(Locale.US, "%.3f", v);
        int e = s.length();
        while (s.charAt(e - 1) == '0') e--;
        if (s.charAt(e - 1) == '.') e--;
        s = s.substring(0, e);
        return s.equals("-0") ? "0" : s;
    }
    private static String rgb(int k) { return n(((k >> 16) & 255) / 255.0) + " " + n(((k >> 8) & 255) / 255.0) + " " + n((k & 255) / 255.0); }

    void font(float size, int color, boolean bold) { this.size = size; this.color = color; this.bold = bold; }
    void size(float s) { size = s; }
    /** Lebar teks Arial untuk ukuran huruf 1. Emoji dan huruf di luar tabel dikira-kira. */
    static double arial(String s, boolean bold) {
        int[] t = bold ? BOLD : NORMAL;
        long u = 0;
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            int k = c == '\n' ? 0 : c - 32;
            u += k >= 0 && k < t.length ? t[k] : Character.isSurrogate(c) ? 625 : c == 0xfe0f || c == 0x200d ? 0 : 556;
        }
        return u / 1000.0;
    }
    float width(String s) {
        int[] t = bold ? BOLD : NORMAL;
        long u = 0;
        for (int i = 0; i < s.length(); i++) { int k = s.charAt(i) - 32; if (k >= 0 && k < t.length) u += t[k]; }
        return u * size / 1000f;
    }
    /** align: 0 kiri, 1 tengah, 2 kanan */
    void text(String s, float x, float y, int align) {
        if (align > 0) x -= width(s) / (align == 1 ? 2 : 1);
        c.append("BT /F").append(bold ? 2 : 1).append(' ').append(n(size)).append(" Tf ").append(rgb(color)).append(" rg ").append(n(x)).append(' ').append(n(h - y)).append(" Td (");
        for (int i = 0; i < s.length(); i++) {
            char k = s.charAt(i);
            if (k == '(' || k == ')' || k == '\\') c.append('\\');
            c.append(k < 32 || k > 255 ? ' ' : k);
        }
        c.append(") Tj ET\n");
    }
    /** Pecah menjadi beberapa baris selebar max. */
    List<String> wrap(String s, float max) {
        ArrayList<String> out = new ArrayList<>();
        String line = "";
        for (String word : s.split(" ")) {
            String t = line.length() == 0 ? word : line + " " + word;
            if (width(t) <= max) { line = t; continue; }
            if (line.length() > 0) out.add(line);
            while (width(word) > max && word.length() > 1) {
                int k = word.length() - 1;
                while (k > 1 && width(word.substring(0, k)) > max) k--;
                out.add(word.substring(0, k));
                word = word.substring(k);
            }
            line = word;
        }
        out.add(line);
        return out;
    }

    void box(double x, double y, double bw, double bh, int color, double r) {
        c.append(rgb(color)).append(" rg ");
        if (r <= 0) c.append(n(x)).append(' ').append(n(h - y - bh)).append(' ').append(n(bw)).append(' ').append(n(bh)).append(" re f\n");
        else { round(x, y, bw, bh, r); c.append("f\n"); }
    }
    void card(double x, double y, double bw, double bh, double r, int fill, int edge, double lw) {
        c.append(rgb(fill)).append(" rg ").append(rgb(edge)).append(" RG ").append(n(lw)).append(" w ");
        round(x, y, bw, bh, r);
        c.append("B\n");
    }
    private void pt(double x, double y) { c.append(n(x)).append(' ').append(n(h - y)).append(' '); }
    private void round(double x, double y, double bw, double bh, double r) {
        double k = r * .4477, X = x + bw, Y = y + bh;
        pt(x + r, y); c.append("m ");
        pt(X - r, y); c.append("l "); pt(X - k, y); pt(X, y + k); pt(X, y + r); c.append("c ");
        pt(X, Y - r); c.append("l "); pt(X, Y - k); pt(X - k, Y); pt(X - r, Y); c.append("c ");
        pt(x + r, Y); c.append("l "); pt(x + k, Y); pt(x, Y - k); pt(x, Y - r); c.append("c ");
        pt(x, y + r); c.append("l "); pt(x, y + k); pt(x + k, y); pt(x + r, y); c.append("c h ");
    }
    void polygon(double[] xy, int color) {
        c.append(rgb(color)).append(" rg ");
        for (int i = 0; i < xy.length; i += 2) { pt(xy[i], xy[i + 1]); c.append(i == 0 ? "m " : "l "); }
        c.append("h f\n");
    }

    void write(OutputStream out) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        ArrayList<Integer> at = new ArrayList<>();
        int np = pages.size();
        put(o, "%PDF-1.4\n");
        StringBuilder kids = new StringBuilder();
        for (int i = 0; i < np; i++) kids.append(5 + i * 2).append(" 0 R ");
        obj(o, at, "<</Type/Catalog/Pages 2 0 R>>");
        obj(o, at, "<</Type/Pages/Count " + np + "/Kids[" + kids + "]>>");
        obj(o, at, "<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>");
        obj(o, at, "<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>");
        for (int i = 0; i < np; i++) {
            obj(o, at, "<</Type/Page/Parent 2 0 R/MediaBox[0 0 " + w + " " + h + "]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>/Contents " + (6 + i * 2) + " 0 R>>");
            ByteArrayOutputStream z = new ByteArrayOutputStream();
            DeflaterOutputStream d = new DeflaterOutputStream(z, new Deflater(9));
            d.write(pages.get(i).toString().getBytes("ISO-8859-1"));
            d.finish();
            at.add(o.size());
            put(o, at.size() + " 0 obj\n<</Length " + z.size() + "/Filter/FlateDecode>>stream\n");
            z.writeTo(o);
            put(o, "\nendstream\nendobj\n");
        }
        int x = o.size();
        put(o, "xref\n0 " + (at.size() + 1) + "\n0000000000 65535 f \n");
        for (int a : at) put(o, String.format(Locale.US, "%010d 00000 n \n", a));
        put(o, "trailer\n<</Size " + (at.size() + 1) + "/Root 1 0 R>>\nstartxref\n" + x + "\n%%EOF\n");
        o.writeTo(out);
    }
    private static void put(ByteArrayOutputStream o, String s) throws IOException { o.write(s.getBytes("ISO-8859-1")); }
    private static void obj(ByteArrayOutputStream o, ArrayList<Integer> at, String s) throws IOException { at.add(o.size()); put(o, at.size() + " 0 obj\n" + s + "\nendobj\n"); }
}
