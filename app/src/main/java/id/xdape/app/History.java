package id.xdape.app;

import android.animation.ValueAnimator;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.AbsListView;
import android.widget.BaseAdapter;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.TextView;

import java.util.ArrayList;

final class History extends Screen {
    static String ym = Fmt.today().substring(0, 7);      // "" = semua waktu
    static int kind;                                      // 0 semua, 1 masuk, 2 keluar, 3 belum terkirim
    static String query = "", wallet = "";              // wallet: hanya satu dompet, "" = semua dompet
    private static String day = "";                        // satu tanggal yang dipilih di kalender
    private boolean cal;
    private TextView[] mode = new TextView[2];
    private FrameLayout find;

    private final ArrayList<Object> rows = new ArrayList<>();
    private LinearLayout top, chips;
    private android.widget.ImageView next, prev;
    private TextView month, sum, sumIn, sumOut;
    private EditText search;
    private FrameLayout holder;
    private ListView list;
    private final Ad ad = new Ad();
    History(MainActivity a) { super(a, 1); }

    static void only(String q, String month) { query = q; ym = month; day = ""; kind = 0; wallet = ""; Store.setFlag("kalender", false); }
    static void walletOnly(String id) { only("", ""); wallet = id; }

    @Override View build() {
        LinearLayout p = Ui.col(a);
        top = Ui.col(a);
        Ui.pad(top, 20, 12, 20, 6);
        cal = Store.flag("kalender");
        LinearLayout sw = Ui.row(a);
        sw.setBackground(Ui.box(Ui.raised, 24));
        Ui.pad(sw, 3, 3, 3, 3);
        String[] nm = {L.t("Daftar"), L.t("Kalender")};
        for (int i = 0; i < 2; i++) {
            final boolean k = i == 1;
            mode[i] = Ui.center(Ui.fit(a, nm[i], 15, Ui.text, 7));
            Ui.pad(mode[i], 15, 0, 15, 0);
            Ui.press(mode[i], () -> { Store.setFlag("kalender", k); Store.setFlag("kal_tutup", false); day = ""; rebuild(); list.setSelection(0); });
            Ui.add(sw, mode[i], Ui.W, 42, 0, 0, 0, 0, 0);
        }
        LinearLayout h = header(L.t("Riwayat"), sw);
        top.addView(h);
        LinearLayout m = Ui.row(a);
        m.setBackground(Ui.box(Ui.surface, 24));
        prev = Ui.iconBtn(a, "back", Ui.text, L.t("Bulan sebelumnya"), () -> step(-1));
        Ui.add(m, prev, 48, 48, 0, 0, 0, 0, 0);
        month = Ui.fit(a, "", 17, Ui.text, 7);
        LinearLayout mid = Ui.row(a);
        mid.setGravity(Gravity.CENTER);
        mid.setMinimumHeight(Ui.dp(48));
        android.widget.ImageView cl = new android.widget.ImageView(a);
        cl.setImageDrawable(new Icon("m-riwayat", Ui.link, Ui.dp(19), 2.3f));
        Ui.add(mid, cl, 19, 19, 0, 0, 0, 7, 0);
        mid.addView(month);
        mid.setContentDescription(L.t("Pilih tanggal atau bulan"));
        Ui.press(mid, this::pick);
        Ui.grow(m, mid, 0);
        next = Ui.iconBtn(a, "chevron-right", Ui.text, L.t("Bulan berikutnya"), () -> step(1));
        Ui.add(m, next, 48, 48, 0, 0, 0, 0, 0);
        Ui.add(top, m, 10);
        FrameLayout f = find = new FrameLayout(a);
        search = Form.input(a, L.t("Cari catatan atau kategori"), InputType.TYPE_CLASS_TEXT, 60);
        search.setBackground(Ui.box(Ui.surface, 24));
        search.setMinHeight(Ui.dp(48));
        Ui.pad(search, 48, 0, 16, 0);
        search.setText(query);
        Form.watch(search, () -> { query = search.getText().toString().trim(); rebuild(); });
        f.addView(search, Ui.fl(Ui.M, Ui.W, 0));
        f.addView(Ui.icon(a, "search", Ui.muted, 21), Ui.fl(48, 48, Gravity.START | Gravity.CENTER_VERTICAL));
        Ui.add(top, f, 10);
        LinearLayout bar = Ui.col(a);                    // ikut tergulung bersama daftar
        HorizontalScrollView hs = new HorizontalScrollView(a);
        hs.setHorizontalScrollBarEnabled(false);
        chips = Ui.row(a);
        hs.addView(chips);
        Ui.add(bar, hs, 4);
        LinearLayout sr = Ui.row(a);
        sum = Ui.one(Ui.text(a, "", 15, Ui.sub, 7));
        sumIn = Ui.one(Ui.text(a, "", 15, Ui.green, 7));
        sumOut = Ui.fit(a, "", 15, Ui.red, 7);
        sr.addView(sum);
        Ui.add(sr, sumIn, Ui.W, Ui.W, 0, 12, 0, 0, 0);
        Ui.grow(sr, sumOut, 12);
        Ui.add(bar, sr, Ui.M, Ui.W, 0, 4, 12, 4, 4);
        p.addView(top);
        holder = new FrameLayout(a);
        list = new ListView(a);
        list.setDivider(null);
        list.setSelector(Ui.none());
        list.setClipToPadding(false);
        list.setVerticalScrollBarEnabled(false);
        Ui.pad(list, 20, 0, 20, 116);
        list.addHeaderView(bar, null, false);
        list.setAdapter(ad);
        list.setOnScrollListener(new AbsListView.OnScrollListener() {
            private int first, y;
            @Override public void onScrollStateChanged(AbsListView v, int s) { }
            @Override public void onScroll(AbsListView v, int f, int n, int all) {
                if (n == 0 || !a.shows(History.this)) return;
                int t = v.getChildAt(0).getTop();
                // baris paling atas berganti: jaraknya tidak diketahui persis, cukup arahnya
                int dy = f == first ? y - t : f > first ? Ui.dp(20) : -Ui.dp(20);
                first = f; y = t;
                if (dy != 0) a.scrolled(dy, f == 0 && t >= v.getPaddingTop());
            }
        });
        list.setOnItemClickListener((x, v, at, id) -> { int i = at - list.getHeaderViewsCount(); if (i >= 0 && i < rows.size() && rows.get(i) instanceof Tx) { Tx t = (Tx) rows.get(i); a.openForm(t, t.income); } });
        holder.addView(list, Ui.fl(Ui.M, Ui.M, 0));
        p.addView(holder, new LinearLayout.LayoutParams(Ui.M, 0, 1));
        refresh();
        return p;
    }
    /** Bulan (atau tanggal) di depan yang belum punya transaksi tidak dibuka. */
    /** Sebelum bulan paling awal (Januari 2026) tidak ada apa-apa. */
    private boolean start() {
        if (ym.length() == 0) return false;
        return (day.length() > 0 && !cal ? Fmt.plus(day, -1).substring(0, 7) : Fmt.ymPlus(ym, -1)).compareTo(Kalender.low()) < 0;
    }
    private boolean end() {
        if (ym.length() == 0) return false;
        return (day.length() > 0 && !cal ? Fmt.plus(day, 1).substring(0, 7) : Fmt.ymPlus(ym, 1)).compareTo(Kalender.last()) > 0;
    }
    void step(int n) {
        if (n > 0 ? end() : start()) return;
        if (day.length() > 0 && !cal) { show(Fmt.plus(day, n)); return; }       // satu tanggal sedang dibuka: geser per hari
        ym = ym.length() == 0 ? Fmt.today().substring(0, 7) : Fmt.ymPlus(ym, n);
        day = "";
        rebuild();
        list.setSelection(0);
    }
    private void show(String d) {
        day = d;
        ym = d.substring(0, 7);
        if (kind == 3) kind = 0;
        rebuild();
        list.setSelection(0);
    }
    /** Tampilan Kalender: tekan nama bulan, daftar bulan muncul dari bawah. */
    private void months() {
        String hi = Fmt.today().substring(0, 7), lo = Fmt.ymPlus(hi, -11), min = Kalender.low();
        if (lo.compareTo(min) < 0) lo = min;
        for (Tx x : Dompet.txs()) { String m = x.date.substring(0, 7); if (m.compareTo(lo) < 0) lo = m; if (m.compareTo(hi) > 0) hi = m; }
        if (ym.compareTo(hi) > 0) hi = ym;
        if (ym.compareTo(lo) < 0) lo = ym;
        final ArrayList<String> l = new ArrayList<>();
        for (String m = hi; m.compareTo(lo) >= 0 && l.size() < 600; m = Fmt.ymPlus(m, -1)) l.add(m);
        String[] o = new String[l.size()];
        for (int i = 0; i < o.length; i++) o[i] = Fmt.ymLabel(l.get(i));
        Sheet.choose(a, L.t("Pilih bulan"), o, l.indexOf(ym), i -> { ym = l.get(i); day = ""; rebuild(); list.setSelection(0); });
    }
    /** Tampilan Daftar: tekan nama bulan, kalender muncul dan bisa pilih tanggal berapa pun. */
    private void pick() {
        if (cal) { months(); return; }
        Kalender.browse(a, ym.length() > 0 ? ym : Fmt.today().substring(0, 7), day, this::show, m -> {
            day = "";
            if (m.length() == 0) Store.setFlag("kalender", false);              // kalender selalu per bulan
            ym = m;
            rebuild();
            list.setSelection(0);
        });
    }
    @Override void refresh() {
        if (list == null) return;
        if (!search.getText().toString().trim().equals(query)) search.setText(query);
        rebuild();
    }
    @Override void room(int bottom) { if (list != null) list.setPadding(Ui.dp(20), 0, Ui.dp(20), Ui.dp(104) + bottom); }
    @Override void sync() { ad.notifyDataSetChanged(); }

