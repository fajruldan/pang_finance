package id.xdape.app;

import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.widget.LinearLayout;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.List;

final class DataPage extends Screen.Page {
    DataPage(MainActivity a) { super(a, 4); }
    @Override boolean sub() { return true; }
    @Override void sync() { refresh(); }

    @Override void fill() {
        body.addView(header(L.t("Laporan & data"), null));
        section(L.t("Buat laporan"));
        item(body, "file-text", L.t("Export PDF"), L.t("Ringkasan, grafik, dan daftar transaksi"), null, () -> ask(true));
        item(body, "file-spreadsheet", L.t("Export Excel"), L.t("Rekap, grafik, dan daftar transaksi"), null, () -> ask(false));
        if (Dompet.note().length() > 0) Ui.add(body, Ui.lines(Ui.text(a, Dompet.note() + L.t(" Nyalakan dompet lain kalau ingin ikut masuk laporan."), 14, Ui.muted, 5)), Ui.M, Ui.W, 0, 4, 10, 4, 0);

        section("Database");
        int p = Store.pending();
        String s = Store.syncing ? L.t("Menyinkronkan...") : Store.syncError.length() > 0 ? Store.syncError : L.n(Store.txs.size(), " transaksi") + (Store.lastSync > 0 ? L.t(", sinkron ") + Fmt.waktu(Store.lastSync) : "");
        item(body, "refresh-cw", L.t("Sinkronkan sekarang"), s + (p > 0 && !Store.syncing ? ". " + L.n(p, " perubahan menunggu dikirim") : ""), null, a::pull);
        if (Store.syncWarn.length() > 0) {
            LinearLayout w = Ui.row(a);
            w.setBackground(Ui.box(Ui.amberBg, 16));
            Ui.pad(w, 14, 13, 14, 13);
            Ui.grow(w, Ui.lines(Ui.text(a, Store.syncWarn, 15, Ui.amber, 7)), 0);
            Ui.add(body, w, 8);
        }
        item(body, "cloud-download", L.t("Pulihkan dari database"), L.t("Ganti isi HP ini dengan data di database"), null, () -> {
            if (!App.online()) { a.toast(L.t("Tidak ada koneksi internet"), true); return; }
            Sheet.confirm(a, L.t("Pulihkan dari database?"), L.t("Isi di HP ini diganti dengan data di database. Perubahan yang belum terkirim akan hilang."), L.t("Pulihkan"), true, 0, () -> { a.busy(L.t("Mengambil data...")); Store.restore(); });
        });

        section(L.t("Zona berbahaya"));
        Ui.add(body, Ui.danger(a, L.t("Hapus semua transaksi"), this::wipe), 8);
    }
    private void wipe() {
        final int n = Store.txs.size();
        if (n == 0) { a.toast(L.t("Tidak ada transaksi untuk dihapus"), true); return; }
        Sheet.confirm(a, L.t("Hapus semua transaksi?"), L.n(n, " transaksi akan dihapus dari HP ini dan dari database, jadi hilang di semua perangkat. Buat laporan Excel dulu kalau masih diperlukan.\n\nBudget, tabungan, dan jadwal tidak ikut terhapus."), L.t("Lanjutkan"), true, 0, () ->
                Sheet.confirm(a, L.t("Benar-benar hapus?"), L.t("Tindakan ini tidak bisa dibatalkan."), L.t("Hapus"), true, 3, () -> { Store.wipe(); a.toast(L.n(n, " transaksi dihapus")); }));
    }

