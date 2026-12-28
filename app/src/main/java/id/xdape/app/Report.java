package id.xdape.app;

import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.pdf.PdfDocument;

import java.io.IOException;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;

/** Laporan PDF ukuran A5 tegak: terbaca di layar HP tanpa diperbesar, dan tetap rapi kalau dicetak. */
final class Report {
    static final int W = 420, H = 595, M = 26;
    private static final int INK = 0xff10190d, SUB = 0xff4a5846, RULE = 0xffd3dccd, SOFT = 0xfff2f6ef, GREEN = 0xff1d7a26, RED = 0xffc62f26;

    private final PdfDocument doc = new PdfDocument();
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF r = new RectF();
    private PdfDocument.Page page;
    private Canvas c;
    private float y;
    private int no;
    private final String title;
    private Report(String title) { this.title = title; }

    private void font(int w, float size, int color) { p.setStyle(Paint.Style.FILL); p.setTypeface(Ui.font(w)); p.setTextSize(size); p.setColor(color); }
    private void text(String s, float x, float yy) { p.setTextAlign(Paint.Align.LEFT); c.drawText(s, x, yy, p); }
    private void right(String s, float x, float yy) { p.setTextAlign(Paint.Align.RIGHT); c.drawText(s, x, yy, p); }
    private void box(float x, float yy, float w, float h, int color, float rad) { p.setStyle(Paint.Style.FILL); p.setColor(color); r.set(x, yy, x + w, yy + h); c.drawRoundRect(r, rad, rad, p); }
    private String fit(String s, float w) {
        if (p.measureText(s) <= w) return s;
        while (s.length() > 1 && p.measureText(s + "...") > w) s = s.substring(0, s.length() - 1);
        return s.trim() + "...";
    }
    /** Huruf laporan tidak punya emoji, jadi emoji dibuang dari teks. */
    static String plain(String s) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < s.length(); i++) { char k = s.charAt(i); if (k < 0x2000 || k >= 0x2010 && k <= 0x2026) b.append(k); }
        return b.toString().trim();
    }
    private void next() {
        end();
        page = doc.startPage(new PdfDocument.PageInfo.Builder(W, H, ++no).create());
        c = page.getCanvas();
        y = M;
        if (no > 1) { font(7, 8.5f, SUB); text(title, M, M + 6); y = M + 20; }
    }
    private void end() {
        if (page == null) return;
        font(5, 8, SUB);
        text("x-dape", M, H - 14);
        right("Halaman " + no, W - M, H - 14);
        doc.finishPage(page);
        page = null;
    }
    private boolean need(float h) { if (y + h > H - 34) { next(); return true; } return false; }
    private void head(String s, float keep) { need(30 + keep); y += 14; font(8, 12.5f, INK); text(s, M, y + 6); y += 18; }

    static void write(OutputStream o, List<Tx> l, String label, String from, String to, String user) throws IOException {
        Report x = new Report("Laporan keuangan, " + Fmt.tgl(from) + " - " + Fmt.tgl(to));
        try { x.build(l, label, from, to, user); x.end(); x.doc.writeTo(o); } finally { x.doc.close(); }
    }

    private void build(List<Tx> l, String label, String from, String to, String user) {
        next();
        long[] v = Store.sum(l);
        box(M, y, W - 2 * M, 66, 0xffa9f98d, 12);
        font(8, 19, INK); text("Laporan keuangan", M + 16, y + 29);
        font(5, 9.5f, 0xff3a5a30); text(Fmt.tgl(from) + " - " + Fmt.tgl(to), M + 16, y + 48);
        font(7, 9.5f, INK); right(label, W - M - 16, y + 28);
        font(5, 9.5f, 0xff3a5a30); right(plain(user), W - M - 16, y + 48);
        y += 78;
        float w = (W - 2 * M - 16) / 3f;
        stat(M, w, "Pemasukan", v[0], GREEN);
        stat(M + w + 8, w, "Pengeluaran", v[1], RED);
        stat(M + 2 * (w + 8), w, "Selisih", v[0] - v[1], v[0] >= v[1] ? GREEN : RED);
        y += 52;
        bars(l, from, to);
        cats(l, false, v[1]);
        cats(l, true, v[0]);
        rows(l);
    }
    private void stat(float x, float w, String s, long n, int col) {
        box(x, y, w, 46, SOFT, 9);
        font(5, 8.5f, SUB); text(s, x + 10, y + 17);
        font(8, 12, col);
        String t = Fmt.signed(n);
        while (p.measureText(t) > w - 18 && p.getTextSize() > 7) p.setTextSize(p.getTextSize() - .5f);
        text(t, x + 10, y + 35);
    }

    private void bars(List<Tx> l, String from, String to) {
        boolean daily = Fmt.epoch(to) - Fmt.epoch(from) <= 31;
        ArrayList<String> k = new ArrayList<>(), lab = new ArrayList<>();
        if (daily) for (long d = Fmt.epoch(from); d <= Fmt.epoch(to); d++) { String s = Fmt.fromEpoch(d); k.add(s); lab.add("" + Fmt.day(s)); }
        else for (String m = from.substring(0, 7); m.compareTo(to.substring(0, 7)) <= 0; m = Fmt.ymPlus(m, 1)) { k.add(m); lab.add(Fmt.BLN[Fmt.month(m + "-01")]); }
        boolean cut = k.size() > 32;
        if (!daily && k.size() > 13) { cut = true; int f = k.size() - 13; k = new ArrayList<>(k.subList(f, k.size())); lab = new ArrayList<>(lab.subList(f, lab.size())); }
        int n = k.size();
        long[] in = new long[n], out = new long[n];
        HashMap<String, Integer> at = new HashMap<>();
        for (int i = 0; i < n; i++) at.put(k.get(i), i);
        long max = 1;
        for (Tx t : l) { Integer i = at.get(daily ? t.date : t.date.substring(0, 7)); if (i == null) continue; if (t.income) in[i] += t.amount; else out[i] += t.amount; max = Math.max(max, Math.max(in[i], out[i])); }
        head(daily ? "Arus kas harian" : "Arus kas bulanan" + (cut ? " (13 bulan terakhir)" : ""), 140);
        font(5, 8.5f, SUB);
        float lx = W - M - 128, ly = y - 13;
        box(lx, ly, 7, 7, GREEN, 2); font(5, 8.5f, SUB); text("Masuk", lx + 11, ly + 6.5f);
        box(lx + 62, ly, 7, 7, RED, 2); font(5, 8.5f, SUB); text("Keluar", lx + 73, ly + 6.5f);
        float left = M + 40, cw = W - M - left, ch = 104, base = y + ch + 4;
        for (int i = 0; i <= 4; i++) {
            float g = base - ch * i / 4;
            p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(.6f); p.setColor(RULE);
            c.drawLine(left, g, W - M, g, p);
            font(5, 7.5f, SUB); right(Fmt.shortRp(max * i / 4), left - 6, g + 2.5f);
        }
        float slot = cw / n, bw = Math.min(11, slot * .34f);
        int step = n > 16 ? 2 : 1;
        for (int i = 0; i < n; i++) {
            float cx = left + slot * i + slot / 2;
            if (in[i] > 0) box(cx - bw - .4f, base - Math.max(1, ch * in[i] / max), bw, Math.max(1, ch * in[i] / max), GREEN, Math.min(2, bw / 3));
            if (out[i] > 0) box(cx + .4f, base - Math.max(1, ch * out[i] / max), bw, Math.max(1, ch * out[i] / max), RED, Math.min(2, bw / 3));
            if (i % step == 0) { font(5, 7.5f, SUB); p.setTextAlign(Paint.Align.CENTER); c.drawText(lab.get(i), cx, base + 11, p); }
        }
        y = base + 16;
    }

    private void cats(List<Tx> l, boolean income, long total) {
        final HashMap<String, Long> m = new HashMap<>();
        for (Tx t : l) if (t.income == income) { Long o = m.get(t.cat); m.put(t.cat, (o == null ? 0 : o) + t.amount); }
        if (m.isEmpty()) return;
        ArrayList<String> k = new ArrayList<>(m.keySet());
        Collections.sort(k, (a, b) -> Long.compare(m.get(b), m.get(a)));
        head(income ? "Pemasukan per kategori" : "Pengeluaran per kategori", 40);
        long top = Math.max(1, m.get(k.get(0)));
        for (String s : k) {
            need(20);
            long n = m.get(s);
            font(5, 9.5f, INK); text(fit(plain(Cats.name(s)), 112), M, y + 9);
            box(M + 120, y + 2.5f, 118, 7, SOFT, 3.5f);
            box(M + 120, y + 2.5f, Math.max(4, 118f * n / top), 7, Cats.color(s), 3.5f);
            font(5, 9, SUB); right((n * 200 < total ? "<1" : "" + Math.round(n * 100.0 / Math.max(1, total))) + "%", M + 270, y + 9.5f);
            font(7, 9.5f, INK); right(Fmt.rp(n), W - M, y + 9.5f);
            y += 17;
        }
    }

    private void rows(List<Tx> l) {
        head("Daftar transaksi (" + Fmt.num(l.size()) + ")", 50);
        String day = "";
        for (Tx t : l) {
            boolean nw = !t.date.equals(day);
            if (need(nw ? 42 : 24)) nw = true;
            if (nw) {
                day = t.date;
                box(M, y, W - 2 * M, 15, SOFT, 5);
                font(7, 8.5f, SUB); text(Fmt.HARI[Fmt.dow(day)] + ", " + Fmt.tgl(day), M + 7, y + 10.5f);
                y += 19;
            }
            String sub = plain(Cats.name(t.cat)) + (t.svc.length() > 0 ? ", " + plain(t.svc) : "") + (t.km > 0 ? ", " + Fmt.num(t.km) + " km" : "");
            font(7, 9.5f, t.income ? GREEN : INK);
            String a = (t.income ? "+" : "-") + Fmt.rp(t.amount);
            float aw = p.measureText(a);
            right(a, W - M - 7, y + 10);
            String d = plain(t.desc);
            font(5, 9.5f, INK); text(fit(d.length() > 0 ? d : "Tanpa keterangan", W - 2 * M - aw - 26), M + 7, y + 8);
            font(5, 8, SUB); text(fit(sub, W - 2 * M - aw - 26), M + 7, y + 18);
            y += 24;
        }
    }
}
