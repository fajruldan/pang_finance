package id.xdape.app;

import android.app.Activity;
import android.app.NotificationManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Insets;
import android.graphics.drawable.ColorDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONObject;

import java.util.ArrayList;

public class MainActivity extends Activity implements Store.Listener {
    static final int REQ_CAMERA = 1, REQ_GALLERY = 2, REQ_NOTIF = 3, REQ_FOTO_KAMERA = 4, REQ_FOTO_GALERI = 5;
    private static int lastTab;                         // diingat selama aplikasi hidup (mis. saat ganti tema)

    FrameLayout root, content;
    NavBar nav;
    private int pull;
    private long lastBack;
    private static final ArrayList<Integer> past = new ArrayList<>();      // tab yang pernah dibuka, untuk tombol kembali
    private final Screen[] tabs = new Screen[5];
    private final ArrayList<Screen> subs = new ArrayList<>();
    private final ArrayList<Sheet> sheets = new ArrayList<>();
    private Screen cur;
    private Login login;
    private View toast;
    private boolean front;
    private int fotoTry;
    private long lastPull, lastRenew, lastFoto;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        L.load();                                       // bahasa HP bisa saja baru diganti; layar dibuat ulang oleh Android
        Ui.init(this);
        getWindow().setBackgroundDrawable(new ColorDrawable(Ui.bg));
        getWindow().setNavigationBarContrastEnforced(false);
        root = new FrameLayout(this);
        setContentView(root);
        bars(!Ui.dark);
        root.setOnApplyWindowInsetsListener((v, i) -> {
            Insets x = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            inset(x.left, x.top, x.right, x.bottom, i.getInsets(WindowInsets.Type.ime()).bottom > 0);
            return WindowInsets.CONSUMED;
        });
        getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        Store.listener = this;
        boolean known = Store.uid.length() > 0 || Store.restoreUser();
        if (known && Store.idleExpired()) { logoutServer(); Reminder.logout(this, L.t("Tidak dipakai selama 7 hari")); Store.signOut(); showLogin(L.t("Anda keluar otomatis karena 7 hari tidak dipakai.")); return; }
        if (!known) { showLogin(null); return; }
        startApp();
    }

    /** Ikon jam dan baterai: gelap di atas latar terang, terang di atas latar gelap. */
    void bars(boolean darkIcons) {
        WindowInsetsController c = getWindow().getInsetsController();
        int m = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
        if (c != null) c.setSystemBarsAppearance(darkIcons ? m : 0, m);
    }

    // ── tepi layar: di Android 16 aplikasi selalu digambar sampai ke belakang bilah status dan navigasi ──
    int left, top, right, bottom;
    private boolean keyboard;
    /** Keyboard HP sedang terbuka. */
    boolean typing() { return keyboard; }
    void inset(int l, int t, int r, int b, boolean kb) { left = l; top = t; right = r; bottom = b; keyboard = kb; fitEdges(); }
    private void fitEdges() {
        if (login != null) login.view.setPadding(left, top, right, bottom);
        if (nav != null) {
            content.setPadding(left, cur != null && cur.bleed() ? 0 : top, right, keyboard ? bottom : 0);
            nav.edges(left, right, bottom);
            nav.setVisibility(keyboard || cur != null && cur.alone() ? View.GONE : View.VISIBLE);       // tidak menutupi hasil pencarian saat mengetik
        }
        if (cur != null) cur.room(keyboard ? 0 : bottom);
        for (Sheet s : sheets) s.fitEdges();
    }

    // ── masuk & keluar ──
    private void showLogin(String why) {
        root.removeAllViews();
        sheets.clear(); subs.clear(); Store.hold = false;
        cur = null; nav = null; toast = null;
        login = new Login(this, why);
        root.addView(login.view, Ui.fl(Ui.M, Ui.M, 0));
        fitEdges();
    }
    void loggedIn(JSONObject user) {
        Store.setUser(user);
        Reminder.login();
        lastTab = 0;
        past.clear();
        lastFoto = 0; fotoTry = 0;
        lastRenew = System.currentTimeMillis();                  // sesi baru saja dibuat, tidak perlu diperpanjang dulu
        Hero.period = 1;
        Form.hide(root);
        final Curtain c = new Curtain(this, true, L.t("Selamat datang"), Store.user);
        root.addView(c, Ui.fl(Ui.M, Ui.M, 0));
        bars(true);
        c.play(() -> {
            if (login != null) root.removeView(login.view);
            login = null;
            startApp();
            c.bringToFront();
        }, () -> { root.removeView(c); bars(!Ui.dark); });
    }
    void logout() {
        Sheet.confirm(this, L.t("Logout"), Store.pending() > 0
                ? L.n(Store.pending(), " perubahan belum terkirim ke database. Data itu tetap disimpan di HP ini dan dikirim saat Anda masuk lagi.")
                : L.t("Data Anda aman di database dan muncul lagi saat masuk."), L.t("Logout"), true, 0, () -> leave(null));
    }
    private void logoutServer() {
        App.net.execute(() -> {
            try { Api.call("logout", "POST", new JSONObject()); } catch (Api.Err e) { /* sesi di HP tetap dihapus */ }
            Secret.setSession("");
        });
    }
    private void leave(final String why) {
        Reminder.logout(this, why);
        Store.persistNow();
        logoutServer();
        Store.signOut();
        Form.hide(root);
        final Curtain c = new Curtain(this, false, L.t("Sampai jumpa"), why == null ? L.t("Anda sudah logout") : why);
        root.addView(c, Ui.fl(Ui.M, Ui.M, 0));
        c.bringToFront();
        bars(false);
        c.play(() -> { showLogin(why); root.addView(c); }, () -> { root.removeView(c); bars(!Ui.dark); });
    }
    /** Akun sudah dihapus di server: semua jejaknya di HP ini ikut dibuang. */
    void accountGone() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (nm != null) nm.cancelAll();
        Secret.setSession("");
        Store.wipeAccount();
        Form.hide(root);
        final Curtain c = new Curtain(this, false, L.t("Akun sudah dihapus"), L.t("Semua datanya ikut terhapus"));
        root.addView(c, Ui.fl(Ui.M, Ui.M, 0));
        c.bringToFront();
        bars(false);
        c.play(() -> { showLogin(null); root.addView(c); }, () -> { root.removeView(c); bars(!Ui.dark); });
    }
    /** Kebijakan privasi dibuka di browser. */
    void privasi() {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(Api.SITE + "privasi.html" + (L.en ? "#english" : "")))); }
        catch (android.content.ActivityNotFoundException e) { toast(Api.SITE + "privasi.html", true); }
    }
    @Override public void onKicked(String why) { if (login == null) leave(why); }

    private void startApp() {
        content = new FrameLayout(this);
        root.addView(content, 0, Ui.fl(Ui.M, Ui.M, 0));
        nav = new NavBar(this, i -> { if (i == NavBar.ADD) openForm(null, false); else showTab(i); });
        root.addView(nav, 1, Ui.fl(Ui.M, 78, Gravity.BOTTOM));
        fitEdges();
        tabs[0] = new Home(this); tabs[1] = new History(this); tabs[3] = new Recap(this); tabs[4] = new More(this);
        for (Screen s : tabs) if (s != null) s.view = null;
        cur = null;
        if (Store.loaded) { go(lastTab); pull(); Reminder.start(this); return; }
        Store.load(() -> {
            if (Store.listener != this || isFinishing()) return;
            go(lastTab);
            pull();
            Reminder.start(this);
        });
    }

    /** Dipanggil halaman saat digulir. Ke bawah: tulisan menu disembunyikan. Ke atas atau di puncak: muncul lagi. */
    void scrolled(int dy, boolean top) {
        if (nav == null) return;
        if (top) { pull = 0; nav.mini(false); return; }
        pull = pull > 0 == dy > 0 ? pull + dy : dy;            // jarak searah, supaya getaran jari kecil diabaikan
        if (Math.abs(pull) > Ui.dp(14)) nav.mini(pull > 0);
    }

    boolean shows(Screen s) { return s == cur; }

    // ── halaman ──
    void showTab(int i) {
        if (i != lastTab) {
            past.remove((Integer) i);                        // tiap tab dicatat sekali saja, supaya tidak berputar-putar
            past.remove((Integer) lastTab);
            past.add(lastTab);
        }
        go(i);
    }
    private void go(int i) {
        if (tabs[i] == null) return;
        subs.clear();
        lastTab = i;
        lastBack = 0;
        if (i == 0) past.clear();                               // Beranda adalah ujungnya
        nav.select(i);
        show(tabs[i], 0);
    }
    void openSub(Screen s) { Form.hide(root); subs.add(s); show(s, 1); }
    private void show(final Screen s, int dir) {
        if (s == cur) { s.top(); return; }
        final View old = cur == null ? null : cur.view;
        if (cur != null) cur.leave();
        nav.mini(false);
        pull = 0;
        cur = s;
        if (s.view == null) s.view = s.build(); else s.refresh();
        content.setPadding(left, s.bleed() ? 0 : top, right, keyboard ? bottom : 0);
        s.room(keyboard ? 0 : bottom);
        nav.setVisibility(keyboard || s.alone() ? View.GONE : View.VISIBLE);
        final View v = s.view;
        if (v.getParent() != null) ((ViewGroup) v.getParent()).removeView(v);
        v.animate().cancel();
        content.addView(v, Ui.fl(Ui.M, Ui.M, 0));
        if (old == null) return;
        v.setAlpha(0);
        v.setTranslationX(dir * Ui.dp(36));
        v.setTranslationY(dir == 0 ? Ui.dp(10) : 0);
        v.animate().alpha(1).translationX(0).translationY(0).setDuration(240).setInterpolator(Ui.OUT).start();
        content.removeView(old);
    }
    /**
     * Tombol atau gerakan kembali: tutup lembar, lalu sub-halaman, lalu tab sebelumnya, terakhir Beranda.
     * Di Beranda: tekanan pertama memberi tahu, tekanan kedua selama pesannya tampil keluar dari aplikasi.
     */
    void goBack() {
        if (login != null) { if (Store.uid.length() > 0) return; if (login.daftar) login.mode(false); else moveTaskToBack(true); }
        else if (cur == null) return;                        // masih memuat
        else if (back()) lastBack = 0;
        else if (lastTab != 0) go(past.isEmpty() ? 0 : past.remove(past.size() - 1));
        else if (System.currentTimeMillis() - lastBack < 2400) { lastBack = 0; moveTaskToBack(true); }
        else {
            lastBack = System.currentTimeMillis();
            toast(L.t("Tekan sekali lagi untuk keluar"), "log-out", Ui.sub, Ui.raised, 2400);
        }
    }
    /** Cadangan untuk HP yang masih memakai jalur tombol kembali lama. */
    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { goBack(); }
    /** Tutup lembar teratas, atau kembali dari sub-halaman. false = tidak ada yang bisa ditutup. */
    boolean back() {
        if (!sheets.isEmpty()) {
            Sheet s = sheets.get(sheets.size() - 1);
            if (s.locked && s.filled.getAsBoolean()) toast(L.t("Tekan tombol X untuk menutup"), true); else close(s);
            return true;
        }
        if (subs.isEmpty()) return false;
        Form.hide(root);
        subs.remove(subs.size() - 1);
        show(subs.isEmpty() ? tabs[lastTab] : subs.get(subs.size() - 1), -1);
        return true;
    }
    void open(Sheet s) {
        Form.hide(root);
        sheets.add(s);
        Air.covered(true);
        Store.hold = true;
        s.setElevation(Ui.dp(24));
        root.addView(s, Ui.fl(Ui.M, Ui.M, 0));
        s.enter();
    }
    void close(Sheet s) { if (sheets.remove(s)) { Store.hold = !sheets.isEmpty(); Air.covered(!sheets.isEmpty()); Form.hide(root); s.leave(); } }

    void openForm(Tx t, boolean income) { TxForm.open(this, t, income, null); }

    // ── data ──
    /** Diminta pengguna: foto profil ikut diperiksa saat itu juga, siapa tahu diganti dari situs. */
    void pullNow() { lastFoto = 0; pull(); }
    void pull() { lastPull = System.currentTimeMillis(); renew(); Store.sync(true); foto(); }
    private void foto() {
        if (!Store.flag("foto_kirim") && System.currentTimeMillis() - lastFoto < 600000L) return;
        lastFoto = System.currentTimeMillis();
        Foto.sync(e -> {
            if (e.length() == 0) { fotoTry = 0; return; }
            lastFoto = 0;                                        // gagal: jangan menunggu 10 menit
            if (login == null && fotoTry < 3) App.main.postDelayed(() -> { if (login == null && Store.loaded) foto(); }, 4000L * ++fotoTry);
        });
    }
    private void renew() {                               // selama dipakai, sesi di server diperpanjang tiap jam
        if (System.currentTimeMillis() - lastRenew < 3600000L) return;
        lastRenew = System.currentTimeMillis();
        final int g = Store.gen();
        App.net.execute(() -> {
            try { Api.call("me", "GET", null); }
            catch (Api.Err e) { if (e.status == 401) Store.kicked(g, L.t("Sesi sudah berakhir. Silakan masuk lagi.")); else lastRenew = 0; }
        });
    }
    private final Runnable tick = new Runnable() {
        @Override public void run() {
            if (!front) return;
            if (login == null && Store.loaded) pull();
            App.main.postDelayed(this, 90000);
        }
    };
    @Override protected void onResume() {
        super.onResume();
        front = App.open = true;
        Air.awake(true);
        Store.listener = this;
        if (login == null && Store.uid.length() > 0) {
            if (Store.idleExpired()) { leave(L.t("Keluar otomatis karena 7 hari tidak dipakai")); return; }
            Store.touch();
        }
        App.main.removeCallbacks(tick);
        App.main.postDelayed(tick, System.currentTimeMillis() - lastPull > 30000 && lastPull > 0 ? 300 : 90000);
    }
    @Override protected void onPause() {
        super.onPause();
        front = App.open = false;
        Air.awake(false);
        App.main.removeCallbacks(tick);
        if (login == null && Store.uid.length() > 0) { Store.touch(); Store.persistNow(); }
    }
    @Override protected void onDestroy() {
        if (Store.listener == this) Store.listener = null;
        super.onDestroy();
    }

    @Override public void onData() { if (cur != null) cur.refresh(); }
    @Override public void onSync() { if (cur != null) cur.sync(); }
    @Override public void onNote(String m) { if (m.startsWith("!")) toast(m.substring(1), true); else toast(m, false); }

    // ── pemberitahuan kecil di atas layar ──
    /** Hijau hanya untuk yang sudah berhasil. */
    void toast(String s) { toast(s, false); }
    /** Masih berjalan: jam pasir, warna netral. */
    void busy(String s) { toast(s, "hourglass", Ui.sub, Ui.raised, 2400); }
    /** bad = peringatan atau gagal: segitiga merah. */
    void toast(String s, boolean bad) {
        toast(s, bad ? "triangle-alert" : "circle-check", bad ? Ui.red : Ui.green, bad ? Ui.redBg : Ui.greenBg, bad ? 3800 : 2400);
    }
    private void toast(String s, String icon, int color, int bg, int ms) {          // warnanya ikut tema terang atau gelap
        if (toast != null) root.removeView(toast);
        LinearLayout l = Ui.row(this);
        l.setBackground(Ui.box(bg, 24, Ui.alpha(color, .45f)));
        l.setElevation(Ui.dp(40));
        Ui.pad(l, 14, 12, 18, 12);
        Ui.add(l, Ui.icon(this, icon, color, 20), 20, 20, 0, 0, 0, 10, 0);
        TextView t = Ui.text(this, s, 14.5f, Ui.text, 7);
        l.addView(t, new LinearLayout.LayoutParams(Ui.W, Ui.W));
        FrameLayout.LayoutParams lp = Ui.fl(Ui.W, Ui.W, Gravity.TOP | Gravity.CENTER_HORIZONTAL);
        boolean form = !sheets.isEmpty() && sheets.get(sheets.size() - 1).locked;      // jangan menutupi tombol X
        lp.setMargins(Ui.dp(20), top + Ui.dp(form ? 62 : 12), Ui.dp(20), 0);
        root.addView(l, lp);
        toast = l;
        l.setTranslationY(-Ui.dp(70));
        l.setAlpha(0);
        l.animate().translationY(0).alpha(1).setDuration(300).setInterpolator(Ui.OUT).start();
        l.announceForAccessibility(s);
        final View me = l;
        l.postDelayed(() -> { if (toast == me) me.animate().translationY(-Ui.dp(70)).alpha(0).setDuration(220).withEndAction(() -> { root.removeView(me); if (toast == me) toast = null; }).start(); }, ms);
    }

    // ── hasil kamera, galeri, izin ──
    @Override protected void onActivityResult(int req, int res, Intent d) {
        super.onActivityResult(req, res, d);
        if (res != RESULT_OK || Store.uid.length() == 0) return;
        if (req == REQ_CAMERA) Scan.read(this, FileProv.uri("struk.jpg"));
        else if (req == REQ_FOTO_KAMERA) Foto.edit(this, FileProv.uri("struk.jpg"));
        else if (req == REQ_FOTO_GALERI && d != null && d.getData() != null) Foto.edit(this, d.getData());
        else if (req == REQ_GALLERY && d != null && d.getData() != null) Scan.read(this, d.getData());
    }
    @Override public void onRequestPermissionsResult(int req, String[] p, int[] r) {
        if (req != REQ_NOTIF) return;
        boolean ok = r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED;
        Store.setFlag("notif", ok);
        if (ok) { toast(L.t("Notifikasi dinyalakan")); Reminder.schedule(this); if (!Reminder.masuk(this)) Reminder.hello(this); } else toast(L.t("Izin notifikasi ditolak. Nyalakan lewat Setelan HP."), true);
        if (cur != null) cur.refresh();
    }
}