    static final String[] PERIOD = {"Bulan Ini", "Bulan Lalu", "2 Minggu Terakhir", "3 Bulan Terakhir", "1 Tahun Terakhir", "Semua Data"};
    static String[] span(int i) {
        String t = Fmt.today(), ym = t.substring(0, 7);
        if (i == 0) return new String[]{ym + "-01", t};
        if (i == 1) { String m = Fmt.ymPlus(ym, -1); return new String[]{m + "-01", Fmt.ymLast(m)}; }
        if (i == 2) return new String[]{Fmt.plus(t, -13), t};
        if (i == 5) {
            String lo = "9999-12-31", hi = "0000-01-01";
            for (Tx x : Dompet.txs()) { if (x.date.compareTo(lo) < 0) lo = x.date; if (x.date.compareTo(hi) > 0) hi = x.date; }
            return Dompet.txs().isEmpty() ? new String[]{t, t} : new String[]{lo, hi};
        }
        String m = Fmt.ymPlus(ym, i == 3 ? -3 : -12);
        String from = Fmt.plus(m + "-" + Fmt.two(Math.min(Fmt.day(t), Fmt.day(Fmt.ymLast(m)))), 1), min = Kalender.low() + "-01";
        return new String[]{from.compareTo(min) < 0 ? min : from, t};
    }

    private static final String[] SHORT = {"Bulan-Ini", "Bulan-Lalu", "2-Minggu", "3-Bulan", "1-Tahun", "Semua"};
    private static int period;

    private void ask(final boolean pdf) {
        final Sheet s = new Sheet(a, pdf ? L.t("Export PDF") : L.t("Export Excel"), false);
        final Charts.Toggle list = toggle(true), recap = toggle(true);
        if (pdf) {
            option(s.body, L.t("Daftar transaksi"), L.t("Semua transaksi pada periode ini"), list);
            option(s.body, L.t("Ringkasan"), L.t("Total, grafik, dan pengeluaran per kategori"), recap);
        }
        final android.widget.TextView[] t = new android.widget.TextView[1];
        t[0] = Form.picker(s.body, L.t("Periode"), "calendar", L.t(PERIOD[period]), () -> Sheet.choose(a, L.t("Periode"), L.all(PERIOD), period, i -> { period = i; t[0].setText(L.t(PERIOD[i])); }));
        s.footer(Ui.btn(a, pdf ? L.t("Buat PDF") : L.t("Buat Excel"), true, () -> {
            if (pdf && !list.on && !recap.on) { a.toast(L.t("Pilih minimal satu isi laporan"), true); return; }
            if (make(pdf, period, recap.on, list.on)) a.close(s);
        }));
        a.open(s);
    }
    private Charts.Toggle toggle(boolean on) { return new Charts.Toggle(a, on); }
    private void option(LinearLayout p, String title, String sub, final Charts.Toggle g) {
        LinearLayout r = Ui.row(a), t = Ui.col(a);
        r.setBackground(Ui.tap(Ui.surface, 16));
        Ui.pad(r, 16, 13, 14, 13);
        t.addView(Ui.text(a, title, 15, Ui.text, 7));
        Ui.add(t, Ui.text(a, sub, 14, Ui.muted, 5), 4);
        Ui.grow(r, t, 0);
        Ui.add(r, g, 50, 30, 0, 10, 0, 0, 0);
        Ui.press(r, g::flip);
        Ui.add(p, r, 8);
    }

