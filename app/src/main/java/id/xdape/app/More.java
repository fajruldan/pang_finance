package id.xdape.app;

import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONObject;

final class More extends Screen.Page {
    More(MainActivity a) { super(a, 4); }
    @Override void sync() { refresh(); }

    @Override void fill() {
        body.addView(header(L.t("Menu"), null));
        LinearLayout p = Ui.row(a);
        p.setBackground(Ui.tap(Ui.tema.box, 30));
        Ui.pad(p, 18, 14, 18, 14);
        Ui.add(p, new Foto.Avatar(a), 56, 56, 0, 0, 0, 14, 0);
        LinearLayout n = Ui.col(a);
        n.addView(Ui.one(Ui.text(a, Store.user, 19, Ui.text, 8)));
        String f = Foto.state(), s = Store.syncError.length() > 0 ? Store.syncError : f.length() > 0 ? f : L.t("Ganti foto profil");
        Ui.add(n, Ui.text(a, s, 14, Store.syncError.length() > 0 || f.length() > 0 ? Ui.amber : Ui.sub, 5), 2);
        Ui.grow(p, n, 0);
        ImageView cam = Ui.icon(a, "camera", Ui.sub, 22);
        cam.setContentDescription(L.t("Ganti foto profil"));
        Ui.add(p, cam, 24, 24, 0, 10, 0, 0, 0);
        Ui.press(p, () -> Foto.menu(a));
        Ui.add(body, p, Ui.M, Ui.W, 0, 0, 10, 0, 8);

        final boolean hide = Store.flag("hide");
        long lim = 0, used = 0;
        long[] sp = Store.budgetSpent();
        for (int i = 0; i < sp.length; i++) { lim += Store.budgets.optJSONObject(i).optLong("limit"); used += sp[i]; }
        item(body, "m-budget", L.t("Budget"), lim == 0 ? L.t("Belum diatur") : hide ? Math.round(used * 100.0 / lim) + L.t("% terpakai") : (used > lim ? L.t("Lewat ") : L.t("Sisa ")) + Fmt.rp(Math.abs(lim - used)) + L.t(" bulan ini"), null, () -> a.openSub(new Budget(a)));
        String g = L.t("Buat target tabungan");
        if (Store.goals.length() > 0) { JSONObject o = Store.goals.optJSONObject(0); long t = o.optLong("target"); g = o.optString("name") + L.t(", terkumpul ") + (t > 0 ? Math.min(100, Math.round(o.optLong("current") * 100.0 / t)) : 0) + "%"; }
        item(body, "m-tabungan", L.t("Tabungan"), g, null, () -> a.openSub(new Goals(a)));
        int on = 0;
        for (int i = 0; i < Store.recurring.length(); i++) if (Store.recurring.optJSONObject(i).optBoolean("active")) on++;
        item(body, "repeat", L.t("Terjadwal"), on == 0 ? L.t("Belum ada") : on + L.t(" aktif"), null, () -> a.openSub(new Recurring(a)));
        int act = Dompet.actives().size(), all = Dompet.count();
        item(body, "c-dompet", L.t("Dompet"), all < 2 ? L.t("Pisahkan uang di ATM, tunai, dan lainnya") : act + L.t(" aktif") + (all > act ? ", " + (all - act) + L.t(" dimatikan") : ""), null, () -> a.openSub(new Dompet(a)));
        item(body, "m-data", L.t("Laporan"), L.t("PDF, Excel, dan pulihkan data"), null, () -> a.openSub(new DataPage(a)));
        item(body, "m-scan", L.t("Scan struk"), L.t("Isi transaksi dari foto nota"), null, () -> Scan.open(a));
        item(body, "m-log", L.t("Log aktivitas"), L.t("Semua perubahan tercatat"), null, () -> a.openSub(new Log(a)));
        item(body, "m-tampil", L.t("Tampilan"), Tema.ringkas(), null, () -> a.openSub(new Tampil(a)));
        item(body, "m-atur", L.t("Pengaturan"), L.t("Pengingat, scan struk, dan akun"), null, () -> a.openSub(new Settings(a)));
        android.view.View bare = new android.view.View(a);                  // tanpa panah di kanan
        bare.setLayoutParams(new LinearLayout.LayoutParams(0, 0));           // View kosong tanpa ukuran memakan seluruh lebar baris
        LinearLayout out = item(body, "log-out", L.t("Logout"), L.t("Keluar dari akun ini"), bare, a::logout);
        ((TextView) ((LinearLayout) out.getChildAt(1)).getChildAt(0)).setTextColor(Ui.red);
        body.removeViewAt(body.getChildCount() - 1);
        String w = Store.syncing ? L.t("Menyinkronkan...") : Store.lastSync > 0 ? L.t("Sinkron ") + Fmt.waktu(Store.lastSync) : L.t("Belum pernah sinkron");
        Ui.add(body, Ui.center(Ui.lines(Ui.text(a, L.t("x-dape untuk Android ") + BuildInfo.VERSION + "\n" + w, 13, Ui.sub, 5))), 16);
    }
}
