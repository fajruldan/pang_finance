package id.xdape.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;
import android.net.Uri;
import android.util.Base64;
import android.view.MotionEvent;
import android.view.View;
import android.widget.LinearLayout;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;

/** Foto profil: langsung tampil di HP, lalu disimpan di database supaya muncul lagi di HP lain atau setelah pasang ulang. */
final class Foto {
    private static Bitmap now;
    private static String of = "";                         // akun pemilik foto yang sedang dimuat
    private static File file(String uid) { return new File(App.ctx().getFilesDir(), "foto_" + uid.replaceAll("[^A-Za-z0-9_-]", "_") + ".jpg"); }

    static Bitmap get() {
        if (!of.equals(Store.uid)) {
            of = Store.uid;
            File f = file(of);
            now = of.length() > 0 && f.exists() ? BitmapFactory.decodeFile(f.getPath()) : null;
        }
        return now;
    }
    static void forget() {
        if (!Store.flag("foto_kirim")) { file(Store.uid).delete(); App.prefs().edit().remove(Store.pref("foto_rev")).apply(); }
        now = null; of = "";
    }

    /** Akun dihapus: foto di HP ikut hilang walaupun belum terkirim. */
    static void wipe() { file(Store.uid).delete(); now = null; of = ""; }

    /** b = null berarti dihapus. */
    static void set(Bitmap b) {
        get();
        now = b;
        try { save(file(Store.uid), b == null ? null : jpeg(b)); } catch (IOException e) { /* tetap dicoba kirim dari memori */ }
        Store.setFlag("foto_kirim", true);
        if (Store.listener != null) Store.listener.onData();
    }
    private static byte[] jpeg(Bitmap b) { ByteArrayOutputStream o = new ByteArrayOutputStream(); b.compress(Bitmap.CompressFormat.JPEG, 86, o); return o.toByteArray(); }
    private static void save(File f, byte[] b) throws IOException {
        if (b == null) { f.delete(); return; }
        try (FileOutputStream o = new FileOutputStream(f)) { o.write(b); }
    }

    interface Done { void on(String err); }
    /** Kirim foto yang belum terkirim, atau ambil kalau di database ada yang lebih baru. */
    static void sync(final Done done) {
        if (Store.uid.length() == 0) return;
        final int g = Store.gen();
        final String uid = Store.uid, key = Store.pref("foto_rev");
        final Bitmap mine = get();
        final boolean send = Store.flag("foto_kirim");
        final long rev = App.prefs().getLong(key, 0);
        App.pic.execute(() -> {
            if (g != Store.gen()) return;
            String err = "";
            try {
                if (send) {
                    Object v = mine == null ? JSONObject.NULL : "data:image/jpeg;base64," + Base64.encodeToString(jpeg(mine), Base64.NO_WRAP);
                    final long r = Api.call("user-doc", "PUT", new JSONObject().put("photo", v)).optLong("rev");
                    App.main.post(() -> { if (g != Store.gen()) return; App.prefs().edit().putLong(key, r).apply(); if (get() == mine) Store.setFlag("foto_kirim", false); if (Store.listener != null) Store.listener.onSync(); });
                } else {
                    JSONObject d = Api.call("user-doc?part=photo&rev=" + rev, "GET", null);
                    if (d.has("photo") && d.optLong("rev") != rev) {
                        final long r = d.optLong("rev");
                        String p = d.isNull("photo") ? "" : d.optString("photo");
                        final byte[] raw = p.length() == 0 ? null : Base64.decode(p.substring(p.indexOf(',') + 1), Base64.NO_WRAP);
                        final Bitmap b = raw == null ? null : BitmapFactory.decodeByteArray(raw, 0, raw.length);
                        App.main.post(() -> {
                            if (g != Store.gen() || Store.flag("foto_kirim")) return;
                            try { save(file(uid), raw); } catch (IOException e) { return; }
                            of = uid; now = b;
                            App.prefs().edit().putLong(key, r).apply();
                            if (Store.listener != null) Store.listener.onData();
                        });
                    }
                }
            } catch (JSONException e) { err = L.t("Foto gagal dikirim"); }
            catch (Api.Err e) { err = e.offline() ? L.t("Foto tersimpan di HP, dikirim saat online") : e.getMessage(); }
            catch (IllegalArgumentException e) { err = L.t("Foto dari database tidak terbaca"); }
            final String er = err;
            if (done != null) App.main.post(() -> { if (g == Store.gen()) done.on(er); });
        });
    }

