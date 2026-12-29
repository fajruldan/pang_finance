package id.xdape.app;

import android.view.View;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;

final class Recap extends Screen.Page {
    private static int mode = 1, off;                 // 0 = 7 hari, 1 = bulan, 2 = tahun; off = mundur berapa periode
    private static boolean income;
    Recap(MainActivity a) { super(a, 3); }

    private static String[] span(int off) {
        String t = Fmt.today();
        if (mode == 0) return new String[]{Fmt.plus(t, off * 7 - 6), Fmt.plus(t, off * 7)};
        if (mode == 1) { String m = Fmt.ymPlus(t.substring(0, 7), off); return new String[]{m + "-01", Fmt.ymLast(m)}; }
        int y = Fmt.year(t) + off;
        return new String[]{y + "-01-01", y + "-12-31"};
    }
    private static String name(String[] s) {
        if (mode == 1) return Fmt.ymLabel(s[0].substring(0, 7));
        if (mode == 2) return s[0].substring(0, 4);
        return Fmt.day(s[0]) + " " + Fmt.BLN[Fmt.month(s[0])] + " – " + Fmt.tgl(s[1]);
    }

    /** Tahun yang punya transaksi, terbaru dulu (dan tidak lewat dari tahun ini). */
    private static List<Integer> years() {
        int now = Fmt.year(Fmt.today());
        ArrayList<Integer> l = new ArrayList<>();
        for (Tx x : Dompet.txs()) { int y = Fmt.year(x.date); if (y <= now && !l.contains(y)) l.add(y); }
        Collections.sort(l, Collections.reverseOrder());
        return l;
    }
    /** Seluruh periode itu ada sebelum catatan dimulai. */
    private static boolean early(int off) { return span(off)[1].compareTo(Kalender.low()) < 0; }
    /** Geseran setelah tombol panah ditekan; di mode Tahun, tahun kosong dilompati. off = tidak bisa digeser lagi. */
    private static int move(int dir) {
        if (mode != 2) return dir > 0 && off == 0 || dir < 0 && early(off - 1) ? off : off + dir;
        int now = Fmt.year(Fmt.today()), at = now + off, best = at;
        for (int y : years()) if (dir > 0 ? y > at && (best == at || y < best) : y < at && (best == at || y > best)) best = y;
        return best == at && dir > 0 ? 0 : best - now;                       // ke depan selalu bisa sampai tahun ini
    }
    /** Tekan nama periode: daftar bulan, tahun, atau minggu muncul dari bawah, mundur sampai catatan pertama. */
    private void pick() {
        String t = Fmt.today(), old = t;
        for (Tx x : Dompet.txs()) if (x.date.compareTo(old) < 0) old = x.date;
        final ArrayList<Integer> l = new ArrayList<>();
        final int now = Fmt.year(t);
        List<Integer> ys = years();
        if (ys.isEmpty()) ys.add(now);
        if (mode == 2) for (int y : ys) l.add(y - now);
        else {
            int n = mode == 1 ? (now - Fmt.year(old)) * 12 + Fmt.month(t) - Fmt.month(old) : (int) (Fmt.epoch(t) - Fmt.epoch(old)) / 7;
            n = Math.max(-off, Math.min(mode == 0 ? 52 : 240, Math.max(11, n)));
            String min = Kalender.low();
            for (int i = 0; i <= n && (i <= -off || span(-i)[1].compareTo(min) >= 0); i++) l.add(-i);
        }
        String[] o = new String[l.size()];
        for (int i = 0; i < o.length; i++) o[i] = name(span(l.get(i)));
        Sheet.choose(a, mode == 2 ? "Pilih tahun" : mode == 1 ? "Pilih bulan" : "Pilih 7 hari", o, l.indexOf(off), i -> { off = l.get(i); first = true; refresh(); });
    }

