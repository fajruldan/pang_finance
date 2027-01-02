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
        body.addView(header(L.t("Pengaturan"), null));
        final String[] bahasa = {L.t("Ikut bahasa HP"), "Bahasa Indonesia", "English"};
        item(body, "globe", L.t("Bahasa"), bahasa[L.pilihan()], null,
                () -> Sheet.choose(a, L.t("Bahasa"), bahasa, L.pilihan(), i -> { if (i != L.pilihan()) { L.pilihan(i); a.recreate(); } }));
        flag("eye-off", L.t("Sembunyikan nominal"), L.t("Saldo dan jumlah ditutup titik"), "hide");
        flag("coins", L.t("Kategori investasi"), L.t("Tabungan, emas, saham, deposito"), "invest");

        final Charts.Toggle w = toggle(Air.moves(), L.t("Gelombang bergerak"));
        item(body, "m-tampil", L.t("Gelombang bergerak"), L.t("Air di Beranda dan Budget"), w, () -> { w.flip(); Air.moves(w.on); });

        final Charts.Toggle m = toggle(Air.tilts(), L.t("Air ikut miring"));
        item(body, "phone", L.t("Air ikut miring"), L.t("Miringkan HP, permukaan airnya ikut"), m, () -> {
            if (Air.tilts(!m.on)) m.flip(); else a.toast(L.t("HP ini tidak punya sensor gerak"), true);
        });

        section(L.t("Notifikasi"));
        final Charts.Toggle t = toggle(Reminder.on(a), L.t("Notifikasi"));
        item(body, "bell", L.t("Notifikasi"), L.t("Transaksi, laporan, scan nota, pindah uang, budget, tabungan, ganti oli, login"), t, () -> {
            if (!t.on && a.checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                a.requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, MainActivity.REQ_NOTIF);
                return;
            }
            t.flip();
            Store.setFlag("notif", t.on);
            Reminder.schedule(a);
        });
        final Charts.Toggle n = toggle(!Store.flag("tanpa_malam"), L.t("Ingatkan mencatat"));
        item(body, "m-log", L.t("Ingatkan mencatat"), L.t("Jam 20.00, kalau hari itu belum ada catatan"), n, () -> { n.flip(); Store.setFlag("tanpa_malam", !n.on); });

        final int[] bln = {0, 1, 2, 3, 4, 6};
        final String[] pil = {L.t("Mati"), L.t("Setiap bulan"), tiap(2), tiap(3), tiap(4), tiap(6)};
        int at = 0;
        for (int i = 0; i < bln.length; i++) if (bln[i] == Reminder.bulanOli()) at = i;
        final int kini = at;
        final Tx oli = Reminder.oliAkhir();
        item(body, "wrench", L.t("Ingatkan ganti oli"), kini == 0 ? pil[0] : pil[kini] + ". " + (oli == null ? L.t("Belum ada catatan ganti oli") : L.t("Berikutnya ") + Fmt.tgl(Reminder.jatuhOli(oli.date, bln[kini]))), null,
                () -> Sheet.choose(a, L.t("Ingatkan ganti oli"), pil, kini, i -> { Reminder.bulanOli(bln[i]); refresh(); }));

        section(L.t("Akun"));
        item(body, "id-card", L.t("Ganti username atau password"), L.t("Masuk sebagai ") + Store.user, null, this::account);
        item(body, "sparkles", "OpenAI API key", L.t("Dipakai untuk scan struk"), null, this::key);
        item(body, "file-text", L.t("Kebijakan privasi"), L.t("Data apa yang disimpan dan siapa yang bisa melihat"), null, a::privasi);
        LinearLayout del = item(body, "trash-2", L.t("Hapus akun"), L.t("Akun dan semua datanya hilang selamanya"), null, this::hapus);
        ((TextView) ((LinearLayout) del.getChildAt(1)).getChildAt(0)).setTextColor(Ui.red);
    }

    private static String tiap(int n) { return L.en ? "Every " + n + " months" : n + " bulan sekali"; }
    private void account() {
        final Sheet s = new Sheet(a, L.t("Ganti akun"), true);
        final EditText u = Form.words(s.body, "Username", "Username", Store.user);
        u.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        u.setTypeface(Ui.font(5));
        Form.label(s.body, L.t("Password baru (kosongkan kalau tidak diganti)"));
        final EditText p1 = Form.password(s.body, L.t("Minimal 10 karakter"), 0);
        final EditText p2 = Form.password(s.body, L.t("Ulangi password baru"), 10);
        Form.label(s.body, L.t("Password saat ini"));
        final EditText old = Form.password(s.body, L.t("Wajib diisi"), 0);
        final TextView err = Ui.lines(Ui.text(a, "", 15, Ui.red, 7));
        Ui.add(s.body, err, 12);
        final boolean[] busy = {false};
        final TextView[] b = new TextView[1];
        b[0] = Ui.btn(a, L.t("Simpan"), true, () -> {
            if (busy[0]) return;
            final String name = u.getText().toString().trim().toLowerCase(), np = p1.getText().toString();
            final boolean cn = !name.equals(Store.user), cp = np.length() > 0;
            String e = cn && !name.matches("[a-z0-9][a-z0-9._-]{2,31}") ? L.t("Username 3 sampai 32 karakter: huruf kecil, angka, titik, strip, atau garis bawah")
                    : cp && np.length() < 10 ? L.t("Password baru minimal 10 karakter") : cp && !np.equals(p2.getText().toString()) ? L.t("Password baru dan ulangannya tidak sama")
                    : !cn && !cp ? L.t("Tidak ada yang diubah") : old.length() == 0 ? L.t("Isi password saat ini") : "";
            err.setText(e);
            if (e.length() > 0) return;
            busy[0] = true;
            b[0].setText(L.t("Menyimpan..."));
            final String cur = old.getText().toString();
            App.net.execute(() -> {
                String m = "";
                JSONObject d = null;
                try {
                    JSONObject o = new JSONObject().put("currentPassword", cur);
                    if (cn) o.put("username", name);
                    if (cp) o.put("newPassword", np);
                    d = Api.call("change-password", "POST", o);
                } catch (JSONException x) { m = L.t("Gagal menyimpan"); } catch (Api.Err x) { m = x.getMessage(); }
                final String msg = m; final JSONObject res = d;
                App.main.post(() -> {
                    busy[0] = false;
                    b[0].setText(L.t("Simpan"));
                    if (msg.length() > 0) { err.setText(msg); return; }
                    Store.setUser(res.optJSONObject("user"));
                    a.close(s);
                    refresh();
                    a.toast(L.t("Akun diperbarui"));
                });
            });
        });
        s.footer(b[0]);
        a.open(s);
    }

    private void hapus() {
        final Sheet s = new Sheet(a, L.t("Hapus akun ini?"), false);
        s.body.addView(Ui.lines(Ui.text(a, L.t("Semua transaksi, dompet, budget, tabungan, foto profil, dan log dihapus dari server. Tidak bisa dikembalikan. Kalau masih butuh, unduh dulu di menu Laporan."), 16, Ui.sub, 5)));
        final EditText p = Form.password(s.body, L.t("Password Anda"), 16);
        final TextView err = Ui.lines(Ui.text(a, "", 15, Ui.red, 7));
        Ui.add(s.body, err, 10);
        final boolean[] busy = {false};
        final TextView[] b = new TextView[1];
        b[0] = Ui.danger(a, L.t("Hapus akun selamanya"), () -> {
            if (busy[0]) return;
            final String pw = p.getText().toString();
            if (pw.length() == 0) { err.setText(L.t("Isi password Anda")); return; }
            busy[0] = true;
            err.setText("");
            b[0].setText(L.t("Menghapus..."));
            App.net.execute(() -> {
                String m = "";
                try { Api.call("delete-account", "POST", new JSONObject().put("password", pw)); }
                catch (JSONException x) { m = L.t("Terjadi kesalahan"); } catch (Api.Err x) { m = x.getMessage(); }
                final String msg = m;
                App.main.post(() -> {
                    busy[0] = false;
                    b[0].setText(L.t("Hapus akun selamanya"));
                    if (msg.length() > 0) err.setText(msg); else a.accountGone();
                });
            });
        });
        s.footer(b[0]);
        a.open(s);
    }

    private void key() {
        final Sheet s = new Sheet(a, "OpenAI API key", false);
        s.body.addView(Ui.lines(Ui.text(a, L.t("Key dari platform.openai.com. Disimpan terenkripsi di database akun Anda, jadi berlaku juga di situs."), 14, Ui.sub, 5)));
        final EditText e = Form.password(s.body, "sk-...", 14);
        s.footer(Ui.btn(a, L.t("Simpan"), true, () -> {
            final String k = e.getText().toString().trim();
            if (k.length() < 8) { a.toast(L.t("Isi API key dulu"), true); return; }
            a.close(s);
            App.web.execute(() -> {
                String m = "";
                try { Api.call("user-doc", "PUT", new JSONObject().put("data", new JSONObject().put("openaiKey", k))); }
                catch (JSONException x) { m = L.t("Gagal menyimpan"); } catch (Api.Err x) { m = x.getMessage(); }
                final String msg = m;
                App.main.post(() -> a.toast(msg.length() == 0 ? L.t("API key disimpan") : msg, msg.length() > 0));
            });
        }));
        a.open(s);
    }
}