    private void rebuild() {
        cal = Store.flag("kalender");
        if (cal && ym.length() == 0) ym = Fmt.today().substring(0, 7);
        if (cal && kind == 3) kind = 0;
        for (int i = 0; i < 2; i++) { boolean on = cal == (i == 1); mode[i].setBackground(on ? Ui.box(Ui.NOTE, 21) : Ui.none()); mode[i].setTextColor(on ? Ui.INK : Ui.text); }
        find.setVisibility(cal ? View.GONE : View.VISIBLE);
        month.setText(ym.length() == 0 ? L.t("Semua waktu") : day.length() > 0 && !cal ? Fmt.HARI[Fmt.dow(day)] + ", " + Fmt.tgl(day) : Fmt.ymLabel(ym));
        next.setAlpha(end() ? .25f : 1f);
        prev.setAlpha(start() ? .25f : 1f);
        boolean stuck = Store.pending() > 0 && Store.syncError.length() > 0;
        if (!stuck && kind == 3) kind = 0;
        chips.removeAllViews();
        if (!Dompet.has(wallet)) wallet = "";
        wallets(true);                                  // dompet yang sedang disaring selalu terlihat paling depan
        String[] n = {L.t("Semua"), L.t("Masuk"), L.t("Keluar"), L.t("Belum terkirim")};
        for (int i = 0; i < (stuck && !cal ? 4 : 3); i++) {
            final int k = i;
            Ui.add(chips, Ui.chip(a, n[i], kind == i, () -> { kind = k; rebuild(); list.setSelection(0); }), Ui.W, Ui.W, 0, chips.getChildCount() == 0 ? 0 : 8, 0, 0, 0);
        }
        wallets(false);
        if (day.length() > 0) Ui.add(chips, Ui.chip(a, L.t("Sebulan"), false, () -> { day = ""; rebuild(); list.setSelection(0); }), Ui.W, Ui.W, 0, 8, 0, 0, 0);
        rows.clear();
        String q = cal ? "" : query.toLowerCase();
        Month mo = cal ? new Month() : null;
        if (cal) rows.add(mo);
        long in = 0, out = 0;
        int cnt = 0;
        Day d = null;
        for (Tx t : Dompet.txs()) {
            if (kind == 1 && !t.income || kind == 2 && t.income || kind == 3 && t.synced) continue;
            if (kind != 3 && ym.length() > 0 && !t.date.startsWith(ym)) continue;       // yang belum terkirim tampil dari bulan mana pun
            if (!cal && kind != 3 && day.length() > 0 && !t.date.equals(day)) continue;
            if (wallet.length() > 0 && !Dompet.of(t).equals(wallet)) continue;
            if (q.length() > 0 && !t.matches(q)) continue;
            if (cal) { if (t.income) mo.in[Fmt.day(t.date)] += t.amount; else mo.out[Fmt.day(t.date)] += t.amount; }
            cnt++;
            if (t.income) in += t.amount; else out += t.amount;
            if (cal && day.length() > 0 && !t.date.equals(day)) continue;
            if (d == null || !d.date.equals(t.date)) { d = new Day(t.date); rows.add(d); }
            d.net += t.signed();
            if (t.income) d.in += t.amount; else d.out += t.amount;
            rows.add(t);
        }
        if (cal && rows.size() == 1) rows.add(day.length() > 0 ? L.t("Tidak ada transaksi pada ") + Fmt.tgl(day) : L.t("Belum ada transaksi di ") + Fmt.ymLabel(ym));
        boolean hide = Store.flag("hide");
        sum.setText(cnt == 0 ? "" : L.n(cnt, " transaksi"));
        sumIn.setText(cnt == 0 || hide ? "" : "+" + Fmt.num(in));
        sumOut.setText(cnt == 0 || hide ? "" : "-" + Fmt.num(out));
        if (cnt == 0 && !cal) rows.add(q.length() > 0 ? new String[]{"search", L.t("Tidak ditemukan"), L.t("Coba kata lain, atau tekan nama bulan lalu pilih Semua waktu.")}
                : new String[]{"m-riwayat", L.t("Belum ada transaksi"), ym.length() == 0 ? L.t("Tekan tombol + untuk mencatat.") : L.t("Tidak ada catatan ") + (day.length() > 0 ? L.t("pada ") + Fmt.tgl(day) : L.t("di ") + Fmt.ymLabel(ym)) + "."});
        ad.notifyDataSetChanged();
    }