    /** Keadaan foto untuk kartu profil: "" kalau tidak ada yang perlu dikatakan. */
    static String state() {
        if (Store.flag("foto_kirim")) return L.t("Foto belum tersimpan di database, dicoba lagi otomatis");
        return "";
    }

    // ── tampilan ──
    static final class Avatar extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        private final RectF r = new RectF();
        Avatar(Context c) { super(c); setContentDescription(L.t("Foto profil")); }
        @Override protected void onDraw(Canvas c) {
            float w = getWidth(), h = getHeight();
            r.set(0, 0, w, h);
            Bitmap b = get();
            if (b != null) {
                BitmapShader s = new BitmapShader(b, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
                Matrix m = new Matrix();
                m.setScale(w / b.getWidth(), h / b.getHeight());
                s.setLocalMatrix(m);
                p.setShader(s);
                c.drawRoundRect(r, w / 2, w / 2, p);
                p.setShader(null);
                return;
            }
            p.setColor(Ui.NOTE);
            c.drawRoundRect(r, w / 2, w / 2, p);
            p.setColor(Ui.INK);
            p.setTypeface(Ui.font(8));
            p.setTextSize(w * .42f);
            p.setTextAlign(Paint.Align.CENTER);
            c.drawText(Store.user.length() > 0 ? Store.user.substring(0, 1).toUpperCase() : "?", w / 2, h / 2 + w * .15f, p);
        }
    }

    static void menu(final MainActivity a) {
        final Sheet s = new Sheet(a, L.t("Foto profil"), false);
        LinearLayout c = Ui.col(a);
        c.setGravity(android.view.Gravity.CENTER_HORIZONTAL);
        Ui.add(c, new Avatar(a), 120, 120, 0, 0, 6, 0, 10);
        s.body.addView(c);
        if (get() != null) Ui.add(s.body, Ui.danger(a, L.t("Hapus foto"), () -> { a.close(s); set(null); push(a, L.t("Foto dihapus")); }), 10);
        LinearLayout r = Ui.row(a);
        Ui.grow(r, Ui.btn(a, L.t("Pilih dari galeri"), false, () -> { a.close(s); Scan.gallery(a, MainActivity.REQ_FOTO_GALERI); }), 0);
        Ui.grow(r, Ui.btn(a, L.t("Ambil foto"), true, () -> { a.close(s); Scan.camera(a, MainActivity.REQ_FOTO_KAMERA); }), 10);
        s.footer(r);
        a.open(s);
    }
    private static void push(final MainActivity a, final String ok) { sync(e -> a.toast(e.length() == 0 ? ok : e, e.length() > 0)); }

    /** Buka gambar pilihan, lalu atur posisinya. */
    static void edit(final MainActivity a, final Uri u) {
        App.web.execute(() -> {
            Bitmap b = null;
            try { b = Scan.load(u, 1400); } catch (Exception e) { /* pesan di bawah */ }
            final Bitmap pic = b;
            App.main.post(() -> {
                if (Store.uid.length() == 0) return;
                if (pic == null) { a.toast(L.t("Gambar tidak bisa dibuka"), true); return; }
                final Sheet s = new Sheet(a, L.t("Atur foto"), true);
                final Crop c = new Crop(a, pic);
                Ui.add(s.body, c, Ui.M, 340, 0, 0, 10, 0, 0);
                Ui.add(s.body, Ui.center(Ui.text(a, L.t("Geser untuk mengatur posisi, cubit untuk memperbesar"), 15, Ui.muted, 5)), 16);
                s.footer(Ui.btn(a, L.t("Pakai foto ini"), true, () -> { a.close(s); set(c.result(384)); push(a, L.t("Foto profil disimpan")); }));
                a.open(s);
            });
        });
    }