    @Override void fill() {
        body.addView(header("Rekap", null));
        LinearLayout c = Ui.row(a);
        String[] n = {"7 hari", "Bulan", "Tahun"};
        for (int i = 0; i < 3; i++) {
            final int k = i;
            Ui.add(c, Ui.chip(a, n[i], mode == i, () -> { mode = k; off = 0; first = true; refresh(); }), 0, Ui.W, 1, i == 0 ? 0 : 8, 0, 0, 0);
        }
        Ui.add(body, c, 8);

        final String[] s = span(off);
        LinearLayout m = Ui.row(a);
        m.setBackground(Ui.box(Ui.surface, 17));
        Ui.add(m, Ui.iconBtn(a, "back", move(-1) != off ? Ui.text : Ui.line, "Sebelumnya", () -> { if (move(-1) == off) return; off = move(-1); first = true; refresh(); }), 48, 48, 0, 0, 0, 0, 0);
        LinearLayout now = Ui.row(a);
        now.setGravity(android.view.Gravity.CENTER);
        now.setBackground(Ui.tap(0, 14));
        now.addView(Ui.text(a, name(s), 15.5f, Ui.text, 7));
        android.widget.ImageView dn = Ui.icon(a, "chevron-right", Ui.sub, 16);
        dn.setRotation(90);
        Ui.add(now, dn, 16, 16, 0, 6, 0, 0, 0);
        now.setContentDescription("Pilih periode, sekarang " + name(s));
        Ui.press(now, this::pick);
        Ui.add(m, now, 0, 48, 1, 0, 0, 0, 0);
        View nx = Ui.iconBtn(a, "chevron-right", off < 0 ? Ui.text : Ui.line, "Berikutnya", () -> { if (off < 0) { off = move(1); first = true; refresh(); } });
        Ui.add(m, nx, 48, 48, 0, 0, 0, 0, 0);
        Ui.add(body, m, 10);

        List<Tx> l = Store.range(s[0], s[1]);
        long[] v = Store.sum(l), was = Store.sum(Store.range(span(off - 1)[0], span(off - 1)[1]));
        LinearLayout k = card(10);
        k.addView(Ui.text(a, "Selisih", 13.5f, Ui.muted, 7));
        long net = v[0] - v[1];
        Ui.add(k, Ui.fit(a, (net > 0 ? "+" : "") + Fmt.signed(net), 28, net >= 0 ? Ui.green : Ui.red, 8), 7);
        LinearLayout r = Ui.row(a);
        r.setGravity(android.view.Gravity.TOP);
        Ui.grow(r, fig("Pemasukan", Fmt.rp(v[0]), Ui.green), 0);
        Ui.grow(r, fig("Pengeluaran", Fmt.rp(v[1]), Ui.red), 12);
        Ui.add(k, r, 18);
        if (was[1] > 0 && v[1] > 0) {
            long d = Math.round((v[1] - was[1]) * 100.0 / was[1]);
            String p = mode == 0 ? "7 hari sebelumnya" : mode == 1 ? Fmt.BULAN[Fmt.month(span(off - 1)[0])] : span(off - 1)[0].substring(0, 4);
            boolean running = off == 0 && mode > 0;
            String t = d == 0 ? "Pengeluaran sama dengan " + p : "Pengeluaran " + (d > 0 ? "naik " : "turun ") + Math.abs(d) + "% dibanding " + p + (running ? " (periode ini belum selesai)" : "");
            LinearLayout z = Ui.row(a);
            z.setBackground(Ui.box(d > 0 ? Ui.redBg : Ui.greenBg, 14));
            Ui.pad(z, 12, 11, 12, 11);
            Ui.add(z, Ui.icon(a, d > 0 ? "arrow-up" : "arrow-down", d > 0 ? Ui.red : Ui.green, 17), 17, 17, 0, 0, 0, 8, 0);
            Ui.grow(z, Ui.lines(Ui.text(a, t, 13, d > 0 ? Ui.red : Ui.green, 7)), 0);
            Ui.add(k, z, 16);
        }
        if (l.isEmpty()) { card(10).addView(Ui.empty(a, "chart-column", "Belum ada data", "Tidak ada transaksi pada periode ini.")); return; }

        // ── per kategori ──
        LinearLayout e = card(10);
        e.addView(new Form.Two(a, "Pengeluaran", "Pemasukan", income, () -> { income = !income; first = true; refresh(); }), new LinearLayout.LayoutParams(Ui.M, Ui.W));
        final HashMap<String, Long> map = new HashMap<>();
        for (Tx t : l) if (t.income == income) { Long o = map.get(t.cat); map.put(t.cat, (o == null ? 0 : o) + t.amount); }
        ArrayList<String> cats = new ArrayList<>(map.keySet());
        Collections.sort(cats, (x, y) -> Long.compare(map.get(y), map.get(x)));
        long total = income ? v[0] : v[1];
        long[] dv = new long[cats.size()];
        int[] dc = new int[dv.length];
        for (int i = 0; i < dv.length; i++) { dv[i] = map.get(cats.get(i)); dc[i] = Cats.color(cats.get(i)); }
        Charts.Donut d = new Charts.Donut(a);
        Ui.add(e, d, Ui.M, 196, 0, 0, 20, 0, 12);
        d.set(dv, dc, Fmt.shortRp(total), income ? Ui.green : Ui.red, dv.length + " kategori", first);
        for (int i = 0; i < dv.length; i++) {
            final String cat = cats.get(i);
            LinearLayout q = Ui.row(a);
            q.setBackground(Ui.tap(0, 14));
            Ui.pad(q, 0, 9, 0, 9);
            Ui.add(q, Ui.emoji(a, Cats.icon(cat), dc[i], 40), 40, 40, 0, 0, 0, 12, 0);
            LinearLayout w = Ui.col(a), h = Ui.row(a);
            Ui.grow(h, Ui.one(Ui.text(a, Cats.name(cat), 14.5f, Ui.text, 7)), 0);
            Ui.add(h, Ui.text(a, Fmt.num(dv[i]), 14, income ? Ui.green : Ui.red, 7), Ui.W, Ui.W, 0, 8, 0, 0, 0);
            w.addView(h);
            LinearLayout b = Ui.row(a);
            Ui.add(b, new Charts.Bar(a, dv[i] / (float) dv[0], dc[i], first), 0, 7, 1, 0, 0, 0, 0);
            TextView pc = Ui.text(a, (dv[i] * 200 < total ? "<1" : "" + Math.round(dv[i] * 100.0 / Math.max(1, total))) + "%", 12.5f, Ui.muted, 5);
            pc.setGravity(android.view.Gravity.END);
            Ui.add(b, pc, 40, Ui.W, 0, 4, 0, 0, 0);
            Ui.add(w, b, 8);
            Ui.grow(q, w, 0);
            Ui.press(q, () -> { History.only(Cats.name(cat), mode == 1 ? s[0].substring(0, 7) : ""); a.showTab(1); });
            e.addView(q);
        }
        if (dv.length == 0) e.addView(Ui.center(Ui.text(a, "Tidak ada " + (income ? "pemasukan" : "pengeluaran") + " pada periode ini", 13.5f, Ui.muted, 5)));

        // ── tren ──
        LinearLayout t = card(10);
        t.addView(Ui.text(a, mode == 2 ? "Tren per bulan — " + s[0].substring(0, 4) : mode == 1 ? "Tren harian — " + Fmt.BULAN[Fmt.month(s[0])] : "Tren harian", 16.5f, Ui.text, 8));
        int cnt = mode == 2 ? 12 : (int) (Fmt.epoch(s[1]) - Fmt.epoch(s[0])) + 1;
        long[] ti = new long[cnt], to = new long[cnt];
        long z = Fmt.epoch(s[0]);
        for (Tx x : l) { int i = mode == 2 ? Fmt.month(x.date) - 1 : (int) (Fmt.epoch(x.date) - z); if (x.income) ti[i] += x.amount; else to[i] += x.amount; }
        Charts.Lines g = new Charts.Lines(a);
        Ui.add(t, g, Ui.M, 250, 0, 0, 14, 0, 0);
        String[] lab = new String[cnt], full = new String[cnt];
        for (int i = 0; i < cnt; i++) {
            String d1 = mode == 2 ? "" : Fmt.fromEpoch(z + i);
            lab[i] = mode == 2 ? Fmt.BLN[i + 1] : Fmt.HR[Fmt.dow(d1)] + "/" + Fmt.day(d1);
            full[i] = mode == 2 ? Fmt.BULAN[i + 1] + " " + s[0].substring(0, 4) : Fmt.HARI[Fmt.dow(d1)] + ", " + Fmt.tgl(d1);
        }
        g.set(ti, to, lab, full, first);

        TextView ex = Ui.btn(a, "Buat laporan PDF atau Excel", false, () -> a.openSub(new DataPage(a)));
        Ui.add(body, ex, 12);
    }
    private LinearLayout fig(String l, String v, int c) {
        LinearLayout x = Ui.col(a);
        x.addView(Ui.text(a, l, 13, Ui.muted, 5));
        Ui.add(x, Ui.fit(a, v, 16, c, 7), 6);
        return x;
    }
}
