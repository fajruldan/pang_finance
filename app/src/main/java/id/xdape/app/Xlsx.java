package id.xdape.app;

import java.io.IOException;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/** Penulis Excel kecil: lembar Ringkasan dan Transaksi, dengan rumus, format angka, dan filter. */
final class Xlsx {
    private static final String NS = "xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"", HEAD = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n";
    // gaya: 1 judul, 2 kepala tabel, 3 angka, 4 tanggal, 5 teks tebal, 6 persen, 7 angka tebal, 8 teks beberapa baris

    static String x(String s) {
        StringBuilder b = new StringBuilder(s.length() + 8);
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '&') b.append("&amp;"); else if (c == '<') b.append("&lt;"); else if (c == '>') b.append("&gt;"); else if (c == '"') b.append("&quot;");
            else if (c >= 32 || c == '\n' || c == '\t') b.append(c);
        }
        return b.toString();
    }
    private static String t(String ref, int st, String s) { return "<c r=\"" + ref + "\" s=\"" + st + "\" t=\"inlineStr\"><is><t xml:space=\"preserve\">" + x(s) + "</t></is></c>"; }
    private static String n(String ref, int st, long v) { return "<c r=\"" + ref + "\" s=\"" + st + "\"><v>" + v + "</v></c>"; }
    private static String f(String ref, int st, String fx, double v) { return "<c r=\"" + ref + "\" s=\"" + st + "\"><f>" + x(fx) + "</f><v>" + v + "</v></c>"; }
    private static void put(ZipOutputStream z, String name, String s) throws IOException { z.putNextEntry(new ZipEntry(name)); z.write(s.getBytes("UTF-8")); z.closeEntry(); }

    static void write(OutputStream o, List<Tx> l, String label) throws IOException {
        int last = l.size() + 1;
        StringBuilder d = new StringBuilder(HEAD + "<worksheet " + NS + "><sheetViews><sheetView workbookViewId=\"0\"><pane ySplit=\"1\" topLeftCell=\"A2\" activePane=\"bottomLeft\" state=\"frozen\"/></sheetView></sheetViews>"
                + "<cols><col min=\"1\" max=\"1\" width=\"13\" customWidth=\"1\"/><col min=\"2\" max=\"2\" width=\"8\" customWidth=\"1\"/><col min=\"3\" max=\"3\" width=\"13\" customWidth=\"1\"/><col min=\"4\" max=\"4\" width=\"34\" customWidth=\"1\"/><col min=\"5\" max=\"5\" width=\"25\" customWidth=\"1\"/><col min=\"6\" max=\"6\" width=\"20\" customWidth=\"1\"/><col min=\"7\" max=\"7\" width=\"11\" customWidth=\"1\"/><col min=\"8\" max=\"9\" width=\"16\" customWidth=\"1\"/></cols><sheetData><row r=\"1\">");
        String[] h = {"Tanggal", "Jam", "Jenis", "Keterangan", "Kategori", "Layanan / servis", "KM", "Masuk (Rp)", "Keluar (Rp)"};
        for (int i = 0; i < h.length; i++) d.append(t((char) ('A' + i) + "1", 2, h[i]));
        d.append("</row>");
        final HashMap<String, Long> sum = new HashMap<>();
        for (int i = 0; i < l.size(); i++) {
            Tx t = l.get(i);
            int r = i + 2;
            d.append("<row r=\"").append(r).append("\">").append(n("A" + r, 4, Fmt.epoch(t.date) + 25569)).append(t("B" + r, 0, t.time)).append(t("C" + r, 0, t.income ? "Pemasukan" : "Pengeluaran"))
             .append(t("D" + r, t.desc.indexOf('\n') < 0 ? 0 : 8, t.desc)).append(t("E" + r, 0, Cats.name(t.cat))).append(t("F" + r, 0, t.svc));
            if (t.km > 0) d.append(n("G" + r, 3, t.km));
            d.append(n((t.income ? "H" : "I") + r, 3, t.amount)).append("</row>");
            String k = (t.income ? "0" : "1") + Cats.name(t.cat);
            Long was = sum.get(k);
            sum.put(k, (was == null ? 0 : was) + t.amount);
        }
        d.append("</sheetData><autoFilter ref=\"A1:I").append(last).append("\"/></worksheet>");

        long[] v = Store.sum(l);
        StringBuilder s = new StringBuilder(HEAD + "<worksheet " + NS + "><cols><col min=\"1\" max=\"1\" width=\"30\" customWidth=\"1\"/><col min=\"2\" max=\"2\" width=\"20\" customWidth=\"1\"/><col min=\"3\" max=\"3\" width=\"11\" customWidth=\"1\"/></cols><sheetData>");
        s.append("<row r=\"1\">").append(t("A1", 1, "Laporan keuangan x-dape")).append("</row><row r=\"2\">").append(t("A2", 0, label)).append("</row>");
        s.append("<row r=\"4\">").append(t("A4", 5, "Pemasukan")).append(f("B4", 7, "SUM(Transaksi!H2:H" + last + ")", v[0])).append("</row>");
        s.append("<row r=\"5\">").append(t("A5", 5, "Pengeluaran")).append(f("B5", 7, "SUM(Transaksi!I2:I" + last + ")", v[1])).append("</row>");
        s.append("<row r=\"6\">").append(t("A6", 5, "Selisih")).append(f("B6", 7, "B4-B5", v[0] - v[1])).append("</row>");
        s.append("<row r=\"7\">").append(t("A7", 5, "Jumlah transaksi")).append(f("B7", 7, "COUNTA(Transaksi!C2:C" + last + ")", l.size())).append("</row>");
        int r = 9;
        for (int k = 1; k >= 0; k--) {
            ArrayList<String> c = new ArrayList<>();
            for (String q : sum.keySet()) if (q.charAt(0) == (k == 0 ? '0' : '1')) c.add(q);
            if (c.isEmpty()) continue;
            Collections.sort(c, (a, b) -> Long.compare(sum.get(b), sum.get(a)));
            s.append("<row r=\"").append(r).append("\">").append(t("A" + r, 2, k == 1 ? "Pengeluaran per kategori" : "Pemasukan per kategori")).append(t("B" + r, 2, "Jumlah (Rp)")).append(t("C" + r, 2, "Porsi")).append("</row>");
            r++;
            String col = k == 1 ? "I" : "H", tot = k == 1 ? "$B$5" : "$B$4";
            for (String q : c) {
                long a = sum.get(q);
                s.append("<row r=\"").append(r).append("\">").append(t("A" + r, 0, q.substring(1)))
                 .append(f("B" + r, 3, "SUMIFS(Transaksi!$" + col + "$2:$" + col + "$" + last + ",Transaksi!$E$2:$E$" + last + ",A" + r + ")", a))
                 .append(f("C" + r, 6, "IF(" + tot + "=0,0,B" + r + "/" + tot + ")", a / (double) Math.max(1, k == 1 ? v[1] : v[0]))).append("</row>");
                r++;
            }
            r++;
        }
        s.append("</sheetData></worksheet>");

        ZipOutputStream z = new ZipOutputStream(o);
        put(z, "[Content_Types].xml", HEAD + "<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/><Override PartName=\"/xl/worksheets/sheet1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/><Override PartName=\"/xl/worksheets/sheet2.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/><Override PartName=\"/xl/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml\"/></Types>");
        put(z, "_rels/.rels", HEAD + "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"xl/workbook.xml\"/></Relationships>");
        put(z, "xl/workbook.xml", HEAD + "<workbook " + NS + " xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\"><sheets><sheet name=\"Ringkasan\" sheetId=\"1\" r:id=\"rId1\"/><sheet name=\"Transaksi\" sheetId=\"2\" r:id=\"rId2\"/></sheets><definedNames><definedName name=\"_xlnm._FilterDatabase\" localSheetId=\"1\" hidden=\"1\">Transaksi!$A$1:$I$" + last + "</definedName></definedNames></workbook>");
        put(z, "xl/_rels/workbook.xml.rels", HEAD + "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet1.xml\"/><Relationship Id=\"rId2\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet2.xml\"/><Relationship Id=\"rId3\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\"/></Relationships>");
        put(z, "xl/styles.xml", HEAD + "<styleSheet " + NS + "><numFmts count=\"2\"><numFmt numFmtId=\"164\" formatCode=\"#,##0\"/><numFmt numFmtId=\"165\" formatCode=\"dd/mm/yyyy\"/></numFmts><fonts count=\"3\"><font><sz val=\"11\"/><name val=\"Arial\"/></font><font><b/><sz val=\"15\"/><name val=\"Arial\"/></font><font><b/><sz val=\"11\"/><name val=\"Arial\"/></font></fonts>"
                + "<fills count=\"3\"><fill><patternFill patternType=\"none\"/></fill><fill><patternFill patternType=\"gray125\"/></fill><fill><patternFill patternType=\"solid\"><fgColor rgb=\"FFA9F98D\"/><bgColor indexed=\"64\"/></patternFill></fill></fills><borders count=\"1\"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\"/></cellStyleXfs>"
                + "<cellXfs count=\"9\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\"/><xf numFmtId=\"0\" fontId=\"1\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyFont=\"1\"/><xf numFmtId=\"0\" fontId=\"2\" fillId=\"2\" borderId=\"0\" xfId=\"0\" applyFont=\"1\" applyFill=\"1\"/><xf numFmtId=\"164\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyNumberFormat=\"1\"/><xf numFmtId=\"165\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyNumberFormat=\"1\"/><xf numFmtId=\"0\" fontId=\"2\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyFont=\"1\"/><xf numFmtId=\"9\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyNumberFormat=\"1\"/><xf numFmtId=\"164\" fontId=\"2\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyFont=\"1\" applyNumberFormat=\"1\"/><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyAlignment=\"1\"><alignment vertical=\"top\" wrapText=\"1\"/></xf></cellXfs><cellStyles count=\"1\"><cellStyle name=\"Normal\" xfId=\"0\" builtinId=\"0\"/></cellStyles></styleSheet>");
        put(z, "xl/worksheets/sheet1.xml", s.toString());
        put(z, "xl/worksheets/sheet2.xml", d.toString());
        z.finish();
    }
    private Xlsx() {}
}
