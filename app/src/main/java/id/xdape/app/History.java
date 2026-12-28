package id.xdape.app;

import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.BaseAdapter;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.TreeSet;

final class History extends Screen {
    static String ym = Fmt.today().substring(0, 7);      // "" = semua waktu
    static int kind;                                      // 0 semua, 1 masuk, 2 keluar, 3 belum terkirim
    static String query = "";

    private final ArrayList<Object> rows = new ArrayList<>();
    private LinearLayout top, chips;
    private TextView month, sum;
    private EditText search;
    private FrameLayout holder;
    private ListView list;
    private View none;
    private final Ad ad = new Ad();
    History(MainActivity a) { super(a, 1); }

    static void only(String q, String month) { query = q; ym = month; kind = 0; }

    @Override View build() {
        LinearLayout p = Ui.col(a);
        top = Ui.col(a);
        Ui.pad(top, 18, 10, 18, 6);
        LinearLayout h = header("Riwayat", null);
        top.addView(h);
        LinearLayout m = Ui.row(a);
        m.setBackground(Ui.box(Ui.surface, 17));
        Ui.add(m, Ui.iconBtn(a, "back", Ui.text, "Bulan sebelumnya", () -> step(-1)), 48, 48, 0, 0, 0, 0, 0);
        month = Ui.center(Ui.text(a, "", 15.5f, Ui.text, 7));
        month.setMinHeight(Ui.dp(48));
        Ui.press(month, this::pick);
        Ui.grow(m, month, 0);
        Ui.add(m, Ui.iconBtn(a, "chevron-right", Ui.text, "Bulan berikutnya", () -> step(1)), 48, 48, 0, 0, 0, 0, 0);
        Ui.add(top, m, 8);
        FrameLayout f = new FrameLayout(a);
        search = Form.input(a, "Cari catatan atau kategori", InputType.TYPE_CLASS_TEXT, 60);
        Ui.size(search, 15);
        search.setMinHeight(Ui.dp(48));
        Ui.pad(search, 46, 0, 14, 0);
        search.setText(query);
        Form.watch(search, () -> { query = search.getText().toString().trim(); rebuild(); });
        f.addView(search, Ui.fl(Ui.M, Ui.W, 0));
        f.addView(Ui.icon(a, "search", Ui.muted, 19), Ui.fl(48, 48, Gravity.START | Gravity.CENTER_VERTICAL));
        Ui.add(top, f, 8);
        HorizontalScrollView hs = new HorizontalScrollView(a);
        hs.setHorizontalScrollBarEnabled(false);
        chips = Ui.row(a);
        hs.addView(chips);
        Ui.add(top, hs, 10);
        sum = Ui.fit(a, "", 13.5f, Ui.sub, 5);
        Ui.add(top, sum, Ui.M, Ui.W, 0, 4, 12, 4, 2);
        p.addView(top);
        holder = new FrameLayout(a);
        list = new ListView(a);
        list.setDivider(null);
        list.setSelector(Ui.none());
        list.setClipToPadding(false);
        list.setVerticalScrollBarEnabled(false);
        Ui.pad(list, 12, 0, 12, 116);
        list.setAdapter(ad);
        list.setOnItemClickListener((x, v, i, id) -> { if (i < rows.size() && rows.get(i) instanceof Tx) { Tx t = (Tx) rows.get(i); a.openForm(t, t.income); } });
        holder.addView(list, Ui.fl(Ui.M, Ui.M, 0));
        p.addView(holder, new LinearLayout.LayoutParams(Ui.M, 0, 1));
        refresh();
        return p;
    }
    private void step(int n) {
        ym = ym.length() == 0 ? Fmt.today().substring(0, 7) : Fmt.ymPlus(ym, n);
        rebuild();
        list.setSelection(0);
    }
    private void pick() {
        TreeSet<String> s = new TreeSet<>(java.util.Collections.reverseOrder());
        s.add(Fmt.today().substring(0, 7));
        for (Tx t : Store.txs) s.add(t.date.substring(0, 7));
        final ArrayList<String> k = new ArrayList<>(s);
        k.add(0, "");
        String[] o = new String[k.size()];
        for (int i = 0; i < o.length; i++) o[i] = i == 0 ? "Semua waktu" : Fmt.ymLabel(k.get(i));
        Sheet.choose(a, "Pilih bulan", o, k.indexOf(ym), i -> { ym = k.get(i); rebuild(); list.setSelection(0); });
    }
    @Override void refresh() {
        if (list == null) return;
        if (!search.getText().toString().trim().equals(query)) search.setText(query);
        rebuild();
    }
    @Override void room(int bottom) { if (list != null) list.setPadding(Ui.dp(12), 0, Ui.dp(12), Ui.dp(104) + bottom); }
    @Override void sync() { ad.notifyDataSetChanged(); }

