package id.xdape.app;

import android.view.Gravity;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONObject;

final class More extends Screen.Page {
    More(MainActivity a) { super(a, 4); }
    @Override void sync() { refresh(); }

    @Override void fill() {
        body.addView(header("Menu", null));
        LinearLayout p = Ui.row(a);
        p.setBackground(Ui.tap(Ui.surface, 22));
        Ui.pad(p, 16, 16, 16, 16);
        Ui.add(p, new Foto.Avatar(a), 60, 60, 0, 0, 0, 14, 0);
        LinearLayout n = Ui.col(a);
        n.addView(Ui.one(Ui.text(a, Store.user, 18, Ui.text, 8)));
        String s = Store.syncing ? "Menyinkronkan..." : Store.syncError.length() > 0 ? Store.syncError : Store.lastSync > 0 ? "Sinkron " + Fmt.waktu(Store.lastSync) : "Belum pernah sinkron";
        Ui.add(n, Ui.fit(a, s, 13, Store.syncError.length() > 0 ? Ui.amber : Ui.muted, 5), 6);
        String f = Foto.state();
        if (f.length() > 0) Ui.add(n, Ui.lines(Ui.text(a, f, 12.5f, Store.flag("foto_kirim") ? Ui.amber : Ui.muted, 5)), 4);
        Ui.grow(p, n, 0);
        ImageView cam = Ui.icon(a, "camera", Ui.green, 20);
        cam.setBackground(Ui.box(Ui.greenBg, 13));
        cam.setContentDescription("Ganti foto profil");
        Ui.add(p, cam, 40, 40, 0, 10, 0, 0, 0);
        Ui.press(p, () -> Foto.menu(a));
        Ui.add(body, p, 8);

        long goal = 0;
        for (int i = 0; i < Store.goals.length(); i++) goal += Store.goals.optJSONObject(i).optLong("current");
        int on = 0;
        for (int i = 0; i < Store.recurring.length(); i++) if (Store.recurring.optJSONObject(i).optBoolean("active")) on++;
        long[] sp = Store.budgetSpent();
        long lim = 0, used = 0;
        for (int i = 0; i < sp.length; i++) { lim += Store.budgets.optJSONObject(i).optLong("limit"); used += sp[i]; }

        LinearLayout r = Ui.row(a);
        big(r, 0, "target", "Budget", lim > 0 ? Math.round(used * 100.0 / lim) + "% terpakai" : "Belum diatur", () -> a.openSub(new Budget(a)));
        big(r, 10, "coins", "Tabungan", Store.goals.length() == 0 ? "Buat target" : Store.flag("hide") ? Store.goals.length() + " target" : Fmt.shortRp(goal) + " terkumpul", () -> a.openSub(new Goals(a)));
        Ui.add(body, r, 10);
        LinearLayout q = Ui.row(a);
        big(q, 0, "repeat", "Terjadwal", on == 0 ? "Belum ada" : on + " aktif", () -> a.openSub(new Recurring(a)));
        big(q, 10, "file-text", "Laporan", "PDF, Excel, pulihkan", () -> a.openSub(new DataPage(a)));
        Ui.add(body, q, 10);

        Ui.add(body, new android.view.View(a), Ui.M, 6, 0, 0, 0, 0, 0);
        item(body, "wallet", "Dompet", Dompet.count() > 1 ? Dompet.count() + " dompet, pindah uang" : "Pisahkan uang di ATM, tunai, dan lainnya", null, () -> a.openSub(new Dompet(a)));
        item(body, "scan-line", "Scan struk", "Isi transaksi dari foto nota", null, () -> Scan.open(a));
        item(body, "list-checks", "Log aktivitas", "Login dan perubahan transaksi", null, () -> a.openSub(new Log(a)));
        item(body, "settings", "Pengaturan", "Tampilan, pengingat, dan akun", null, () -> a.openSub(new Settings(a)));
        TextView out = Ui.danger(a, "Logout", a::logout);
        Ui.add(body, out, 18);
        Ui.add(body, Ui.center(Ui.text(a, "x-dape untuk Android " + BuildInfo.VERSION, 12.5f, Ui.muted, 5)), 18);
    }
    private void big(LinearLayout r, int left, String icon, String t, String s, Runnable go) {
        LinearLayout l = Ui.col(a);
        l.setBackground(Ui.tap(Ui.surface, 22));
        Ui.pad(l, 16, 16, 14, 16);
        ImageView i = Ui.icon(a, icon, Ui.green, 22);
        i.setBackground(Ui.box(Ui.greenBg, 14));
        l.addView(i, new LinearLayout.LayoutParams(Ui.dp(44), Ui.dp(44)));
        Ui.add(l, Ui.fit(a, t, 16, Ui.text, 8), 14);
        Ui.add(l, Ui.fit(a, s, 13, Ui.muted, 5), 5);
        Ui.press(l, go);
        Ui.add(r, l, 0, Ui.W, 1, left, 0, 0, 0);
    }
}
