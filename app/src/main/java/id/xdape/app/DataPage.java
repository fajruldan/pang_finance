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
        body.addView(header("Laporan & data", null));
        section("Buat laporan");
        item(body, "file-text", "Laporan PDF", "Ringkasan, grafik, dan daftar transaksi", null, () -> ask(true));
        item(body, "table", "Excel (.xlsx)", "Untuk diolah lagi di Excel atau Google Sheets", null, () -> ask(false));

        section("Database");
        int p = Store.pending();
        String s = Store.syncing ? "Menyinkronkan..." : Store.syncError.length() > 0 ? Store.syncError : Fmt.num(Store.txs.size()) + " transaksi" + (Store.lastSync > 0 ? ", sinkron " + Fmt.waktu(Store.lastSync) : "");
        item(body, "refresh-cw", "Sinkronkan sekarang", s + (p > 0 && !Store.syncing ? ". " + p + " perubahan menunggu dikirim" : ""), null, a::pull);
        if (Store.syncWarn.length() > 0) {
            LinearLayout w = Ui.row(a);
            w.setBackground(Ui.box(Ui.amberBg, 16));
            Ui.pad(w, 14, 13, 14, 13);
            Ui.grow(w, Ui.lines(Ui.text(a, Store.syncWarn, 13.5f, Ui.amber, 7)), 0);
            Ui.add(body, w, 8);
        }
        item(body, "cloud-download", "Pulihkan dari database", "Ganti isi HP ini dengan data di database", null, () -> {
            if (!App.online()) { a.toast("Tidak ada koneksi internet", true); return; }
            Sheet.confirm(a, "Pulihkan dari database?", "Isi di HP ini diganti dengan data di database. Perubahan yang belum terkirim akan hilang.", "Pulihkan", true, 0, () -> { a.toast("Mengambil data..."); Store.restore(); });
        });

        section("Zona berbahaya");
        Ui.add(body, Ui.danger(a, "Hapus semua transaksi", this::wipe), 8);
    }
    private void wipe() {
        final int n = Store.txs.size();
        if (n == 0) { a.toast("Tidak ada transaksi untuk dihapus", true); return; }
        Sheet.confirm(a, "Hapus semua transaksi?", Fmt.num(n) + " transaksi akan dihapus dari HP ini dan dari database, jadi hilang di semua perangkat. Buat laporan Excel dulu kalau masih diperlukan.\n\nBudget, tabungan, dan jadwal tidak ikut terhapus.", "Lanjutkan", true, 0, () ->
                Sheet.confirm(a, "Benar-benar hapus?", "Tindakan ini tidak bisa dibatalkan.", "Hapus", true, 3, () -> { Store.wipe(); a.toast(Fmt.num(n) + " transaksi dihapus"); }));
    }

    static final String[] PERIOD = {"Bulan ini", "Bulan lalu", "2 minggu terakhir", "3 bulan terakhir", "1 tahun terakhir", "Semua data"};
    static String[] span(int i) {
        String t = Fmt.today(), ym = t.substring(0, 7);
        if (i == 0) return new String[]{ym + "-01", t};
        if (i == 1) { String m = Fmt.ymPlus(ym, -1); return new String[]{m + "-01", Fmt.ymLast(m)}; }
        if (i == 2) return new String[]{Fmt.plus(t, -13), t};
        if (i == 5) {
            String lo = t, hi = t;
            for (Tx x : Store.txs) { if (x.date.compareTo(lo) < 0) lo = x.date; if (x.date.compareTo(hi) > 0) hi = x.date; }
            return new String[]{lo, hi};
        }
        String m = Fmt.ymPlus(ym, i == 3 ? -3 : -12);
        return new String[]{Fmt.plus(m + "-" + Fmt.two(Math.min(Fmt.day(t), Fmt.day(Fmt.ymLast(m)))), 1), t};
    }

    private void ask(final boolean pdf) {
        Sheet.choose(a, pdf ? "Periode laporan PDF" : "Periode Excel", PERIOD, -1, i -> {
            final String[] s = span(i);
            final List<Tx> l = Store.range(s[0], s[1]);
            if (l.isEmpty()) { a.toast("Tidak ada transaksi pada periode ini", true); return; }
            a.toast("Menyiapkan laporan...");
            final String user = Store.user, name = "x-dape " + PERIOD[i] + " " + Fmt.today() + (pdf ? ".pdf" : ".xlsx");
            App.web.execute(() -> {
                boolean ok = true, kept = false;
                File f = FileProv.file(name);
                try (OutputStream o = new FileOutputStream(f)) {
                    if (pdf) Report.write(o, l, PERIOD[i], s[0], s[1], user); else Xlsx.write(o, l, PERIOD[i] + " (" + Fmt.tgl(s[0]) + " - " + Fmt.tgl(s[1]) + ")");
                } catch (Exception e) { ok = false; }
                if (ok) kept = download(f, name);
                final boolean good = ok, saved = kept;
                App.main.post(() -> { if (a.isFinishing()) return; if (good) ready(name, saved); else a.toast("Laporan gagal dibuat, coba lagi", true); });
            });
        });
    }
    private void ready(final String name, boolean saved) {
        final Sheet s = new Sheet(a, "Laporan siap", false);
        s.body.addView(Ui.lines(Ui.text(a, name + (saved ? "\nTersimpan di folder Download." : ""), 14.5f, Ui.sub, 5)));
        LinearLayout r = Ui.row(a);
        Ui.grow(r, Ui.btn(a, "Bagikan", false, () -> { a.close(s); go(name, true); }), 0);
        Ui.grow(r, Ui.btn(a, "Buka", true, () -> { a.close(s); go(name, false); }), 10);
        s.footer(r);
        a.open(s);
    }
    private void go(String name, boolean share) {
        Uri u = FileProv.uri(name);
        Intent i = share ? new Intent(Intent.ACTION_SEND).setType(FileProv.mime(name)).putExtra(Intent.EXTRA_STREAM, u) : new Intent(Intent.ACTION_VIEW).setDataAndType(u, FileProv.mime(name));
        i.setClipData(ClipData.newRawUri("", u));
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try { a.startActivity(share ? Intent.createChooser(i, "Bagikan laporan").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION) : i); }
        catch (ActivityNotFoundException e) { a.toast("Belum ada aplikasi untuk membuka file ini", true); }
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