    /** Tombol saring per dompet: yang sedang dipilih (sel) atau sisanya. */
    private void wallets(boolean sel) {
        if (!Dompet.on() || Dompet.actives().size() < 2) return;
        for (final String[] w : Dompet.choices()) {
            final boolean me = w[0].equals(wallet);
            if (me == sel) Ui.add(chips, Ui.chip(a, w[1] + " " + w[2], me, () -> { wallet = me ? "" : w[0]; rebuild(); list.setSelection(0); }), Ui.W, Ui.W, 0, chips.getChildCount() == 0 ? 0 : 8, 0, 0, 0);
        }
    }

    private static final class Day { final String date; long net, in, out; Day(String d) { date = d; } }

    private static final class Month { final long[] in = new long[32], out = new long[32]; }

    /** Kalender yang bisa ditutup dan dibuka lagi. */
    private final class Lipat extends LinearLayout {
        final Kalender k = new Kalender(a, true, d -> { day = d.equals(day) ? "" : d; rebuild(); });
        private final FrameLayout box = new FrameLayout(a);
        private final TextView t = Ui.fit(a, "", 15, Ui.link, 7);
        private final android.widget.ImageView arrow = new android.widget.ImageView(a);
        private ValueAnimator anim;
        Lipat() {
            super(a);
            setOrientation(VERTICAL);
            k.swipe = History.this::step;
            Ui.pad(k, 0, 8, 0, 4);
            box.addView(k, Ui.fl(Ui.M, Ui.W, 0));
            addView(box, new LayoutParams(Ui.M, Ui.W));
            LinearLayout b = Ui.row(a);
            b.setGravity(Gravity.CENTER);
            b.setMinimumHeight(Ui.dp(44));
            b.addView(t);
            arrow.setImageDrawable(new Icon("chevron-down", Ui.link, Ui.dp(18), 2.3f));
            Ui.add(b, arrow, 18, 18, 0, 6, 0, 0, 0);
            Ui.press(b, this::flip);
            addView(b, new LayoutParams(Ui.M, Ui.W));
        }
        void show() {
            boolean shut = Store.flag("kal_tutup");
            t.setText(shut ? L.t("Buka kalender") : L.t("Tutup kalender"));
            arrow.setRotation(shut ? 0 : 180);
            if (anim != null) return;
            box.setVisibility(shut ? View.GONE : View.VISIBLE);
            size(Ui.W);
        }
        private void size(int h) { ViewGroup.LayoutParams p = box.getLayoutParams(); if (p.height != h) { p.height = h; box.setLayoutParams(p); } }
        private void flip() {
            final boolean shut = !Store.flag("kal_tutup");
            Store.setFlag("kal_tutup", shut);
            final int now = box.getVisibility() == View.VISIBLE ? box.getHeight() : 0, full = k.tall();
            if (anim != null) anim.cancel();
            final ValueAnimator n = ValueAnimator.ofFloat(0, 1);
            anim = n;
            show();
            size(Math.max(1, now));
            box.setVisibility(View.VISIBLE);
            n.setDuration(220);
            n.setInterpolator(Ui.OUT);
            n.addUpdateListener(v -> {
                if (anim != n) return;
                float f = (Float) v.getAnimatedValue();
                if (f >= 1) { anim = null; show(); } else size(Math.max(1, Math.round(now + ((shut ? 0 : full) - now) * f)));
            });
            n.start();
        }
    }

