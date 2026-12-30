package id.xdape.app;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Typeface;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/**
 * Laporan Excel, sama dengan hasil export situs: lembar Rekap (ringkasan, tabel kategori, dua grafik) dan lembar Transaksi.
 * Patokannya doExportCSV() di app.js. Kalau di sana berubah, samakan di sini.
 */
final class Xlsx {
    private static final String HEAD = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n",
            MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
            PKG = "http://schemas.openxmlformats.org/package/2006/", FMT = "application/vnd.openxmlformats-officedocument.";
    private static final int NAVY = 0xff1a1a2e, WHITE = 0xffffffff, RED = 0xffdc2626, GREEN = 0xff15803d, GRAY = 0xff6b7280;
    private static final int[] SPARE = {0xfff87171, 0xfffb923c, 0xfffacc15, 0xff34d399, 0xfff472b6, 0xff38bdf8, 0xff6366f1, 0xffa78bfa, 0xffe879f9};

    static void write(OutputStream o, List<Tx> l, String label) throws IOException { new Xlsx().build(o, l, label); }

    // ── bagian file ──
    private final LinkedHashMap<String, Integer> fonts = new LinkedHashMap<>(), fills = new LinkedHashMap<>(), xfs = new LinkedHashMap<>(), words = new LinkedHashMap<>();
    private int wordCount;

