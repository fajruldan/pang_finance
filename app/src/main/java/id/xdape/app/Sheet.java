package id.xdape.app;

import android.content.Context;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** Lembar yang naik dari bawah. full = setinggi layar (dipakai form transaksi). */
class Sheet extends FrameLayout {
    final MainActivity a;
    final LinearLayout body, panel, foot;
    final ScrollView scroll;
    private final View scrim;
    private final boolean full;
    boolean closing;
    boolean locked;                    // kalau sudah berisi, hanya bisa ditutup lewat tombol X
    java.util.function.BooleanSupplier filled;
    private final android.widget.ImageView shut;
    Runnable onClose;

    Sheet(MainActivity a, String title, boolean full) {
        super(a);
        this.a = a;
        this.full = full;
        scrim = new View(a);
        scrim.setBackgroundColor(Ui.dark ? 0xb3000000 : 0x80081016);
        scrim.setOnClickListener(v -> { if (!full) a.back(); });
        addView(scrim, Ui.fl(Ui.M, Ui.M, 0));
        panel = Ui.col(a);
        panel.setClickable(true);
        android.graphics.drawable.GradientDrawable g = Ui.box(full ? Ui.bg : Ui.sheet, 0);
        if (Ui.dark && !full) g.setStroke(Ui.dp(1), Ui.line);
        float r = Ui.dp(full ? 0 : 32);
        g.setCornerRadii(new float[]{r, r, r, r, 0, 0, 0, 0});
        panel.setBackground(g);
        FrameLayout.LayoutParams lp = Ui.fl(Ui.M, full ? Ui.M : Ui.W, Gravity.BOTTOM);
        addView(panel, lp);
        fitEdges();
        head = Ui.row(a);
        Ui.pad(head, 20, full ? 10 : 18, 10, 6);
        name = Ui.grow(head, Ui.text(a, title, 23, Ui.text, 8), 0);
        shut = Ui.iconBtn(a, "x", Ui.sub, L.t("Tutup"), () -> a.close(this));
        shut.setImageDrawable(new Icon("x", Ui.red, Ui.dp(27), 4f));          // X merah tebal tanpa kotak
        Ui.add(head, shut, 48, 48, 0, 8, 0, 0, 0);
        panel.addView(head);
        scroll = new ScrollView(a);
        scroll.setVerticalScrollBarEnabled(false);
        body = Ui.col(a);
        Ui.pad(body, 20, 6, 20, 20);
        scroll.addView(body);
        panel.addView(scroll, new LinearLayout.LayoutParams(Ui.M, full ? 0 : Ui.W, 1));
        foot = Ui.col(a);
        Ui.pad(foot, 20, 8, 20, 16);
        foot.setVisibility(GONE);
        panel.addView(foot);
    }
    /** Kalau sudah ada isinya, gerakan kembali tidak menutup lembar ini supaya isian tidak hilang. */
    void lock(java.util.function.BooleanSupplier filled) {
        locked = true;
        this.filled = filled;
    }
    private final LinearLayout head;
    private final TextView name;
    private LinearLayout crown;
    /** Bagian atas berwarna: X di kiri, judul di tengah, tombol lain di kanan, lalu isi tambahan di bawahnya. */
    LinearLayout crown(View right) {
        crown = Ui.col(a);
        android.graphics.drawable.GradientDrawable g = Ui.box(Ui.tema.hero, 0);
        float r = Ui.dp(40);
        g.setCornerRadii(new float[]{0, 0, 0, 0, r, r, r, r});
        crown.setBackground(g);
        panel.removeView(head);
        head.removeAllViews();
        Ui.pad(head, 0, 0, 0, 0);
        shut.setImageDrawable(new Icon("x", Ui.red, Ui.dp(25), 4f));
        shut.setBackground(Ui.tap(Ui.tema.card, 23));
        Ui.add(head, shut, 46, 46, 0, 0, 0, 0, 0);
        Ui.size(name, 20);
        Ui.grow(head, Ui.center(name), 0);
        Ui.add(head, right == null ? new View(a) : right, 46, 46, 0, 0, 0, 0, 0);
        crown.addView(head, new LinearLayout.LayoutParams(Ui.M, Ui.W));
        panel.addView(crown, 0, new LinearLayout.LayoutParams(Ui.M, Ui.W));
        fitEdges();
        return crown;
    }
    Runnable edges;                    // dipanggil setelah tepi layar atau keyboard berubah
    void footer(View v) { foot.setVisibility(VISIBLE); foot.addView(v, new LinearLayout.LayoutParams(Ui.M, Ui.W)); }

    void fitEdges() {
        panel.setPadding(a.left, full && crown == null ? a.top : 0, a.right, a.bottom);
        if (crown != null) crown.setPadding(Ui.dp(20), a.top + Ui.dp(8), Ui.dp(20), Ui.dp(12));
        if (edges != null) edges.run();
        if (full) return;
        LayoutParams lp = (LayoutParams) panel.getLayoutParams();
        lp.topMargin = a.top + Ui.dp(28);
        panel.setLayoutParams(lp);
    }

