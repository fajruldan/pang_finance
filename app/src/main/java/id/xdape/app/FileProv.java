package id.xdape.app;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;

/** Membagikan satu berkas (laporan, foto struk) ke aplikasi lain. Hanya bisa dibuka lewat izin sementara. */
public class FileProv extends ContentProvider {
    static final String AUTH = "id.xdape.app.files";
    static File file(String name) {
        File d = new File(App.ctx().getCacheDir(), "bagi");
        d.mkdirs();
        return new File(d, name);
    }
    static Uri uri(String name) { return new Uri.Builder().scheme("content").authority(AUTH).appendPath(name).build(); }
    static String mime(String n) {
        return n.endsWith(".pdf") ? "application/pdf" : n.endsWith(".xlsx") ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "image/jpeg";
    }
    private File of(Uri u) throws FileNotFoundException {
        String n = u.getLastPathSegment();
        if (n == null || u.getPathSegments().size() != 1 || !n.matches("[A-Za-z0-9 ._-]+") || n.startsWith(".")) throw new FileNotFoundException();
        return new File(new File(getContext().getCacheDir(), "bagi"), n);
    }
    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri u) { return mime(String.valueOf(u.getLastPathSegment())); }
    @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException { return ParcelFileDescriptor.open(of(u), ParcelFileDescriptor.parseMode(mode)); }
    @Override public Cursor query(Uri u, String[] p, String s, String[] sa, String o) {
        MatrixCursor c = new MatrixCursor(new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE});
        try { File f = of(u); c.addRow(new Object[]{f.getName(), f.length()}); } catch (FileNotFoundException e) { /* kosong */ }
        return c;
    }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
