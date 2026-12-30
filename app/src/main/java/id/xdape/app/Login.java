package id.xdape.app;

import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.inputmethod.EditorInfo;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONException;
import org.json.JSONObject;

final class Login {
    final View view;
    private final MainActivity a;
    private final EditText code, user, pass, pass2;
    private final TextView err, btn, sub, swap, terms;
    private final LinearLayout box;
    private boolean busy;
    boolean daftar;                    // form yang sama dipakai untuk masuk dan membuat akun

    Login(MainActivity act, String why) {
        a = act;
        ScrollView s = new ScrollView(a);
        s.setFillViewport(true);
        s.setBackgroundColor(Ui.bg);
        s.setClickable(true);
        box = Ui.col(a);
        box.setGravity(Gravity.CENTER_VERTICAL);
        Ui.pad(box, 26, 32, 26, 40);
        ImageView logo = new ImageView(a);
        logo.setImageResource(R.drawable.logo);
        // garis logo hitam: alasnya selalu terang supaya tetap terlihat
        logo.setBackground(Ui.box(new Tema.Set(Tema.warna, false).hero, 34));
        Ui.pad(logo, 12, 12, 12, 12);
        ((LinearLayout.LayoutParams) Ui.add(box, logo, 104, 104, 0, 0, 0, 0, 22).getLayoutParams()).gravity = Gravity.CENTER_HORIZONTAL;
        Ui.add(box, Ui.center(Ui.text(a, "x-dape", 34, Ui.text, 8)), 0);
        sub = Ui.center(Ui.text(a, "", 15, Ui.sub, 5));
        Ui.add(box, sub, 8);
        code = Form.input(a, L.t("Kode undangan"), InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_CHARACTERS | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS, 12);
        code.setImeOptions(EditorInfo.IME_ACTION_NEXT);
        Ui.add(box, code, 30);
        user = Form.input(a, L.t("Masukkan username"), InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS, 64);
        user.setImeOptions(EditorInfo.IME_ACTION_NEXT);
        Ui.add(box, user, 30);
        pass = Form.password(box, L.t("Masukkan password"), 12);
        pass.setOnEditorActionListener((v, id, e) -> { if (daftar) return false; go(); return true; });
        pass2 = Form.password(box, L.t("Ulangi password"), 12);
        pass2.setImeOptions(EditorInfo.IME_ACTION_GO);
        pass2.setOnEditorActionListener((v, id, e) -> { go(); return true; });
        err = Ui.lines(Ui.text(a, "", 15, Ui.red, 7));
        err.setMinHeight(Ui.dp(18));
        Ui.center(err);
        Ui.add(box, err, Ui.M, Ui.W, 0, 2, 12, 0, 10);
        btn = Ui.btn(a, L.c("Login", "Masuk"), true, this::go);
        Ui.add(box, btn, 4);
        swap = Ui.center(Ui.text(a, "", 15, Ui.link, 7));
        swap.setMinHeight(Ui.dp(48));
        Ui.press(swap, () -> { if (!busy) mode(!daftar); });
        Ui.add(box, swap, 10);
        terms = Ui.center(Ui.lines(Ui.text(a, L.t("Dengan mendaftar, Anda menyetujui kebijakan privasi. Tekan untuk membaca."), 13, Ui.sub, 5)));
        Ui.press(terms, a::privasi);
        Ui.add(box, terms, 2);
        mode(false);
        if (why != null) err.setText(why);
        s.addView(box);
        view = s;
        warm("login");
        warm("data");
    }