    private final class Ad extends BaseAdapter {
        @Override public int getCount() { return rows.size(); }
        @Override public Object getItem(int i) { return rows.get(i); }
        @Override public long getItemId(int i) { return i; }
        @Override public int getViewTypeCount() { return 5; }
        @Override public int getItemViewType(int i) { Object o = rows.get(i); return o instanceof Day ? 0 : o instanceof Tx ? 1 : o instanceof Month ? 2 : o instanceof String ? 3 : 4; }
        @Override public boolean isEnabled(int i) { return rows.get(i) instanceof Tx; }
        @Override public boolean areAllItemsEnabled() { return false; }
        @Override public View getView(int i, View v, ViewGroup p) {
            Object o = rows.get(i);
            if (o instanceof Month) {
                Lipat l = v == null ? new Lipat() : (Lipat) v;
                l.show();
                Kalender k = l.k;
                k.max = Kalender.last();
                k.min = Kalender.low();
                k.set(ym, day, ((Month) o).in, ((Month) o).out, Store.flag("hide"));
                return l;
            }
            if (o instanceof String[]) { String[] s = (String[]) o; return Ui.empty(a, s[0], s[1], s[2]); }
            if (o instanceof String) {
                TextView t = v == null ? Ui.center(Ui.text(a, "", 16, Ui.muted, 5)) : (TextView) v;
                Ui.pad(t, 20, 30, 20, 30);
                t.setText((String) o);
                return t;
            }
            if (o instanceof Day) {
                Day d = (Day) o;
                LinearLayout l = (LinearLayout) v;
                if (l == null) {
                    l = Ui.row(a);
                    l.setMinimumHeight(Ui.dp(40));
                    Ui.pad(l, 0, 8, 0, 2);
                    Ui.grow(l, Ui.fit(a, "", 16, Ui.text, 8), 0);
                    l.addView(Ui.text(a, "", 14, Ui.green, 7));
                    Ui.add(l, Ui.text(a, "", 14, Ui.red, 7), Ui.W, Ui.W, 0, 8, 0, 0, 0);
                }
                boolean hide = Store.flag("hide");
                ((TextView) l.getChildAt(0)).setText(Fmt.hari(d.date));
                ((TextView) l.getChildAt(1)).setText(hide || d.in == 0 ? "" : "+" + Fmt.num(d.in));
                ((TextView) l.getChildAt(2)).setText(hide || d.out == 0 ? "" : "-" + Fmt.num(d.out));
                return l;
            }
            TxRow r = (TxRow) v;
            if (r == null) r = new TxRow(a);
            r.bind((Tx) o, false);
            return r;
        }
    }
}