    void enter() {
        scrim.setAlpha(0);
        scrim.animate().alpha(1).setDuration(220).start();
        panel.setTranslationY(a.getResources().getDisplayMetrics().heightPixels * .6f);
        panel.animate().translationY(0).setDuration(320).setInterpolator(Ui.OUT).start();
    }
    void leave() {
        if (closing) return;
        closing = true;
        if (onClose != null) onClose.run();
        scrim.animate().alpha(0).setDuration(200).start();
        panel.animate().translationY(panel.getHeight()).setDuration(220).withEndAction(() -> { ViewGroup p = (ViewGroup) getParent(); if (p != null) p.removeView(this); }).start();
    }

    // ── bentuk siap pakai ──
    static void confirm(final MainActivity a, String title, String msg, String ok, boolean danger, int wait, final Runnable yes) {
        final Sheet s = new Sheet(a, title, false);
        s.body.addView(Ui.lines(Ui.text(a, msg, 16, Ui.sub, 5)));
        LinearLayout r = Ui.row(a);
        Ui.grow(r, Ui.btn(a, L.t("Batal"), false, a::back), 0);
        final Runnable go = () -> { if (!s.closing) { a.close(s); yes.run(); } };
        final TextView b = danger ? Ui.danger(a, ok, go) : Ui.btn(a, ok, true, go);
        Ui.grow(r, b, 10);
        s.footer(r);
        if (wait > 0) count(b, ok, wait);
        a.open(s);
    }
    private static void count(final TextView b, final String ok, final int n) {
        b.setEnabled(n == 0);
        b.setAlpha(n == 0 ? 1 : .5f);
        b.setText(n == 0 ? ok : ok + " (" + n + ")");
        if (n > 0) App.main.postDelayed(() -> count(b, ok, n - 1), 1000);
    }

    interface Pick { void on(int i); }
    static void choose(final MainActivity a, String title, String[] opt, int sel, final Pick p) {
        final Sheet s = new Sheet(a, title, false);
        rows(s, s.body, opt, sel, null, "", p);
        a.open(s);
    }
    /** Pilihan panjang dengan kolom pencarian di atasnya. find = kata yang ikut dicari untuk tiap pilihan. */
    static void choose(final MainActivity a, String title, String hint, final String[] opt, final String[] find, final int sel, final Pick p) {
        final Sheet s = new Sheet(a, title, false);
        LinearLayout f = Ui.row(a);
        f.setBackground(Ui.box(Ui.surface, 18));
        Ui.pad(f, 16, 0, 8, 0);
        Ui.add(f, Ui.icon(a, "search", Ui.sub, 20), 21, 21, 0, 0, 0, 10, 0);
        final android.widget.EditText e = Form.input(a, hint, android.text.InputType.TYPE_CLASS_TEXT, 40);
        e.setBackground(null);
        e.setMinHeight(Ui.dp(50));
        Ui.pad(e, 0, 0, 8, 0);
        Ui.grow(f, e, 0);
        LinearLayout.LayoutParams m = new LinearLayout.LayoutParams(Ui.M, Ui.W);
        m.setMargins(Ui.dp(20), Ui.dp(4), Ui.dp(20), Ui.dp(4));
        s.panel.addView(f, 1, m);                                // di luar bagian yang digulir: selalu terlihat
        s.panel.getLayoutParams().height = Ui.M;                 // tinggi tetap, supaya kolomnya tidak melompat saat hasilnya sedikit
        rows(s, s.body, opt, sel, find, "", p);
        Form.watch(e, () -> { rows(s, s.body, opt, sel, find, e.getText().toString().trim().toLowerCase(), p); s.scroll.scrollTo(0, 0); });
        a.open(s);
    }
    private static void rows(final Sheet s, LinearLayout body, String[] opt, int sel, String[] find, String q, final Pick p) {
        final MainActivity a = s.a;
        body.removeAllViews();
        for (int i = 0; i < opt.length; i++) {
            final int k = i;
            if (q.length() > 0 && !find[i].contains(q)) continue;
            LinearLayout r = Ui.row(a);
            r.setBackground(Ui.tap(i == sel ? Ui.raised : 0, 18));
            r.setMinimumHeight(Ui.dp(52));
            Ui.pad(r, 14, 0, 14, 0);
            Ui.grow(r, Ui.text(a, opt[i], 16, i == sel ? Ui.link : Ui.text, i == sel ? 7 : 5), 0);
            if (i == sel) Ui.add(r, Ui.icon(a, "check", Ui.link, 20), 22, 22, 0, 0, 0, 0, 0);
            Ui.press(r, () -> { a.close(s); p.on(k); });
            Ui.add(body, r, 2);
        }
        if (body.getChildCount() == 0) Ui.add(body, Ui.center(Ui.text(a, L.t("Tidak ada layanan yang cocok"), 15, Ui.muted, 5)), 28);
    }
}
