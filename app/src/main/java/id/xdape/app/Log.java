package id.xdape.app;

import android.text.InputType;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.net.URLEncoder;
import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.Locale;
import java.util.TimeZone;

/** Log aktivitas dari server: siapa, apa, kapan, dari perangkat mana. */
final class Log extends Screen.Page {
    private static final String[] F = {"all", "tx", "login"}, N = {"Semua", "Transaksi", "Login"};
    private int f, ticket;
    private String q = "";
    private LinearLayout chips, list;
    private TextView more;
    private long before;
    Log(MainActivity a) { super(a, 4); }
    @Override boolean sub() { return true; }
    @Override void refresh() { if (body != null && first) super.refresh(); }      // data transaksi berubah tidak mengubah daftar log

    @Override void fill() {
        body.addView(header(L.t("Log aktivitas"), null));
        final EditText e = Form.input(a, L.t("Cari transaksi, perangkat, IP"), InputType.TYPE_CLASS_TEXT, 60);
        Ui.size(e, 15);
        Ui.add(body, e, 8);
        final Runnable go = () -> { String s = e.getText().toString().trim(); if (!s.equals(q)) { q = s; load(true); } };
        Form.watch(e, () -> { App.main.removeCallbacks(go); App.main.postDelayed(go, 400); });
        chips = Ui.row(a);
        Ui.add(body, chips, 10);
        chips();
        list = Ui.col(a);
        Ui.add(body, list, 6);
        more = Ui.btn(a, L.t("Muat lagi"), false, () -> load(false));
        more.setVisibility(android.view.View.GONE);
        Ui.add(body, more, 14);
        load(true);
    }
    private void chips() {
        chips.removeAllViews();
        for (int i = 0; i < 3; i++) { final int k = i; Ui.add(chips, Ui.chip(a, L.t(N[i]), i == f, () -> { f = k; chips(); load(true); }), Ui.W, Ui.W, 0, i == 0 ? 0 : 8, 0, 0, 0); }
    }
    private void load(final boolean reset) {
        final int t = ++ticket;
        if (reset) { before = 0; list.removeAllViews(); Ui.add(list, Ui.center(Ui.text(a, L.t("Memuat..."), 14, Ui.muted, 5)), 30); }
        more.setVisibility(android.view.View.GONE);
        final int g = Store.gen();
        App.web.execute(() -> {
            JSONObject d = null;
            String err = "";
            try { d = Api.call("activity?limit=30&filter=" + F[f] + (q.length() > 0 ? "&q=" + URLEncoder.encode(q, "UTF-8") : "") + (before > 0 ? "&before=" + before : ""), "GET", null); }
            catch (Api.Err e) { if (e.status == 401) { Store.kicked(g, L.t("Sesi sudah berakhir. Silakan masuk lagi.")); return; } err = e.getMessage(); }
            catch (java.io.UnsupportedEncodingException e) { err = L.t("Gagal memuat"); }
            final JSONObject r = d; final String er = err;
            App.main.post(() -> { if (t == ticket) show(r, er, reset); });
        });
    }
    private void show(JSONObject d, String err, boolean reset) {
        if (reset) list.removeAllViews();
        if (d == null) {
            if (reset) list.addView(Ui.empty(a, "wifi-off", L.t("Log belum bisa dimuat"), err)); else { a.toast(err, true); more.setVisibility(android.view.View.VISIBLE); }
            return;
        }
        JSONArray l = d.optJSONArray("logs");
        if (reset && (l == null || l.length() == 0)) { list.addView(Ui.empty(a, "list-checks", q.length() > 0 ? L.t("Tidak ditemukan") : L.t("Belum ada aktivitas"), q.length() > 0 ? L.t("Coba kata lain.") : L.t("Login dan perubahan transaksi akan muncul di sini."))); return; }
        for (int i = 0; l != null && i < l.length(); i++) { JSONObject o = l.optJSONObject(i); row(o); before = o.optLong("id"); }
        more.setVisibility(d.optBoolean("hasMore") ? android.view.View.VISIBLE : android.view.View.GONE);
    }
    private static String s(JSONObject o, String k) { return o.isNull(k) ? "" : o.optString(k); }
    static long time(String iso) {
        SimpleDateFormat p = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US);
        p.setTimeZone(TimeZone.getTimeZone("UTC"));
        try { return p.parse(iso).getTime(); } catch (ParseException e) { return 0; }
    }
    private void row(JSONObject o) {
        String k = s(o, "kind"), ic, title;
        boolean tx = k.startsWith("tx_"), bad = k.equals("login_gagal") || k.equals("terkunci"), in = "income".equals(s(o, "txType"));
        if (tx) {
            ic = k.equals("tx_add") ? "plus" : k.equals("tx_edit") ? "pencil" : "trash-2";
            title = (k.equals("tx_add") ? L.t("Ditambah: ") : k.equals("tx_edit") ? L.t("Diubah: ") : L.t("Dihapus: ")) + (s(o, "desc").length() > 0 ? L.title(L.log(s(o, "desc"))) : L.t("Transaksi"));
        } else {
            ic = k.equals("login") ? "circle-check" : k.equals("logout") ? "log-out" : k.equals("terkunci") ? "lock" : "triangle-alert";
            title = k.equals("login") ? L.t("Login berhasil") : k.equals("logout") ? L.t("Logout") : k.equals("terkunci") ? L.t("Akun dikunci sementara") : L.t("Login gagal, password salah");
        }
        LinearLayout r = Ui.row(a), t = Ui.col(a);
        r.setGravity(android.view.Gravity.TOP);
        r.setBackground(Ui.box(Ui.surface, 18));
        Ui.pad(r, 14, 14, 14, 14);
        boolean del = k.equals("tx_delete");
        android.widget.ImageView i = Ui.icon(a, ic, bad || del ? Ui.red : Ui.link, 18);
        i.setBackground(Ui.box(bad || del ? Ui.redBg : Ui.raised, 14));
        Ui.add(r, i, 36, 36, 0, 0, 0, 12, 0);
        t.addView(Ui.text(a, title, 14.5f, bad ? Ui.red : Ui.text, 7));
        long amt = o.optLong("amount");
        if (tx && amt > 0) Ui.add(t, Ui.text(a, (in ? "+" : "-") + Fmt.rp(amt) + (s(o, "cat").length() > 0 ? " · " + Cats.say(s(o, "cat")) : ""), 15, in ? Ui.green : Ui.sub, 8), 6);
        if (s(o, "note").length() > 0) Ui.add(t, Ui.lines(Ui.text(a, L.log(s(o, "note")), 14, Ui.sub, 5)), 6);
        long w = time(s(o, "at"));
        Ui.add(t, Ui.lines(Ui.text(a, (w > 0 ? Fmt.waktu(w) : "") + " · " + s(o, "by") + (s(o, "device").length() > 0 ? "\n" + s(o, "device") : "") + (s(o, "ip").length() > 0 ? " · " + s(o, "ip") : ""), 13.5f, Ui.muted, 5)), 6);
        Ui.grow(r, t, 0);
        Ui.add(list, r, 8);
    }
}