    void mode(boolean d) {
        daftar = d;
        int v = d ? View.VISIBLE : View.GONE;
        code.setVisibility(v);
        ((View) pass2.getParent()).setVisibility(v);
        terms.setVisibility(v);
        ((LinearLayout.LayoutParams) user.getLayoutParams()).topMargin = Ui.dp(d ? 12 : 30);
        user.requestLayout();
        sub.setText(d ? L.t("Buat akun dengan kode undangan") : L.t("Catat uang masuk dan keluar"));
        pass.setHint(d ? L.t("Password, minimal 10 karakter") : L.t("Masukkan password"));
        pass.setImeOptions(d ? EditorInfo.IME_ACTION_NEXT : EditorInfo.IME_ACTION_GO);
        swap.setText(d ? L.t("Sudah punya akun? Masuk") : L.t("Punya kode undangan? Daftar"));
        btn.setText(label());
        pass.setText(""); pass2.setText(""); err.setText("");
    }
    private String label() { return daftar ? L.c("Login", "Daftar") : L.c("Login", "Masuk"); }

    /** Bangunkan server selagi pengguna mengetik, supaya tombol Masuk langsung cepat. Hasilnya tidak dipakai. */
    private static void warm(String path) {
        App.web.execute(() -> Api.ping(path));
    }
    private void fail(String m) {
        busy = false;
        btn.setText(label());
        btn.setAlpha(1);
        err.setText(m);
        final int[] step = {-12, 10, -7, 5, 0};
        shake(step, 0);
    }
    private void shake(final int[] s, final int i) {
        if (i < s.length) box.animate().translationX(Ui.dp(s[i])).setDuration(60).withEndAction(() -> shake(s, i + 1)).start();
    }
    private void dots(final int n) {
        if (!busy) return;
        btn.setText(L.t("Memuat") + "...".substring(0, n % 4 == 0 ? 0 : n % 4));
        btn.postDelayed(() -> dots(n + 1), 300);
    }
    private void go() {
        if (busy) return;
        final String u = user.getText().toString().trim(), p = pass.getText().toString();
        if (daftar) { daftar(code.getText().toString().trim(), u.toLowerCase(java.util.Locale.ROOT), p); return; }
        if (u.length() == 0 || p.length() == 0) { fail(L.t("Isi username dan password")); return; }
        err.setText("");
        busy = true;
        btn.setAlpha(.75f);
        dots(1);
        App.net.execute(() -> {
            try {
                final JSONObject d = Api.call("login", "POST", new JSONObject().put("username", u).put("password", p));
                App.main.post(() -> { busy = false; a.loggedIn(d.optJSONObject("user")); });
            } catch (JSONException e) { App.main.post(() -> fail(L.t("Server bermasalah, coba lagi")));
            } catch (Api.Err e) {
                final String m = e.offline() ? L.t("Tidak ada koneksi internet") : e.status == 429 ? L.t("Terlalu banyak percobaan, coba lagi 15 menit lagi")
                        : e.status == 403 ? e.getMessage() : e.status == 401 || e.status == 400 ? L.t("Username atau password salah") : L.t("Server bermasalah, coba lagi");
                App.main.post(() -> { fail(m); if (e.status == 401) pass.setText(""); });
            }
        });
    }
    private void daftar(final String c, final String u, final String p) {
        String e = c.length() == 0 ? L.t("Isi kode undangan")
                : !u.matches("[a-z0-9][a-z0-9._-]{2,31}") ? L.t("Username 3 sampai 32 karakter: huruf kecil, angka, titik, strip, atau garis bawah")
                : p.length() < 10 ? L.t("Password minimal 10 karakter")
                : !p.equals(pass2.getText().toString()) ? L.t("Ulangan password tidak sama") : "";
        if (e.length() > 0) { fail(e); return; }
        err.setText("");
        busy = true;
        btn.setAlpha(.75f);
        dots(1);
        App.net.execute(() -> {
            String m = "";
            JSONObject d = null;
            try { d = Api.call("register", "POST", new JSONObject().put("code", c).put("username", u).put("password", p)); }
            catch (JSONException x) { m = L.t("Server bermasalah, coba lagi"); } catch (Api.Err x) { m = x.getMessage(); }
            final String msg = m; final JSONObject res = d;
            App.main.post(() -> { if (msg.length() > 0) { fail(msg); return; } busy = false; a.loggedIn(res.optJSONObject("user")); });
        });
    }
}
