package id.xdape.app;

import java.io.IOException;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Laporan PDF. Tata letaknya sama dengan versi HP di situs (buildReportPDF di app.js): kalau di sana berubah, samakan di sini. */
final class Report {
    private static final int W = 420, H = 595, M = 24, CW = W - M * 2, BOTTOM = H - 30;
    private static final int INK = 0x111827, SUB = 0x4b5563, RULE = 0xa3abb8, SOFT = 0xf8f9fb, NAVY = 0x1a1a2e, GREEN = 0x15803d, RED = 0xb91c1c, BLUE = 0x1d4ed8, IN = 0x22c55e, OUT = 0xef4444;
    private static final int[] FALLBACK = {0xf87171, 0xfb923c, 0xfacc15, 0x34d399, 0xf472b6, 0x38bdf8, 0x6366f1, 0xa78bfa, 0xe879f9};
    private final Pdf doc = new Pdf(W, H);
    private float y = M;

    static void write(OutputStream o, List<Tx> l, String label, String from, String to, String user, boolean recap, boolean list) throws IOException {
        Report r = new Report();
        r.build(l, label, from, to, user, recap, list);
        r.doc.write(o);
    }

    /** Huruf bawaan PDF tidak mengenal emoji: dibuang supaya tidak jadi karakter acak. */
    static String plain(String s) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < s.length(); i++) {
            char k = s.charAt(i);
            if (k == '\u2018' || k == '\u2019') b.append('\'');
            else if (k == '\u201c' || k == '\u201d') b.append('"');
            else if (k == '\u2013' || k == '\u2014' || k == '\u2212') b.append('-');
            else if (k == '\u2026') b.append("...");
            else if (k == '\u2192') b.append("->");
            else b.append(k >= 0x20 && k <= 0x7e || k > 0xa0 && k <= 0xff ? k : ' ');
        }
        return b.toString().replaceAll("\\s+", " ").trim();
    }
    private static String shortRp(long n) {
        return n >= 1000000 ? "Rp " + String.format(java.util.Locale.US, "%.1f", n / 1e6) + (L.en ? "M" : "jt") : n >= 1000 ? "Rp " + Math.round(n / 1e3) + (L.en ? "K" : "rb") : "Rp " + n;
    }
    private static String cat(Tx t) { String s = plain(Cats.full(t.cat)); return s.length() > 0 ? s : L.t("Lainnya"); }

    private void font(float s, int c, boolean b) { doc.font(s, c, b); }
    private void text(String s, float x, float yy) { doc.text(s, x, yy, 0); }
    private void right(String s, float x, float yy) { doc.text(s, x, yy, 2); }
    private void box(double x, double yy, double w, double h, int c, double r) { doc.box(x, yy, w, h, c, r); }
    private boolean need(float h) { if (y + h > BOTTOM) { doc.add(); y = M; return true; } return false; }
    private void heading(String s, float keep) {
        need(24 + keep);
        font(11.5f, NAVY, true); text(s, M, y + 10);
        box(M, y + 15, CW, 1, NAVY, 0);
        y += 24;
    }

    private void build(List<Tx> l, String label, String from, String to, String user, boolean recap, boolean list) {
        long[] v = Store.sum(l);
        String u = plain(user);
        font(18, NAVY, true); text("x-dape", M, y + 14);
        font(9, SUB, false); text(L.t("Laporan Keuangan") + (u.length() > 0 ? "  \u00b7  " + (u.length() > 30 ? u.substring(0, 30) : u) : ""), M, y + 28);
        font(11, INK, true); right(label, W - M, y + 14);
        font(9, SUB, false); right(Fmt.tgl(from) + " - " + Fmt.tgl(to), W - M, y + 28);
        box(M, y + 36, CW, 2, NAVY, 0);
        y += 48;
        if (recap) {
            long bal = v[0] - v[1];
            card(0, L.t("Pemasukan"), v[0], GREEN, 0xd3f5df, 0x4fb87a);
            card(1, L.t("Pengeluaran"), v[1], RED, 0xfddcdc, 0xe58080);
            card(2, L.t("Selisih"), bal, bal >= 0 ? BLUE : RED, 0xd9e6fd, 0x7d9fe6);
            y += 52;
            font(8.5f, SUB, false);
            text(L.n(l.size(), " transaksi") + (v[0] > 0 ? L.t("  \u00b7  Rate tabungan ") + Math.round(bal * 100.0 / v[0]) + "%" : ""), M, y);
            y += 14;
            bars(l, from, to);
            cats(l, v[1]);
        }
        if (list) rows(l);
        int n = doc.count();
        for (int i = 0; i < n; i++) {
            doc.page(i);
            font(8, 0x6b7280, false);
            text(L.t("x-dape  \u00b7  dibuat ") + Fmt.tgl(Fmt.today()), M, H - 14);
            right((i + 1) + " / " + n, W - M, H - 14);
        }
    }

    private void card(int i, String label, long v, int color, int bg, int edge) {
        float w = (CW - 12) / 3f, x = M + i * (w + 6);
        doc.card(x + .4, y, w - .8, 40, 5, bg, edge, .8);
        font(8.5f, INK, false); text(label, x + 8, y + 14);
        font(13, color, true);
        String s = Fmt.signed(v);
        float t = doc.width(s);
        if (t > w - 14) doc.size(13 * (w - 14) / t);
        text(s, x + 8, y + 31);
    }

    private void bars(List<Tx> l, String from, String to) {
        boolean daily = Fmt.epoch(to) - Fmt.epoch(from) <= 31, cut = false;
        List<String> k = new ArrayList<>(), lab = new ArrayList<>();
        if (daily) for (long d = Fmt.epoch(from); d <= Fmt.epoch(to); d++) { String s = Fmt.fromEpoch(d); k.add(s); lab.add("" + Fmt.day(s)); }
        else {
            for (String m = from.substring(0, 7); m.compareTo(to.substring(0, 7)) <= 0; m = Fmt.ymPlus(m, 1)) { k.add(m); lab.add(Fmt.BLN[Fmt.month(m + "-01")] + " " + m.substring(2, 4)); }
            int f = k.size() - 13;
            if (f > 0) { cut = true; k = k.subList(f, f + 13); lab = lab.subList(f, f + 13); }
        }
        int n = k.size();
        long[] in = new long[n], out = new long[n];
        HashMap<String, Integer> at = new HashMap<>();
        for (int i = 0; i < n; i++) at.put(k.get(i), i);
        long max = 1;
        for (Tx t : l) {
            Integer i = at.get(daily ? t.date : t.date.substring(0, 7));
            if (i == null) continue;
            if (t.income) in[i] += t.amount; else out[i] += t.amount;
            max = Math.max(max, Math.max(in[i], out[i]));
        }
        float ch = 100;
        heading(daily ? L.t("Arus Kas Harian") : L.t("Arus Kas Bulanan") + (cut ? L.t(" (13 bulan terakhir)") : ""), ch + 36);
        box(M, y, 7, 7, IN, 1.5); font(8.5f, SUB, false); text(L.t("Pemasukan"), M + 11, y + 6.5f);
        box(M + 70, y, 7, 7, OUT, 1.5); text(L.t("Pengeluaran"), M + 81, y + 6.5f);
        y += 16;
        float left = M + 42, cw = CW - 42, base = y + ch;
        for (int i = 0; i <= 4; i++) {
            float g = base - ch * i / 4;
            box(left, g, cw, .5, i > 0 ? RULE : SUB, 0);
            font(7.5f, SUB, false); right(i > 0 ? shortRp(Math.round(max * i / 4.0)) : "0", left - 5, g + 2.5f);
        }
        float slot = cw / n, bw = Math.min(20, slot * .34f);
        int every = (int) Math.ceil(n / 16.0);
        for (int i = 0; i < n; i++) {
            float cx = left + slot * (i + .5f), hi = (float) (ch * (double) in[i] / max), he = (float) (ch * (double) out[i] / max);
            if (hi > 0) box(cx - bw - .5, base - hi, bw, hi, IN, 0);
            if (he > 0) box(cx + .5, base - he, bw, he, OUT, 0);
            if (i % every == 0) { font(7.5f, SUB, false); doc.text(lab.get(i), cx, base + 10, 1); }
        }
        y = base + 22;
    }

    private void cats(List<Tx> l, long exp) {
        Map<String, Long> m = new LinkedHashMap<>();
        for (Tx t : l) if (!t.income) { String c = t.cat.length() > 0 ? t.cat : L.t("Lainnya"); Long o = m.get(c); m.put(c, (o == null ? 0 : o) + t.amount); }
        if (m.isEmpty() || exp <= 0) return;
        final Map<String, Long> f = m;
        ArrayList<String> k = new ArrayList<>(m.keySet());
        Collections.sort(k, (a, b) -> Long.compare(f.get(b), f.get(a)));
        int[] col = new int[k.size()];
        for (int i = 0; i < col.length; i++) { int c = Cats.known(k.get(i)); col[i] = c != 0 ? c & 0xffffff : FALLBACK[i % FALLBACK.length]; }
        float R = 56, rowH = 15;
        heading(L.t("Pengeluaran per Kategori"), Math.min(Math.max(k.size() * rowH, R * 2), 200) + 4);
        float top = y, cx = M + R, cy = top + R + 2, r = R * .62f;
        int page = doc.count();
        double a = -Math.PI / 2;
        for (int i = 0; i < col.length; i++) {
            double sw = (double) f.get(k.get(i)) / exp * Math.PI * 2;
            int n = (int) Math.max(2, Math.ceil(sw * 24));
            double[] p = new double[(n + 1) * 4];
            for (int j = 0; j <= n; j++) {
                double t = a + sw * j / n;
                int q = p.length - 2 - j * 2;
                p[j * 2] = cx + R * Math.cos(t); p[j * 2 + 1] = cy + R * Math.sin(t);
                p[q] = cx + r * Math.cos(t); p[q + 1] = cy + r * Math.sin(t);
            }
            doc.polygon(p, col[i]);
            a += sw;
        }
        font(7.5f, SUB, false); doc.text("Total", M + R, top + R - 2, 1);
        font(9.5f, INK, true); doc.text(shortRp(exp), M + R, top + R + 10, 1);
        float x = M + R * 2 + 16;
        for (int i = 0; i < col.length; i++) {
            need(rowH);
            long n = f.get(k.get(i));
            String s = plain(Cats.full(k.get(i)));
            box(x, y + 3, 7, 7, col[i], 1.5);
            font(9, INK, false); text(doc.wrap(s.length() > 0 ? s : L.t("Lainnya"), 108).get(0), x + 12, y + 9.5f);
            font(9, INK, true); right(Fmt.rp(n), W - M - 28, y + 9.5f);
            font(8.5f, SUB, false); right(n * 100.0 / exp < 1 ? "<1%" : Math.round(n * 100.0 / exp) + "%", W - M, y + 9.5f);
            y += rowH;
        }
        if (doc.count() == page) y = Math.max(y, top + R * 2 + 4);
        y += 14;
    }

    private static final float DATE = M + 5, DESC = M + 62, CAT = M + 207, END = W - M - 5;
    private void tableHead() {
        box(M, y, CW, 18, NAVY, 0);
        font(8.5f, 0xffffff, true);
        text(L.t("Tanggal"), DATE, y + 12); text(L.t("Keterangan"), DESC, y + 12); text(L.t("Kategori"), CAT, y + 12); right(L.t("Jumlah"), END, y + 12);
        y += 18;
    }
    private void rows(List<Tx> l) {
        heading(L.t("Daftar Transaksi (") + l.size() + ")", 120);
        tableHead();
        for (int i = 0; i < l.size(); i++) {
            Tx t = l.get(i);
            font(9.5f, INK, false);
            String d = plain(L.title(t.desc)), e = plain(L.t(t.svc));
            List<String> desc = new ArrayList<>();
            for (String p : L.title(t.desc).split("\n")) if (plain(p).length() > 0) desc.addAll(doc.wrap(plain(p), 138));
            if (desc.isEmpty() || desc.size() > 40) desc = doc.wrap(d.length() > 0 ? d : L.t("Tanpa keterangan"), 138);   // terlalu panjang untuk satu halaman: disambung
            if (t.km > 0) e += (e.length() > 0 ? "  \u00b7  " : "") + Fmt.num(t.km) + " km";
            font(8.5f, INK, false);
            List<String> cat = doc.wrap(cat(t), 70);
            float h = Math.max(desc.size() * 11.5f + (e.length() > 0 ? 10 : 0), cat.size() * 10.5f) + 8;
            if (i > 0 && y + h > BOTTOM) box(M, y - .5, CW, .5, RULE, 0);
            boolean top = need(h) || i == 0;
            if (top && i > 0) tableHead();
            if (i % 2 == 1) box(M, y, CW, h, SOFT, 0);
            if (!top) box(M, y - .5, CW, .5, RULE, 0);
            font(8.5f, SUB, false); text(Fmt.tgl(t.date), DATE, y + 12);
            float mid = y + 12 + Math.max(0, h - 19.5f - (cat.size() - 1) * 9.775f) / 2;        // kategori dan jumlah di tengah tinggi baris
            for (int j = 0; j < cat.size(); j++) text(cat.get(j), CAT, mid + j * 8.5f * 1.15f);
            font(9.5f, INK, false);
            for (int j = 0; j < desc.size(); j++) text(desc.get(j), DESC, y + 12 + j * 9.5f * 1.15f);
            if (e.length() > 0) { font(8, SUB, false); text(e, DESC, y + 12 + desc.size() * 11.5f - 1); }
            font(9.5f, t.income ? GREEN : RED, true); right((t.income ? "+" : "-") + Fmt.rp(t.amount), END, y + 12 + Math.max(0, h - 19.5f) / 2);
            y += h;
            if (i == l.size() - 1) box(M, y - .5, CW, .5, RULE, 0);
        }
    }
}