    /** Dari Beranda: pilih bulan, lalu laporannya langsung dibuat dan disimpan ke folder Download. */
    void quick(final boolean pdf) {
        java.util.TreeSet<String> ym = new java.util.TreeSet<>(java.util.Collections.reverseOrder()), yr = new java.util.TreeSet<>(java.util.Collections.reverseOrder());
        for (Tx x : Dompet.txs()) { ym.add(x.date.substring(0, 7)); yr.add(x.date.substring(0, 4)); }
        if (ym.isEmpty()) { a.toast(L.t("Belum ada transaksi untuk direkap"), true); return; }
        final java.util.ArrayList<String[]> l = new java.util.ArrayList<>();
        for (String m : ym) l.add(new String[]{m + "-01", Fmt.ymLast(m), Fmt.ymLabel(m)});
        for (String y : yr) l.add(new String[]{y + "-01-01", y + "-12-31", L.t("Tahun ") + y});
        String[] all = span(5);
        l.add(new String[]{all[0], all[1], L.t("Semua waktu")});
        String[] o = new String[l.size()];
        for (int i = 0; i < o.length; i++) o[i] = l.get(i)[2];
        Sheet.choose(a, pdf ? L.t("Rekap PDF") : L.t("Rekap Excel"), o, -1, i -> make(pdf, l.get(i), o[i], o[i].replace(' ', '-'), true, true));
    }
    private boolean make(boolean pdf, int i, boolean recap, boolean list) { return make(pdf, span(i), L.t(PERIOD[i]), L.t(SHORT[i]), recap, list); }
    private boolean make(final boolean pdf, final String[] s, final String label, final String part, final boolean recap, final boolean list) {
        final List<Tx> l = Store.range(s[0], s[1]);
        if (l.isEmpty()) { a.toast(L.t("Tidak ada transaksi pada periode ini"), true); return false; }
        a.busy(L.t("Menyiapkan laporan..."));
        final int gen = Store.gen();
        final String user = Store.user, name = (pdf ? L.t("xdape-laporan-") : "xdape-") + part + "-" + Fmt.today() + (pdf ? ".pdf" : ".xlsx");
        App.web.execute(() -> {
            boolean ok = true, kept = false;
            File f = FileProv.file(name);
            try (OutputStream o = new FileOutputStream(f)) {
                if (pdf) Report.write(o, l, label, s[0], s[1], user, recap, list);
                else Xlsx.write(o, l, label);
            } catch (Exception e) { ok = false; }
            if (ok) kept = download(f, name);
            final boolean good = ok, saved = kept;
            App.main.post(() -> {
                if (good && gen == Store.gen()) Reminder.laporan(App.ctx(), name, label, l.size(), saved);   // juga kalau aplikasi sudah ditinggal
                if (a.isFinishing()) return;
                if (good) ready(name, saved); else a.toast(L.t("Laporan gagal dibuat, coba lagi"), true);
            });
        });
        return true;
    }
    private void ready(final String name, boolean saved) {
        final Sheet s = new Sheet(a, L.t("Laporan siap"), false);
        s.body.addView(Ui.lines(Ui.text(a, name + (saved ? L.t("\nTersimpan di folder Download.") : ""), 14.5f, Ui.sub, 5)));
        LinearLayout r = Ui.row(a);
        Ui.grow(r, Ui.btn(a, L.t("Bagikan"), false, () -> { a.close(s); go(name, true); }), 0);
        Ui.grow(r, Ui.btn(a, L.t("Buka"), true, () -> { a.close(s); go(name, false); }), 10);
        s.footer(r);
        a.open(s);
    }
    private void go(String name, boolean share) {
        Uri u = FileProv.uri(name);
        Intent i = share ? new Intent(Intent.ACTION_SEND).setType(FileProv.mime(name)).putExtra(Intent.EXTRA_STREAM, u) : new Intent(Intent.ACTION_VIEW).setDataAndType(u, FileProv.mime(name));
        i.setClipData(ClipData.newRawUri("", u));
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try { a.startActivity(share ? Intent.createChooser(i, L.t("Bagikan laporan")).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION) : i); }
        catch (ActivityNotFoundException e) { a.toast(L.t("Belum ada aplikasi untuk membuka file ini"), true); }
    }
    /** Simpan ke folder Download (tanpa izin tambahan). */
    private static boolean download(File f, String name) {
        ContentValues v = new ContentValues();
        v.put("_display_name", name);
        v.put("mime_type", FileProv.mime(name));
        Uri u = null;
        try {
            u = App.ctx().getContentResolver().insert(Uri.parse("content://media/external/downloads"), v);
            if (u == null) return false;
            try (InputStream in = new FileInputStream(f); OutputStream o = App.ctx().getContentResolver().openOutputStream(u)) {
                byte[] b = new byte[16384];
                int n;
                while ((n = in.read(b)) > 0) o.write(b, 0, n);
            }
            return true;
        } catch (IOException | RuntimeException e) {
            if (u != null) try { App.ctx().getContentResolver().delete(u, null, null); } catch (RuntimeException x) { /* biarkan */ }
            return false;
        }
    }
}