    private void rebuild() {
        month.setText(ym.length() == 0 ? "Semua waktu" : Fmt.ymLabel(ym));
        boolean stuck = Store.pending() > 0 && Store.syncError.length() > 0;
        if (!stuck && kind == 3) kind = 0;
        chips.removeAllViews();
        String[] n = {"Semua", "Masuk", "Keluar", "Belum terkirim"};
        for (int i = 0; i < (stuck ? 4 : 3); i++) {
            final int k = i;
            Ui.add(chips, Ui.chip(a, n[i], kind == i, () -> { kind = k; rebuild(); list.setSelection(0); }), Ui.W, Ui.W, 0, i == 0 ? 0 : 8, 0, 0, 0);
        }
        rows.clear();
        String q = query.toLowerCase();
        long in = 0, out = 0;
        int cnt = 0;
        Day d = null;
        for (Tx t : Store.txs) {
            if (kind == 1 && !t.income || kind == 2 && t.income || kind == 3 && t.synced) continue;
            if (kind != 3 && ym.length() > 0 && !t.date.startsWith(ym)) continue;       // yang belum terkirim tampil dari bulan mana pun
            if (q.length() > 0 && !t.matches(q)) continue;
            if (d == null || !d.date.equals(t.date)) { d = new Day(t.date); rows.add(d); }
            d.net += t.signed();
            rows.add(t);
            cnt++;
            if (t.income) in += t.amount; else out += t.amount;
        }
        boolean hide = Store.flag("hide");
        sum.setText(cnt == 0 ? "" : Fmt.num(cnt) + " transaksi" + (hide ? "" : "  ·  +" + Fmt.num(in) + "  ·  -" + Fmt.num(out)));
        ad.notifyDataSetChanged();
        if (none != null) { holder.removeView(none); none = null; }
        if (cnt == 0) {
            none = q.length() > 0 ? Ui.empty(a, "search", "Tidak ditemukan", "Coba kata lain, atau tekan nama bulan lalu pilih Semua waktu.")
                    : Ui.empty(a, "clipboard-list", "Belum ada transaksi", ym.length() == 0 ? "Tekan tombol + untuk mencatat." : "Tidak ada catatan di " + Fmt.ymLabel(ym) + ".");
            holder.addView(none, Ui.fl(Ui.M, Ui.W, Gravity.TOP));
        }
    }

    private static final class Day { final String date; long net; Day(String d) { date = d; } }

    private final class Ad extends BaseAdapter {
        @Override public int getCount() { return rows.size(); }
        @Override public Object getItem(int i) { return rows.get(i); }
        @Override public long getItemId(int i) { return i; }
        @Override public int getViewTypeCount() { return 2; }
        @Override public int getItemViewType(int i) { return rows.get(i) instanceof Day ? 0 : 1; }
        @Override public boolean isEnabled(int i) { return rows.get(i) instanceof Tx; }
        @Override public boolean areAllItemsEnabled() { return false; }
        @Override public View getView(int i, View v, ViewGroup p) {
            Object o = rows.get(i);
            if (o instanceof Day) {
                Day d = (Day) o;
                LinearLayout l = (LinearLayout) v;
                if (l == null) {
                    l = Ui.row(a);
                    Ui.pad(l, 10, 18, 12, 8);
                    Ui.grow(l, Ui.text(a, "", 13.5f, Ui.sub, 7), 0);
                    l.addView(Ui.text(a, "", 13, Ui.muted, 5));
                }
                ((TextView) l.getChildAt(0)).setText(Fmt.hari(d.date));
                ((TextView) l.getChildAt(1)).setText(Store.flag("hide") ? "" : (d.net >= 0 ? "+" : "-") + Fmt.num(d.net));
                return l;
            }
            TxRow r = (TxRow) v;
            if (r == null) r = new TxRow(a);
            boolean up = i == 0 || rows.get(i - 1) instanceof Day, dn = i + 1 >= rows.size() || rows.get(i + 1) instanceof Day;
            float a1 = Ui.dp(up ? 20 : 0), b1 = Ui.dp(dn ? 20 : 0);
            android.graphics.drawable.GradientDrawable g = Ui.box(Ui.surface, 0);
            g.setCornerRadii(new float[]{a1, a1, a1, a1, b1, b1, b1, b1});
            r.setBackground(g);
            r.bind((Tx) o, false);
            return r;
        }
    }
}