    static final class Crop extends View {
        private final Bitmap b;
        private float zoom = 1, ox, oy, lx, ly, span;        // ox, oy = geseran pusat gambar dari pusat bingkai
        private int fingers;
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        private final Matrix m = new Matrix();
        private final Path hole = new Path();
        private final RectF r = new RectF();
        Crop(Context c, Bitmap b) { super(c); this.b = b; setContentDescription(L.t("Atur posisi foto")); }

        private float side() { return Math.min(getWidth(), getHeight()) * .86f; }
        private float scale() { return side() / Math.min(b.getWidth(), b.getHeight()) * zoom; }
        private void clamp() {
            zoom = Math.min(5, Math.max(1, zoom));
            float mx = Math.max(0, (b.getWidth() * scale() - side()) / 2), my = Math.max(0, (b.getHeight() * scale() - side()) / 2);
            ox = Math.min(mx, Math.max(-mx, ox));
            oy = Math.min(my, Math.max(-my, oy));
        }
        void move(float dx, float dy, float z) { ox = (ox + dx) * z; oy = (oy + dy) * z; zoom *= z; clamp(); invalidate(); }

        @Override public boolean onTouchEvent(MotionEvent e) {
            getParent().requestDisallowInterceptTouchEvent(true);
            int n = e.getPointerCount(), a = e.getActionMasked();
            float x = 0, y = 0, d = 0;
            int up = a == MotionEvent.ACTION_POINTER_UP ? e.getActionIndex() : -1, k = 0;
            for (int i = 0; i < n; i++) if (i != up) { x += e.getX(i); y += e.getY(i); k++; }
            x /= Math.max(1, k); y /= Math.max(1, k);
            for (int i = 0; i < n; i++) if (i != up) d += (float) Math.hypot(e.getX(i) - x, e.getY(i) - y);
            if (a == MotionEvent.ACTION_MOVE && k == fingers) move(x - lx, y - ly, k > 1 && span > 0 && d > 0 ? d / span : 1);
            lx = x; ly = y; span = d; fingers = k;
            return true;
        }
        @Override protected void onDraw(Canvas c) {
            float s = scale(), q = side();
            m.reset();
            m.postScale(s, s);
            m.postTranslate(getWidth() / 2f + ox - b.getWidth() * s / 2, getHeight() / 2f + oy - b.getHeight() * s / 2);
            c.save();
            c.clipRect(0, 0, getWidth(), getHeight());
            c.drawBitmap(b, m, p);
            r.set((getWidth() - q) / 2, (getHeight() - q) / 2, (getWidth() + q) / 2, (getHeight() + q) / 2);
            hole.reset();
            hole.setFillType(Path.FillType.EVEN_ODD);
            hole.addRect(0, 0, getWidth(), getHeight(), Path.Direction.CW);
            hole.addRoundRect(r, q * .34f, q * .34f, Path.Direction.CW);
            p.setStyle(Paint.Style.FILL);
            p.setColor(Ui.alpha(Ui.bg, .78f));
            c.drawPath(hole, p);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(Ui.dp(2));
            p.setColor(Ui.NOTE);
            c.drawRoundRect(r, q * .34f, q * .34f, p);
            p.setStyle(Paint.Style.FILL);
            c.restore();
        }
        Bitmap result(int size) {
            clamp();
            int n = Math.min(Math.min(b.getWidth(), b.getHeight()), Math.round(side() / scale()));
            int x = Math.max(0, Math.min(b.getWidth() - n, Math.round(b.getWidth() / 2f - ox / scale() - n / 2f)));
            int y = Math.max(0, Math.min(b.getHeight() - n, Math.round(b.getHeight() / 2f - oy / scale() - n / 2f)));
            return Bitmap.createScaledBitmap(Bitmap.createBitmap(b, x, y, n, n), size, size, true);
        }
    }
    private Foto() {}
}
