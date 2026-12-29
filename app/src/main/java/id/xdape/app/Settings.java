package id.xdape.app;

import android.content.pm.PackageManager;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONException;
import org.json.JSONObject;

final class Settings extends Screen.Page {
    Settings(MainActivity a) { super(a, 4); }
    @Override boolean sub() { return true; }

    private Charts.Toggle toggle(boolean on, String label) {
        Charts.Toggle t = new Charts.Toggle(a, on);
        t.setLayoutParams(new LinearLayout.LayoutParams(Ui.dp(50), Ui.dp(30)));
        t.setContentDescription(label);
        return t;
    }
    private void flag(String icon, String title, String sub, final String key) {
        final Charts.Toggle t = toggle(Store.flag(key), title);
        item(body, icon, title, sub, t, () -> { t.flip(); Store.setFlag(key, t.on); });
    }

    @Override void fill() {
        body.addView(header("Pengaturan", null));
        section("Tampilan");
        LinearLayout c = card(8);
        c.addView(Ui.text(a, "Tema", 15.5f, Ui.text, 7));
        LinearLayout r = Ui.row(a);
        String[] n = {"Ikut HP", "Terang", "Gelap"};
        final int cur = App.prefs().getInt("theme", 0);
        for (int i = 0; i < 3; i++) {
            final int k = i;
            Ui.add(r, Ui.chip(a, n[i], i == cur, () -> { if (k == cur) return; App.prefs().edit().putInt("theme", k).apply(); a.recreate(); }), 0, Ui.W, 1, i == 0 ? 0 : 8, 0, 0, 0);
        }
        Ui.add(c, r, 12);
        flag("eye-off", "Sembunyikan nominal", "Saldo dan jumlah ditutup titik", "hide");
        flag("coins", "Kategori investasi", "Tabungan, emas, saham, deposito", "invest");

        section("Dompet");
        final Charts.Toggle dw = toggle(Dompet.on(), "Dompet lainnya");
        item(body, "wallet", "Dompet lainnya", "Pisahkan uang di ATM, tunai, dan lainnya", dw, () -> { dw.flip(); App.main.postDelayed(() -> Dompet.turn(dw.on), 220); });
        if (Dompet.on()) item(body, "pencil", "Atur dompet", Dompet.count() + " dompet", null, () -> a.openSub(new Dompet(a)));

        section("Pengingat");
        final Charts.Toggle t = toggle(Store.flag("notif"), "Tenggat tabungan");
        item(body, "bell", "Tenggat tabungan", "Diingatkan 30, 7, 3, dan 1 hari sebelumnya", t, () -> {
            if (!t.on && a.checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                a.requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, MainActivity.REQ_NOTIF);
                return;
            }
            t.flip();
            Store.setFlag("notif", t.on);
            Reminder.schedule(a);
        });

        section("Akun");
        item(body, "id-card", "Ganti username atau password", "Masuk sebagai " + Store.user, null, this::account);
        item(body, "sparkles", "OpenAI API key", "Dipakai untuk scan struk", null, this::key);
    }

    private void account() {
        final Sheet s = new Sheet(a, "Ganti akun", true);
        final EditText u = Form.words(s.body, "Username", "Username", Store.user);
        u.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        u.setTypeface(Ui.font(5));
        Form.label(s.body, "Password baru (kosongkan kalau tidak diganti)");
        final EditText p1 = Form.password(s.body, "Minimal 10 karakter", 0);
        final EditText p2 = Form.password(s.body, "Ulangi password baru", 10);
        Form.label(s.body, "Password saat ini");
        final EditText old = Form.password(s.body, "Wajib diisi", 0);
        final TextView err = Ui.lines(Ui.text(a, "", 13.5f, Ui.red, 7));
        Ui.add(s.body, err, 12);
        final boolean[] busy = {false};
        final TextView[] b = new TextView[1];
        b[0] = Ui.btn(a, "Simpan", true, () -> {
            if (busy[0]) return;
            final String name = u.getText().toString().trim().toLowerCase(), np = p1.getText().toString();
            final boolean cn = !name.equals(Store.user), cp = np.length() > 0;
            String e = cn && !name.matches("[a-z0-9][a-z0-9._-]{2,31}") ? "Username 3 sampai 32 karakter: huruf kecil, angka, titik, strip, atau garis bawah"
                    : cp && np.length() < 10 ? "Password baru minimal 10 karakter" : cp && !np.equals(p2.getText().toString()) ? "Password baru dan ulangannya tidak sama"
                    : !cn && !cp ? "Tidak ada yang diubah" : old.length() == 0 ? "Isi password saat ini" : "";
            err.setText(e);
            if (e.length() > 0) return;
            busy[0] = true;
            b[0].setText("Menyimpan...");
            final String cur = old.getText().toString();
            App.net.execute(() -> {
                String m = "";
                JSONObject d = null;
                try {
                    JSONObject o = new JSONObject().put("currentPassword", cur);
                    if (cn) o.put("username", name);
                    if (cp) o.put("newPassword", np);
                    d = Api.call("change-password", "POST", o);
                } catch (JSONException x) { m = "Gagal menyimpan"; } catch (Api.Err x) { m = x.getMessage(); }
                final String msg = m; final JSONObject res = d;
                App.main.post(() -> {
                    busy[0] = false;
                    b[0].setText("Simpan");
                    if (msg.length() > 0) { err.setText(msg); return; }
                    Store.setUser(res.optJSONObject("user"));
                    a.close(s);
                    refresh();
                    a.toast("Akun diperbarui");
                });
            });
        });
        s.footer(b[0]);
        a.open(s);
    }

    private void key() {
        final Sheet s = new Sheet(a, "OpenAI API key", false);
        s.body.addView(Ui.lines(Ui.text(a, "Key dari platform.openai.com. Disimpan terenkripsi di database akun Anda, jadi berlaku juga di situs.", 14, Ui.sub, 5)));
        final EditText e = Form.password(s.body, "sk-...", 14);
        s.footer(Ui.btn(a, "Simpan", true, () -> {
            final String k = e.getText().toString().trim();
            if (k.length() < 8) { a.toast("Isi API key dulu", true); return; }
            a.close(s);
            App.web.execute(() -> {
                String m = "";
                try { Api.call("user-doc", "PUT", new JSONObject().put("data", new JSONObject().put("openaiKey", k))); }
                catch (JSONException x) { m = "Gagal menyimpan"; } catch (Api.Err x) { m = x.getMessage(); }
                final String msg = m;
                App.main.post(() -> a.toast(msg.length() == 0 ? "API key disimpan" : msg, msg.length() > 0));
            });
        }));
        a.open(s);
    }
}