    private static int id(LinkedHashMap<String, Integer> m, String k) {
        Integer i = m.get(k);
        if (i == null) { i = m.size(); m.put(k, i); }
        return i;
    }
    private static String hex(int c) { return String.format(Locale.US, "%08X", c); }
    static String x(String s) {
        StringBuilder b = new StringBuilder(s.length() + 8);
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '&') b.append("&amp;"); else if (c == '<') b.append("&lt;"); else if (c == '>') b.append("&gt;"); else if (c == '"') b.append("&quot;");
            else if (c >= 32 || c == '\n' || c == '\t') b.append(c);
        }
        return b.toString();
    }
    /** Nomor gaya sel. fill 0 = tanpa warna latar, color 0 = tanpa warna huruf, num: 0 umum, 1 "0", 3 "#,##0", 9 "0%". */
    private int style(int size, boolean bold, int color, int fill, boolean border, int num, String align, boolean wrap, int indent) {
        int f = id(fonts, "<font>" + (bold ? "<b/>" : "") + (color == 0 ? "" : "<color rgb=\"" + hex(color) + "\"/>") + "<sz val=\"" + size + "\"/><name val=\"Arial\"/></font>");
        int b = fill == 0 ? 0 : id(fills, "<fill><patternFill patternType=\"solid\"><fgColor rgb=\"" + hex(fill) + "\"/></patternFill></fill>");
        return id(xfs, "<xf numFmtId=\"" + num + "\" fontId=\"" + f + "\" fillId=\"" + b + "\" borderId=\"" + (border ? 1 : 0) + "\" xfId=\"0\"" + (num > 0 ? " applyNumberFormat=\"1\"" : "") + " applyFont=\"1\"" + (b > 0 ? " applyFill=\"1\"" : "") + (border ? " applyBorder=\"1\"" : "")
                + " applyAlignment=\"1\"><alignment horizontal=\"" + align + "\" vertical=\"center\"" + (wrap ? " wrapText=\"1\"" : "") + (indent > 0 ? " indent=\"" + indent + "\"" : "") + "/></xf>");
    }
    private String t(String ref, int st, String s) { wordCount++; return "<c r=\"" + ref + "\" s=\"" + st + "\" t=\"s\"><v>" + id(words, s) + "</v></c>"; }
    private static String n(String ref, int st, Object v) { return "<c r=\"" + ref + "\" s=\"" + st + "\"><v>" + v + "</v></c>"; }
    private static String e(String ref, int st) { return "<c r=\"" + ref + "\" s=\"" + st + "\"/>"; }
    private static String h(double v) { return v == Math.rint(v) ? "" + (long) v : "" + v; }
    private static String row(int r, double ht) { return "<row r=\"" + r + "\" ht=\"" + h(ht) + "\" customHeight=\"1\">"; }
    /** Lebar 9 dianggap lebar bawaan dan tidak ditulis, sama seperti pustaka Excel di situs. */
    private static String cols(int... w) {
        StringBuilder b = new StringBuilder("<cols>");
        for (int i = 0; i < w.length; i++) if (w[i] != 9) b.append("<col min=\"").append(i + 1).append("\" max=\"").append(i + 1).append("\" width=\"").append(w[i]).append("\" customWidth=\"1\"/>");
        return b.append("</cols>").toString();
    }

    private void build(OutputStream out, List<Tx> src, String label) throws IOException {
        fonts.put("<font><color theme=\"1\"/><family val=\"2\"/><sz val=\"11\"/><name val=\"Calibri\"/></font>", 0);
        fills.put("<fill><patternFill patternType=\"none\"/></fill>", 0);
        fills.put("<fill><patternFill patternType=\"gray125\"/></fill>", 1);
        xfs.put("<xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\"/>", 0);

        ArrayList<Tx> l = new ArrayList<>(src);
        Collections.sort(l, (a, b) -> b.date.compareTo(a.date));
        long inc = 0, exp = 0;
        LinkedHashMap<String, Long> by = new LinkedHashMap<>();
        for (Tx t : l) {
            if (t.income) { inc += t.amount; continue; }
            exp += t.amount;
            Long was = by.get(t.cat);
            by.put(t.cat, (was == null ? 0 : was) + t.amount);
        }
        ArrayList<Map.Entry<String, Long>> cats = new ArrayList<>(by.entrySet());
        Collections.sort(cats, (a, b) -> Long.compare(b.getValue(), a.getValue()));

        // gambar grafik, ditumpuk di kanan tabel dengan jarak 12 piksel
        double[] ht = new double[9 + cats.size()];
        double[] fixed = {36, 18, 10, 26, 26, 26, 26, 12, 22};
        for (int i = 0; i < ht.length; i++) ht[i] = i < 9 ? fixed[i] : 20;
        ArrayList<byte[]> pics = new ArrayList<>();
        StringBuilder anchors = new StringBuilder(), rels = new StringBuilder();
        int topPx = 0;
        for (int k = 0; k < 2; k++) {
            if (k == 0 ? cats.isEmpty() : inc == 0 && exp == 0) continue;
            Card c = k == 0 ? donut(cats, exp) : inOut(inc, exp);
            pics.add(c.png());
            int r = 0;
            double off = topPx;
            while (true) { double rh = (r < ht.length ? ht[r] : 15) * 4 / 3; if (off < rh) break; off -= rh; r++; }
            int no = pics.size();
            anchors.append("<xdr:oneCellAnchor editAs=\"oneCell\"><xdr:from><xdr:col>5</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>").append(r).append("</xdr:row><xdr:rowOff>").append(Math.round(off * 9525))
                   .append("</xdr:rowOff></xdr:from><xdr:ext cx=\"").append(c.w * 9525).append("\" cy=\"").append(c.h * 9525).append("\"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id=\"").append(no).append("\" name=\"Picture ").append(no)
                   .append("\"/><xdr:cNvPicPr><a:picLocks noChangeAspect=\"1\"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r=\"" + REL + "\" r:embed=\"rId").append(no)
                   .append("\" cstate=\"print\"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x=\"0\" y=\"0\"/><a:ext cx=\"0\" cy=\"0\"/></a:xfrm><a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>");
            rels.append("<Relationship Id=\"rId").append(no).append("\" Type=\"" + REL + "/image\" Target=\"../media/image").append(no).append(".png\"/>");
            topPx += c.h + 12;
        }
        String one = recap(l.size(), inc, exp, cats, label, !pics.isEmpty()), two = list(l);

        // ── tulis zip ──
        ZipOutputStream z = new ZipOutputStream(out);
        String part = "<Override PartName=\"/", sheet = "spreadsheetml.worksheet+xml\"/>";
        put(z, "[Content_Types].xml", "<Types xmlns=\"" + PKG + "content-types\"><Default Extension=\"png\" ContentType=\"image/png\"/><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/>"
                + part + "xl/workbook.xml\" ContentType=\"" + FMT + "spreadsheetml.sheet.main+xml\"/>" + part + "xl/worksheets/sheet1.xml\" ContentType=\"" + FMT + sheet + part + "xl/worksheets/sheet2.xml\" ContentType=\"" + FMT + sheet
                + part + "xl/styles.xml\" ContentType=\"" + FMT + "spreadsheetml.styles+xml\"/>" + part + "xl/sharedStrings.xml\" ContentType=\"" + FMT + "spreadsheetml.sharedStrings+xml\"/>"
                + (pics.isEmpty() ? "" : part + "xl/drawings/drawing1.xml\" ContentType=\"" + FMT + "drawing+xml\"/>") + part + "docProps/core.xml\" ContentType=\"application/vnd.openxmlformats-package.core-properties+xml\"/></Types>");
        put(z, "_rels/.rels", "<Relationships xmlns=\"" + PKG + "relationships\"><Relationship Id=\"rId1\" Type=\"" + REL + "/officeDocument\" Target=\"xl/workbook.xml\"/><Relationship Id=\"rId2\" Type=\"" + PKG + "relationships/metadata/core-properties\" Target=\"docProps/core.xml\"/></Relationships>");
        SimpleDateFormat iso = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US);
        iso.setTimeZone(TimeZone.getTimeZone("UTC"));
        String now = iso.format(new Date());
        put(z, "docProps/core.xml", "<cp:coreProperties xmlns:cp=\"" + PKG + "metadata/core-properties\" xmlns:dc=\"http://purl.org/dc/elements/1.1/\" xmlns:dcterms=\"http://purl.org/dc/terms/\" xmlns:xsi=\"http://www.w3.org/2001/XMLSchema-instance\"><dc:creator>x-dape</dc:creator><dcterms:created xsi:type=\"dcterms:W3CDTF\">" + now + "</dcterms:created><dcterms:modified xsi:type=\"dcterms:W3CDTF\">" + now + "</dcterms:modified></cp:coreProperties>");
        put(z, "xl/workbook.xml", "<workbook xmlns=\"" + MAIN + "\" xmlns:r=\"" + REL + "\"><sheets><sheet sheetId=\"1\" name=\"Rekap\" r:id=\"rId1\"/><sheet sheetId=\"2\" name=\"Transaksi\" r:id=\"rId2\"/></sheets><definedNames><definedName name=\"_xlnm.Print_Titles\" localSheetId=\"1\">'Transaksi'!$1:$1</definedName></definedNames></workbook>".replace("Rekap", L.t("Rekap")).replace("Transaksi", L.t("Transaksi")));
        put(z, "xl/_rels/workbook.xml.rels", "<Relationships xmlns=\"" + PKG + "relationships\"><Relationship Id=\"rId1\" Type=\"" + REL + "/worksheet\" Target=\"worksheets/sheet1.xml\"/><Relationship Id=\"rId2\" Type=\"" + REL + "/worksheet\" Target=\"worksheets/sheet2.xml\"/><Relationship Id=\"rId3\" Type=\"" + REL + "/styles\" Target=\"styles.xml\"/><Relationship Id=\"rId4\" Type=\"" + REL + "/sharedStrings\" Target=\"sharedStrings.xml\"/></Relationships>");
        String edge = "";
        for (String s : new String[]{"left", "right", "top", "bottom"}) edge += "<" + s + " style=\"thin\"><color rgb=\"FFB8BEC8\"/></" + s + ">";
        put(z, "xl/styles.xml", "<styleSheet xmlns=\"" + MAIN + "\">" + all("fonts", fonts) + all("fills", fills) + "<borders count=\"2\"><border><left/><right/><top/><bottom/><diagonal/></border><border>" + edge + "<diagonal/></border></borders><cellStyleXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\"/></cellStyleXfs>"
                + all("cellXfs", xfs) + "<cellStyles count=\"1\"><cellStyle name=\"Normal\" xfId=\"0\" builtinId=\"0\"/></cellStyles></styleSheet>");
        StringBuilder w = new StringBuilder("<sst xmlns=\"" + MAIN + "\" count=\"").append(wordCount).append("\" uniqueCount=\"").append(words.size()).append("\">");
        for (String s : words.keySet()) w.append("<si><t xml:space=\"preserve\">").append(x(s)).append("</t></si>");
        put(z, "xl/sharedStrings.xml", w.append("</sst>").toString());
        put(z, "xl/worksheets/sheet1.xml", one);
        put(z, "xl/worksheets/sheet2.xml", two);
        if (!pics.isEmpty()) {
            put(z, "xl/worksheets/_rels/sheet1.xml.rels", "<Relationships xmlns=\"" + PKG + "relationships\"><Relationship Id=\"rId1\" Type=\"" + REL + "/drawing\" Target=\"../drawings/drawing1.xml\"/></Relationships>");
            put(z, "xl/drawings/drawing1.xml", "<xdr:wsDr xmlns:xdr=\"http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing\" xmlns:a=\"http://schemas.openxmlformats.org/drawingml/2006/main\">" + anchors + "</xdr:wsDr>");
            put(z, "xl/drawings/_rels/drawing1.xml.rels", "<Relationships xmlns=\"" + PKG + "relationships\">" + rels + "</Relationships>");
            for (int i = 0; i < pics.size(); i++) { z.putNextEntry(new ZipEntry("xl/media/image" + (i + 1) + ".png")); z.write(pics.get(i)); z.closeEntry(); }
        }
        z.finish();
    }
    private static void put(ZipOutputStream z, String name, String s) throws IOException { z.putNextEntry(new ZipEntry(name)); z.write((HEAD + s).getBytes("UTF-8")); z.closeEntry(); }
    private static String all(String tag, LinkedHashMap<String, Integer> m) {
        StringBuilder b = new StringBuilder("<" + tag + " count=\"" + m.size() + "\">");
        for (String s : m.keySet()) b.append(s);
        return b.append("</").append(tag).append(">").toString();
    }
    private static String open(boolean frozen) {
        return "<worksheet xmlns=\"" + MAIN + "\" xmlns:r=\"" + REL + "\"><sheetPr><pageSetUpPr fitToPage=\"1\"/></sheetPr><sheetViews><sheetView workbookViewId=\"0\" showGridLines=\"0\""
                + (frozen ? "><pane ySplit=\"1\" topLeftCell=\"A2\" activePane=\"bottomLeft\" state=\"frozen\"/><selection pane=\"bottomLeft\"/></sheetView>" : "/>") + "</sheetViews><sheetFormatPr defaultRowHeight=\"15\"/>";
    }
    private static final String PAGE = "<pageSetup paperSize=\"9\" orientation=\"landscape\" fitToWidth=\"1\" fitToHeight=\"0\"/>";

    // ── lembar Rekap ──
    private String recap(int count, long inc, long exp, List<Map.Entry<String, Long>> cats, String label, boolean pics) {
        StringBuilder s = new StringBuilder(open(false)).append(cols(3, 26, 18, 14, 3)).append("<sheetData>");
        int a = style(13, true, WHITE, NAVY, false, 0, "left", false, 1), b = style(9, false, GRAY, 0, false, 0, "left", false, 1);
        s.append(row(1, 36)).append(t("B1", a, L.t("x-dape \u2014 Laporan Keuangan (") + label + ")")).append(e("C1", a)).append(e("D1", a)).append("</row>");
        s.append(row(2, 18)).append(t("B2", b, L.t("Digenerate: ") + new SimpleDateFormat("d/M/yyyy, HH.mm.ss", Locale.US).format(new Date()))).append(e("C2", b)).append(e("D2", b)).append("</row>").append(row(3, 10)).append("</row>");
        boolean plus = inc - exp >= 0;
        Object[][] sum = {{L.t("Pemasukan"), inc, GREEN, 0xffd1fae5}, {L.t("Pengeluaran"), exp, RED, 0xfffee2e2}, {L.t("Selisih"), inc - exp, plus ? GREEN : RED, plus ? 0xffd1fae5 : 0xfffee2e2}, {L.t("Jml Transaksi"), count, 0xff1d4ed8, 0xffdbeafe}};
        for (int i = 0; i < 4; i++) {
            int r = 4 + i, c = (Integer) sum[i][2], bg = (Integer) sum[i][3], k = style(10, true, c, bg, true, 0, "left", false, 1);
            s.append(row(r, 26)).append(t("B" + r, k, (String) sum[i][0])).append(e("C" + r, k)).append(n("D" + r, style(11, true, c, bg, true, i < 3 ? 3 : 1, "right", false, 1), sum[i][1])).append("</row>");
        }
        s.append(row(8, 12)).append("</row>").append(row(9, 22));
        s.append(t("B9", style(10, true, WHITE, 0xff374151, true, 0, "left", false, 1), L.t("Kategori"))).append(t("C9", style(10, true, WHITE, 0xff374151, true, 0, "right", false, 1), L.t("Jumlah"))).append(t("D9", style(10, true, WHITE, 0xff374151, true, 0, "center", false, 0), "%")).append("</row>");
        for (int i = 0; i < cats.size(); i++) {
            int r = 10 + i, bg = i % 2 == 0 ? 0xfff9fafb : WHITE;
            long v = cats.get(i).getValue();
            s.append(row(r, 20)).append(t("B" + r, style(10, false, 0, bg, true, 0, "left", false, 1), Cats.full(cats.get(i).getKey()))).append(n("C" + r, style(10, true, RED, bg, true, 3, "right", false, 1), v))
             .append(n("D" + r, style(10, false, 0, bg, true, 9, "center", false, 0), exp > 0 ? v / (double) exp : 0)).append("</row>");
        }
        s.append("</sheetData><mergeCells count=\"6\"><mergeCell ref=\"B1:D1\"/><mergeCell ref=\"B2:D2\"/>");
        for (int r = 4; r < 8; r++) s.append("<mergeCell ref=\"B").append(r).append(":C").append(r).append("\"/>");
        return s.append("</mergeCells>").append(PAGE).append(pics ? "<drawing r:id=\"rId1\"/>" : "").append("</worksheet>").toString();
    }

    // ── lembar Transaksi ──
    private static final int CAT = 30;
    private String list(List<Tx> l) {
        double wide = 0;
        for (Tx t : l) wide = Math.max(wide, w(t.desc));
        int dw = Math.min(60, Math.max(38, (int) Math.ceil(wide / 7) + 5));          // kolom Keterangan mengikuti isi, 38 sampai 60
        StringBuilder s = new StringBuilder(open(true)).append(cols(14, 9, 15, dw, CAT, 18)).append("<sheetData>").append(row(1, 28));
        int head = style(11, true, WHITE, NAVY, true, 0, "center", false, 0);
        String[] h = {L.t("Tanggal"), L.t("Waktu"), L.t("Tipe"), L.t("Keterangan"), L.t("Kategori"), L.t("Jumlah")};
        for (int i = 0; i < 6; i++) s.append(t((char) ('A' + i) + "1", head, h[i]));
        s.append("</row>");
        for (int i = 0; i < l.size(); i++) {
            Tx t = l.get(i);
            int r = i + 2, bg = i % 2 == 0 ? 0xfff8f9fa : WHITE, c = t.income ? GREEN : RED, ink = 0xff1a1a1a;
            int mid = style(10, false, ink, bg, true, 0, "center", false, 0), txt = style(10, false, ink, bg, true, 0, "left", true, 1);
            s.append(row(r, Math.min(409, Math.max(20, Math.max(lines(t.desc, dw), lines(t.cat, CAT)) * 13.5 + 8)))).append(t("A" + r, mid, t.date)).append(t("B" + r, mid, t.time))
             .append(t("C" + r, style(10, true, c, bg, true, 0, "center", false, 0), t.income ? L.t("Pemasukan") : L.t("Pengeluaran"))).append(t("D" + r, txt, L.title(t.desc))).append(t("E" + r, txt, Cats.full(t.cat)))
             .append(n("F" + r, style(10, true, c, bg, true, 3, "right", false, 1), t.amount)).append("</row>");
        }
        return s.append("</sheetData>").append(PAGE).append("</worksheet>").toString();
    }
    /** Lebar teks Arial 10pt dalam piksel. */
    private static double w(String s) { return Pdf.arial(s, false) * 13.333; }
    /** Jumlah baris setelah dibungkus; tinggi baris ditulis langsung karena Excel di HP tidak selalu menyesuaikannya. */
    private static int lines(String s, int chars) {
        double max = (chars * 7 - 16) * .95;
        int n = 0;
        for (String par : s.split("\n", -1)) {
            double x = 0;
            n++;
            for (int i = 0; i < par.length(); ) {
                int j = i;
                while (j < par.length() && !Character.isWhitespace(par.charAt(j)) && par.charAt(j) != '-') j++;
                if (j < par.length()) j++;                                             // spasi atau tanda hubung ikut kata sebelumnya
                String word = par.substring(i, j);
                i = j;
                double full = w(word), bare = Character.isWhitespace(word.charAt(word.length() - 1)) ? w(word.substring(0, word.length() - 1)) : full;
                if (x > 0 && x + bare > max) { n++; x = 0; }
                if (bare > max) { int more = (int) Math.ceil(bare / max) - 1; n += more; x = bare - more * max; } else x += full;
            }
        }
        return n;
    }

    // ── grafik, digambar 3 kali lebih besar supaya tetap tajam ──
    private static String rp(long v) { return (v < 0 ? "-" : "") + "Rp " + Fmt.num(Math.abs(v)); }
    private static String pct(long v, long tot) { double p = tot > 0 ? v * 100.0 / tot : 0; return p > 0 && p < 1 ? "<1%" : Math.round(p) + "%"; }
    private static String plain(String c) {
        int i = 0;
        while (i < c.length() && !Character.isLetterOrDigit(c.codePointAt(i))) i += Character.charCount(c.codePointAt(i));
        return i >= c.length() ? L.t("Lainnya") : c.substring(i);
    }

    private static final class Card {
        final int w, h;
        final Bitmap b;
        final Canvas c;
        final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        Card(int w, int h, String title) {
            this.w = w; this.h = h;
            b = Bitmap.createBitmap(w * 3, h * 3, Bitmap.Config.ARGB_8888);
            c = new Canvas(b);
            c.scale(3, 3);
            c.drawColor(WHITE);
            pen(0xffe5e7eb, 1);
            c.drawRect(.5f, .5f, w - .5f, h - .5f, p);
            text(title, 20, 26, 15, true, NAVY, Paint.Align.LEFT);
        }
        void pen(int color, float width) { p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(width); p.setColor(color); }
        void ink(int color) { p.setStyle(Paint.Style.FILL); p.setColor(color); }
        void font(float size, boolean bold) { p.setTypeface(bold ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT); p.setTextSize(size); }
        void text(String s, float x, float y, float size, boolean bold, int color, Paint.Align al) {
            ink(color);
            font(size, bold);
            p.setTextAlign(al);
            c.drawText(s, x, y + size * .3465f, p);                                    // y = tengah huruf
        }
        String fit(String s, float size, float max) {
            font(size, false);
            if (p.measureText(s) <= max) return s;
            while (s.length() > 1 && p.measureText(s + "\u2026") > max) s = s.substring(0, s.length() - 1);
            return s + "\u2026";
        }
        byte[] png() { ByteArrayOutputStream o = new ByteArrayOutputStream(); b.compress(Bitmap.CompressFormat.PNG, 100, o); b.recycle(); return o.toByteArray(); }
    }
    /** Donat pengeluaran dan daftar kategori. Lebih dari 9 kategori: sisanya digabung. */
    private static Card donut(List<Map.Entry<String, Long>> cats, long total) {
        int n = cats.size() > 9 ? 9 : cats.size(), dark = 0xff1f2937;
        String[] name = new String[n];
        long[] v = new long[n];
        int[] col = new int[n];
        for (int i = 0; i < cats.size(); i++) {
            int k = Math.min(i, n - 1), known = Cats.known(cats.get(i).getKey());
            v[k] += cats.get(i).getValue();
            name[k] = plain(Cats.full(cats.get(i).getKey()));
            col[k] = known != 0 ? known : SPARE[i % SPARE.length];
        }
        if (cats.size() > 9) { name[8] = (cats.size() - 8) + L.t(" kategori lain"); col[8] = 0xff9ca3af; }
        final int RH = 28, W = 620, H = Math.max(270, 66 + n * RH + 12);
        Card k = new Card(W, H, L.t("Pengeluaran per Kategori"));
        float cx = 136, cy = 44 + (H - 56) / 2f, a = -90;
        RectF big = new RectF(cx - 100, cy - 100, cx + 100, cy + 100), small = new RectF(cx - 64, cy - 64, cx + 64, cy + 64);
        for (int i = 0; i < n; i++) {
            float sw = (float) (v[i] * 360.0 / total);
            if (n == 1) { k.pen(col[i], 36); k.c.drawCircle(cx, cy, 82, k.p); break; }
            Path q = new Path();
            q.arcTo(big, a, sw);
            q.arcTo(small, a + sw, -sw);
            q.close();
            k.ink(col[i]);
            k.c.drawPath(q, k.p);
            k.pen(WHITE, 2);
            k.c.drawPath(q, k.p);
            a += sw;
        }
        k.text("Total", cx, cy - 12, 12, false, GRAY, Paint.Align.CENTER);
        k.text(rp(total), cx, cy + 8, total >= 1000000000L ? 12 : 15, true, NAVY, Paint.Align.CENTER);
        float y0 = cy - (n - 1) * RH / 2f;
        for (int i = 0; i < n; i++) {
            float y = y0 + i * RH;
            if (i > 0) { k.pen(0xfff1f3f5, 1); k.c.drawLine(270, y - RH / 2f, W - 20, y - RH / 2f, k.p); }
            k.ink(col[i]);
            k.c.drawCircle(278, y, 6, k.p);
            k.text(k.fit(name[i], 13, 150), 294, y, 13, false, dark, Paint.Align.LEFT);
            k.text(pct(v[i], total), 488, y, 13, false, GRAY, Paint.Align.RIGHT);
            k.text(rp(v[i]), W - 20, y, 13, true, dark, Paint.Align.RIGHT);
        }
        return k;
    }
    /** Dua batang mendatar dengan skala yang sama. */
    private static Card inOut(long inc, long exp) {
        Card k = new Card(620, 172, L.t("Pemasukan dan Pengeluaran"));
        final float X = 124, W = 620 - X - 150;
        long max = Math.max(1, Math.max(inc, exp)), sel = inc - exp;
        for (int i = 0; i < 2; i++) {
            long v = i == 0 ? inc : exp;
            float y = 66 + i * 36, len = v > 0 ? Math.max(3, (float) ((double) v / max * W)) : 0, q = Math.min(4, len);
            k.text(i == 0 ? L.t("Pemasukan") : L.t("Pengeluaran"), 20, y, 13, false, 0xff1f2937, Paint.Align.LEFT);
            Path b = new Path();
            b.moveTo(X, y - 11); b.lineTo(X + len - q, y - 11); b.quadTo(X + len, y - 11, X + len, y - 11 + q);
            b.lineTo(X + len, y + 11 - q); b.quadTo(X + len, y + 11, X + len - q, y + 11); b.lineTo(X, y + 11); b.close();
            k.ink(i == 0 ? 0xff16a34a : RED);
            k.c.drawPath(b, k.p);
            k.text(rp(v), X + len + 8, y, 13, true, 0xff1f2937, Paint.Align.LEFT);
        }
        k.pen(0xff9ca3af, 1);
        k.c.drawLine(X - .5f, 50, X - .5f, 118, k.p);
        k.text(L.t("Selisih"), 20, 144, 13, false, GRAY, Paint.Align.LEFT);
        k.text(rp(sel), X, 144, 13, true, sel >= 0 ? GREEN : RED, Paint.Align.LEFT);
        return k;
    }
}
