package id.xdape.app;

import android.view.Gravity;
import android.view.View;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;

final class Recap extends Screen.Page {
    private static int mode = 1, off;                 // 0 = 7 hari, 1 = bulan, 2 = tahun; off = mundur berapa periode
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
        Sheet.choose(a, mode == 2 ? L.t("Pilih tahun") : mode == 1 ? L.t("Pilih bulan") : L.t("Pilih 7 hari"), o, l.indexOf(off), i -> { off = l.get(i); first = true; refresh(); });
    }

    @Override void fill() {
        final String[] s = span(off);
        LinearLayout now = Ui.row(a);
        now.setGravity(Gravity.CENTER);
        now.setBackground(Ui.tap(Ui.raised, 23));
        now.setMinimumHeight(Ui.dp(46));
        Ui.pad(now, 16, 0, 12, 0);
        now.addView(Ui.text(a, name(s), 15, Ui.text, 7));
        ImageView dn = new ImageView(a);
        dn.setImageDrawable(new Icon("chevron-down", Ui.text, Ui.dp(19), 2.6f));
        Ui.add(now, dn, 19, 19, 0, 4, 0, 0, 0);
        now.setContentDescription(L.t("Pilih periode, sekarang ") + name(s));
        Ui.press(now, this::pick);
        body.addView(header(L.t("Rekap"), now));

        LinearLayout c = Ui.row(a);
        c.setBackground(Ui.box(Ui.raised, 24));
        Ui.pad(c, 3, 3, 3, 3);
        c.addView(arrow("back", L.t("Sebelumnya"), move(-1) != off, () -> { if (move(-1) == off) return; off = move(-1); first = true; refresh(); }));
        String[] n = {L.t("7 hari"), L.t("Bulan"), L.t("Tahun")};
        for (int i = 0; i < 3; i++) {
            final int k = i;
            TextView t = Ui.center(Ui.fit(a, n[i], 15, i == mode ? Ui.INK : Ui.text, 7));
            t.setBackground(Ui.tap(i == mode ? Ui.NOTE : 0, 21));
            Ui.press(t, () -> { mode = k; off = 0; first = true; refresh(); });
            Ui.add(c, t, 0, 42, 1, 0, 0, 0, 0);
        }
        c.addView(arrow("chevron-right", L.t("Berikutnya"), off < 0, () -> { if (off < 0) { off = move(1); first = true; refresh(); } }));
        Ui.add(body, c, 10);

        final boolean hide = Store.flag("hide");
        List<Tx> l = Store.range(s[0], s[1]);
        long[] v = Store.sum(l), was = Store.sum(Store.range(span(off - 1)[0], span(off - 1)[1]));
        long net = v[0] - v[1];
        LinearLayout k = Ui.add(body, Ui.col(a), 12);
        k.setBackground(Ui.box(Ui.tema.box, 30));
        Ui.pad(k, 18, 16, 18, 16);
        k.addView(Ui.text(a, L.c("Recap", "Uang masuk"), 16, Ui.text, 7));
        Ui.add(k, Ui.fit(a, rp(v[0], hide), 30, Ui.green, 9), 1);
        Ui.add(k, new Split(a, v[0], v[1], first), Ui.M, 34, 0, 0, 10, 0, 10);
        LinearLayout r = Ui.row(a);
        Ui.grow(r, fig(L.c("Recap", "Keluar"), rp(v[1], hide), Ui.red, Gravity.START), 0);
        Ui.grow(r, fig(net < 0 ? L.t("Kurang") : L.t("Sisa"), rp(Math.abs(net), hide), net < 0 ? Ui.red : Ui.link, Gravity.END), 12);
        k.addView(r);
        if (was[1] > 0 && v[1] > 0) {
            long d = Math.round((v[1] - was[1]) * 100.0 / was[1]);
            String p = mode == 0 ? L.t("7 hari sebelumnya") : mode == 1 ? Fmt.BULAN[Fmt.month(span(off - 1)[0])] : span(off - 1)[0].substring(0, 4);
            boolean running = off == 0 && mode > 0;
            String t = d == 0 ? L.t("Pengeluaran sama dengan ") + p : L.t("Pengeluaran ") + (d > 0 ? L.t("naik ") : L.t("turun ")) + Math.abs(d) + L.t("% dibanding ") + p + (running ? L.t(" (periode ini belum selesai)") : "");
            LinearLayout z = Ui.row(a);
            Ui.add(z, Ui.icon(a, d > 0 ? "arrow-up" : "arrow-down", d > 0 ? Ui.red : Ui.green, 17), 17, 17, 0, 0, 0, 8, 0);
            Ui.grow(z, Ui.lines(Ui.text(a, t, 14, Ui.text, 7)), 0);
            Ui.add(k, z, 12);
        }
        if (l.isEmpty()) { body.addView(Ui.empty(a, "m-rekap", L.t("Belum ada data"), L.t("Tidak ada transaksi pada periode ini."))); return; }

        where(l, s, false, v[1], hide);

        // ── keluar per hari (atau per bulan) ──
        int cnt = mode == 2 ? 12 : (int) (Fmt.epoch(s[1]) - Fmt.epoch(s[0])) + 1;
        long[] ti = new long[cnt], to = new long[cnt];
        long z = Fmt.epoch(s[0]);
        for (Tx x : l) { int i = mode == 2 ? Fmt.month(x.date) - 1 : (int) (Fmt.epoch(x.date) - z); if (x.income) ti[i] += x.amount; else to[i] += x.amount; }
        String[] lab = new String[cnt], full = new String[cnt], few = new String[cnt];
        String today = Fmt.today();
        int top = 0, at = -1;
        for (int i = 0; i < cnt; i++) {
            String d1 = mode == 2 ? "" : Fmt.fromEpoch(z + i);
            lab[i] = mode == 2 ? Fmt.BLN[i + 1] : Fmt.HR[Fmt.dow(d1)] + "/" + Fmt.day(d1);
            full[i] = mode == 2 ? Fmt.BULAN[i + 1] + " " + s[0].substring(0, 4) : Fmt.HARI[Fmt.dow(d1)] + ", " + Fmt.tgl(d1);
            few[i] = mode == 2 ? Fmt.BLN[i + 1] : mode == 0 ? Fmt.HR[Fmt.dow(d1)] : i == 0 ? "1 " + Fmt.BLN[Fmt.month(d1)] : (i % 7 == 0 ? "" + (i + 1) : "");
            if (mode == 2 ? s[0].substring(0, 4).equals(today.substring(0, 4)) && i == Fmt.month(today) - 1 : d1.equals(today)) at = i;
            if (to[i] > to[top]) top = i;
        }
        if (v[1] > 0) {
            LinearLayout q = Ui.row(a);
            Ui.grow(q, Ui.fit(a, mode == 2 ? L.t("Keluar per bulan") : L.t("Keluar per hari"), 19, Ui.text, 8), 0);
            Ui.add(q, Ui.fit(a, L.t("Tertinggi ") + (mode == 2 ? Fmt.BLN[top + 1] : Fmt.day(Fmt.fromEpoch(z + top)) + " " + Fmt.BLN[Fmt.month(Fmt.fromEpoch(z + top))]) + ", " + rp(to[top], hide), 14, Ui.sub, 5), Ui.W, Ui.W, 0, 10, 0, 0, 0);
            Ui.add(body, q, 20);
            Ui.add(body, new Charts.Days(a, to, few, at, mode == 2 ? "" : L.t("Hari ini"), first), Ui.M, 158, 0, 0, 10, 0, 0);
        }

        where(l, s, true, v[0], hide);

        // ── tren rinci ──
        Ui.add(body, Ui.text(a, mode == 2 ? L.t("Tren per bulan — ") + s[0].substring(0, 4) : mode == 1 ? L.t("Tren harian — ") + Fmt.BULAN[Fmt.month(s[0])] : L.t("Tren harian"), 19, Ui.text, 8), 24);
        Charts.Lines g = new Charts.Lines(a);
        Ui.add(body, g, Ui.M, 250, 0, 0, 12, 0, 0);
        g.set(ti, to, lab, full, first);

        Ui.add(body, Ui.btn(a, L.t("Buat laporan PDF atau Excel"), false, () -> a.openSub(new DataPage(a))), 18);
    }
    private static String rp(long n, boolean hide) { return hide ? "Rp ••••••" : Fmt.rp(n); }

    /** Ke mana uang pergi, atau dari mana uang masuk: satu baris batang per kategori. */
    private void where(List<Tx> l, final String[] s, boolean income, long total, boolean hide) {
        final HashMap<String, Long> map = new HashMap<>();
        for (Tx t : l) if (t.income == income) { Long o = map.get(t.cat); map.put(t.cat, (o == null ? 0 : o) + t.amount); }
        if (map.isEmpty()) return;
        ArrayList<String> cats = new ArrayList<>(map.keySet());
        Collections.sort(cats, (x, y) -> Long.compare(map.get(y), map.get(x)));
        Ui.add(body, Ui.text(a, income ? L.t("Dari mana uang masuk") : L.t("Ke mana uang pergi"), 19, Ui.text, 8), Ui.M, Ui.W, 0, 0, 20, 0, 4);
        long most = map.get(cats.get(0));
        for (final String cat : cats) {
            long n = map.get(cat);
            LinearLayout q = Ui.row(a);
            q.setMinimumHeight(Ui.dp(44));
            Ui.add(q, Cats.badge(a, cat, 30), 30, 30, 0, 0, 0, 10, 0);
            Ui.add(q, Ui.fit(a, Cats.brief(cat), 15, Ui.text, 7), 92, Ui.W, 0, 0, 0, 8, 0);
            Ui.add(q, new Charts.Bar(a, n / (float) most, Cats.hue(cat), first), 0, 14, 1, 0, 0, 10, 0);
            LinearLayout w = Ui.col(a);
            TextView v = Ui.fit(a, rp(n, hide), 15, Ui.text, 8), p = Ui.text(a, (n * 200 < total ? "<1" : "" + Math.round(n * 100.0 / Math.max(1, total))) + "%", 12.5f, Ui.sub, 5);
            v.setGravity(Gravity.END); p.setGravity(Gravity.END);
            w.addView(v, new LinearLayout.LayoutParams(Ui.M, Ui.W));
            w.addView(p, new LinearLayout.LayoutParams(Ui.M, Ui.W));
            Ui.add(q, w, 100, Ui.W, 0, 0, 0, 0, 0);
            Ui.press(q, () -> { History.only(Cats.say(cat), mode == 1 ? s[0].substring(0, 7) : ""); a.showTab(1); });
            body.addView(q);
        }
    }
    private View arrow(String icon, String label, boolean on, Runnable go) {
        ImageView i = new ImageView(a);
        i.setImageDrawable(new Icon(icon, on ? Ui.text : Ui.tema.off, Ui.dp(22), 2.6f));
        i.setScaleType(ImageView.ScaleType.CENTER);
        i.setContentDescription(label);
        Ui.press(i, go);
        i.setLayoutParams(new LinearLayout.LayoutParams(Ui.dp(44), Ui.dp(42)));
        return i;
    }
    private LinearLayout fig(String l, String v, int c, int side) {
        LinearLayout x = Ui.col(a);
        TextView n = Ui.text(a, l, 14, Ui.sub, 5), m = Ui.fit(a, v, 19, c, 9);
        n.setGravity(side); m.setGravity(side);
        x.addView(n, new LinearLayout.LayoutParams(Ui.M, Ui.W));
        x.addView(m, new LinearLayout.LayoutParams(Ui.M, Ui.W));
        return x;
    }

    /** Satu batang: bagian uang masuk yang sudah keluar (merah) dan yang masih tersisa (warna tema). */
    private static final class Split extends View {
        private final float part;
        private float t = 1;
        private final android.graphics.Paint p = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
        private final android.graphics.Path q = new android.graphics.Path();
        private final android.graphics.RectF r = new android.graphics.RectF();
        Split(MainActivity a, long in, long out, boolean anim) {
            super(a);
            part = in <= 0 ? out > 0 ? 1 : -1 : Math.min(1, out / (float) in);
            setContentDescription(in > 0 ? L.c("Recap", "Keluar ") + Math.round(out * 100.0 / in) + L.t(" persen dari uang masuk") : L.t("Belum ada uang masuk"));
            if (anim) Charts.run(this, f -> t = f, 600);
        }
        private void piece(android.graphics.Canvas c, float x, float y, float a, float b, int color) {
            if (y - x < 1) return;
            r.set(x, 0, y, getHeight());
            q.reset();
            q.addRoundRect(r, new float[]{a, a, b, b, b, b, a, a}, android.graphics.Path.Direction.CW);
            p.setColor(color);
            c.drawPath(q, p);
        }
        @Override protected void onDraw(android.graphics.Canvas c) {
            float w = getWidth(), R = getHeight() / 2f, s = Ui.dp(5);
            if (part < 0) { piece(c, 0, w, R, R, Ui.raised); return; }
            float x = w * part * t, g = Ui.dp(1.5f);
            if (part >= 1) { piece(c, 0, Math.max(2 * R, x), R, R, 0xfff0796a); return; }
            if (part <= 0) { piece(c, 0, w, R, R, Ui.NOTE); return; }
            x = Math.max(R, Math.min(w - R, x));
            piece(c, 0, x - g, R, s, 0xfff0796a);
            piece(c, x + g, w, s, R, Ui.NOTE);
        }
    }
}
