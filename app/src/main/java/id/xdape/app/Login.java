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
    private final EditText user, pass;
    private final TextView err, btn;
    private final LinearLayout box;
    private boolean busy;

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
        // garis logo hitam: di mode gelap diberi alas uang supaya tetap terlihat
        logo.setBackground(Ui.box(Ui.dark ? Ui.NOTE_IN : Ui.greenBg, 30));
        Ui.pad(logo, 12, 12, 12, 12);
        ((LinearLayout.LayoutParams) Ui.add(box, logo, 104, 104, 0, 0, 0, 0, 22).getLayoutParams()).gravity = Gravity.CENTER_HORIZONTAL;
        Ui.add(box, Ui.center(Ui.text(a, "x-dape", 34, Ui.text, 8)), 0);
        Ui.add(box, Ui.center(Ui.text(a, "Catat uang masuk dan keluar", 15, Ui.sub, 5)), 8);
        user = Form.input(a, "Masukkan username", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS, 64);
        user.setImeOptions(EditorInfo.IME_ACTION_NEXT);
        Ui.add(box, user, 30);
        pass = Form.password(box, "Masukkan password", 12);
        pass.setImeOptions(EditorInfo.IME_ACTION_GO);
        pass.setOnEditorActionListener((v, id, e) -> { go(); return true; });
        err = Ui.text(a, why == null ? "" : why, 13.5f, Ui.red, 7);
        err.setMinHeight(Ui.dp(18));
        Ui.center(err);
        Ui.add(box, err, Ui.M, Ui.W, 0, 2, 12, 0, 10);
        btn = Ui.btn(a, "Masuk", true, this::go);
        Ui.add(box, btn, 4);
        s.addView(box);
        view = s;
        warm("login");
        warm("data");
    }

    /** Bangunkan server selagi pengguna mengetik, supaya tombol Masuk langsung cepat. Hasilnya tidak dipakai. */
    private static void warm(String path) {
        App.web.execute(() -> Api.ping(path));
    }
    private void fail(String m) {
        busy = false;
        btn.setText("Masuk");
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
        btn.setText("Memuat" + "...".substring(0, n % 4 == 0 ? 0 : n % 4));
        btn.postDelayed(() -> dots(n + 1), 300);
    }
    private void go() {
        if (busy) return;
        final String u = user.getText().toString().trim(), p = pass.getText().toString();
        if (u.length() == 0 || p.length() == 0) { fail("Isi username dan password"); return; }
        err.setText("");
        busy = true;
        btn.setAlpha(.75f);
        dots(1);
        App.net.execute(() -> {
            try {
                final JSONObject d = Api.call("login", "POST", new JSONObject().put("username", u).put("password", p));
                App.main.post(() -> { busy = false; a.loggedIn(d.optJSONObject("user")); });
            } catch (JSONException e) { App.main.post(() -> fail("Server bermasalah, coba lagi"));
            } catch (Api.Err e) {
                final String m = e.offline() ? "Tidak ada koneksi internet" : e.status == 429 ? "Terlalu banyak percobaan, coba lagi 15 menit lagi"
                        : e.status == 401 || e.status == 400 ? "Username atau password salah" : "Server bermasalah, coba lagi";
                App.main.post(() -> { fail(m); if (e.status == 401) pass.setText(""); });
            }
        });
    }
}
