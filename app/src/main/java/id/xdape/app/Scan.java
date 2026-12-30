package id.xdape.app;

import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.net.Uri;
import android.provider.MediaStore;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Scan struk: foto dikirim ke OpenAI memakai API key akun, hasilnya diperiksa dulu di form sebelum disimpan. */
final class Scan {
    static void open(final MainActivity a) {
        final Sheet s = new Sheet(a, L.t("Scan struk"), false);
        s.body.addView(Ui.lines(Ui.text(a, L.t("Foto nota dengan cahaya cukup dan pastikan total belanja terlihat. Hasilnya bisa Anda periksa sebelum disimpan."), 14.5f, Ui.sub, 5)));
        android.widget.LinearLayout r = Ui.row(a);
        Ui.grow(r, Ui.btn(a, L.t("Pilih gambar"), false, () -> { a.close(s); gallery(a, MainActivity.REQ_GALLERY); }), 0);
        Ui.grow(r, Ui.btn(a, L.t("Ambil foto"), true, () -> { a.close(s); camera(a, MainActivity.REQ_CAMERA); }), 10);
        s.footer(r);
        a.open(s);
    }
    static void camera(MainActivity a, int req) {
        Uri u = FileProv.uri("struk.jpg");
        Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, u);
        i.setClipData(ClipData.newRawUri("", u));
        i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try { a.startActivityForResult(i, req); } catch (ActivityNotFoundException e) { a.toast(L.t("Aplikasi kamera tidak ditemukan"), true); }
    }
    static void gallery(MainActivity a, int req) {
        try { a.startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE), req); }
        catch (ActivityNotFoundException e) { a.toast(L.t("Aplikasi galeri tidak ditemukan"), true); }
    }

    static final class Fail extends Exception { Fail(String m) { super(m); } }

    static void read(final MainActivity a, final Uri u) {
        final Sheet s = new Sheet(a, L.t("Membaca struk..."), false);
        s.body.addView(Ui.lines(Ui.text(a, L.t("Biasanya selesai dalam beberapa detik."), 14.5f, Ui.sub, 5)));
        final int g = Store.gen();
        a.open(s);
        App.web.execute(() -> {
            Tx t = null;
            String err = null;
            try {
                String key = Api.call("user-doc", "GET", null).getJSONObject("doc").optString("openaiKey");
                if (key.length() == 0) throw new Fail(L.t("Isi OpenAI API key di Pengaturan dulu"));
                t = ask(key, image(u));
            } catch (Fail e) { err = e.getMessage(); }
            catch (Api.Err e) { err = e.getMessage(); }
            catch (Exception e) { err = L.t("Struk gagal dibaca, coba foto ulang"); }
            final Tx tx = t; final String er = err;
            App.main.post(() -> {
                if (s.closing || g != Store.gen()) return;       // dibatalkan
                a.close(s);
                if (er != null) { a.toast(er, true); return; }
                TxForm.open(a, null, tx.income, tx);
                Reminder.scan(a, tx);
            });
        });
    }

    /** Buka gambar, perkecil sampai sisi terpanjang max piksel, dan tegakkan arahnya. */
    static Bitmap load(Uri u, int max) throws IOException, Fail {
        File f = FileProv.file("baca.jpg");
        try (InputStream in = App.ctx().getContentResolver().openInputStream(u); FileOutputStream o = new FileOutputStream(f)) {
            if (in == null) throw new Fail(L.t("Gambar tidak bisa dibuka"));
            byte[] b = new byte[16384];
            int n;
            while ((n = in.read(b)) > 0) o.write(b, 0, n);
        }
        try {
            BitmapFactory.Options q = new BitmapFactory.Options();
            q.inJustDecodeBounds = true;
            BitmapFactory.decodeFile(f.getPath(), q);
            int big = Math.max(q.outWidth, q.outHeight);
            if (big <= 0) throw new Fail(L.t("Gambar tidak bisa dibuka"));
            q.inJustDecodeBounds = false;
            q.inSampleSize = Integer.highestOneBit(Math.max(1, big / max));
            Bitmap b = BitmapFactory.decodeFile(f.getPath(), q);
            if (b == null) throw new Fail(L.t("Gambar tidak bisa dibuka"));
            int o = new ExifInterface(f.getPath()).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1);
            Matrix m = new Matrix();
            float k = Math.min(1f, max / (float) Math.max(b.getWidth(), b.getHeight()));
            m.postScale(k, k);
            m.postRotate(o == 6 ? 90 : o == 3 ? 180 : o == 8 ? 270 : 0);
            return Bitmap.createBitmap(b, 0, 0, b.getWidth(), b.getHeight(), m, true);
        } finally {
            f.delete();
            FileProv.file("struk.jpg").delete();
        }
    }
    private static String image(Uri u) throws IOException, Fail {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        load(u, 1600).compress(Bitmap.CompressFormat.JPEG, 82, out);
        return "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
    }

    private static Tx ask(String key, String img) throws IOException, JSONException, Fail {
        StringBuilder cats = new StringBuilder();
        for (Cats.Cat c : Cats.OUT) cats.append(c.val).append(", ");
        for (Cats.Cat c : Cats.IN) cats.append(c.val).append(", ");
        String prompt = "Analisa struk/nota belanja ini. Balas HANYA dengan JSON tanpa markdown: {\"desc\": \"nama toko atau deskripsi singkat\", \"amount\": 12500, \"cat\": \"PERSIS salah satu dari: " + cats
                + "\", \"date\": \"YYYY-MM-DD, kalau tidak ada pakai " + Fmt.today() + "\", \"type\": \"expense atau income\"}. Kalau bukan struk/nota: {\"error\": \"bukan struk\"}";
        JSONArray content = new JSONArray().put(new JSONObject().put("type", "text").put("text", prompt))
                .put(new JSONObject().put("type", "image_url").put("image_url", new JSONObject().put("url", img)));
        byte[] body = new JSONObject().put("model", "gpt-4o").put("max_tokens", 500).put("temperature", 0.1)
                .put("messages", new JSONArray().put(new JSONObject().put("role", "user").put("content", content))).toString().getBytes("UTF-8");
        HttpURLConnection c = (HttpURLConnection) new URL("https://api.openai.com/v1/chat/completions").openConnection();
        try {
            c.setConnectTimeout(15000);
            c.setReadTimeout(60000);
            c.setRequestMethod("POST");
            c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json");
            c.setRequestProperty("Authorization", "Bearer " + key);
            c.setFixedLengthStreamingMode(body.length);
            c.getOutputStream().write(body);
            int st = c.getResponseCode();
            if (st == 401) throw new Fail(L.t("OpenAI API key ditolak, periksa di Pengaturan"));
            if (st == 429) throw new Fail(L.t("Kuota OpenAI habis atau terlalu sering, coba lagi nanti"));
            if (st != 200) throw new Fail(L.t("OpenAI sedang bermasalah (") + st + ")");
            return parse(new JSONObject(Api.read(c.getInputStream())).getJSONArray("choices").getJSONObject(0).getJSONObject("message").getString("content"));
        } finally { c.disconnect(); }
    }
    static Tx parse(String text) throws JSONException, Fail {
        JSONObject r = new JSONObject(text.replace("```json", "").replace("```", "").trim());
        if (r.has("error")) throw new Fail(L.t("Gambar ini bukan struk atau nota"));
        boolean in = "income".equals(r.optString("type"));
        String cat = "", want = r.optString("cat");
        for (Cats.Cat k : in ? Cats.IN : Cats.OUT) if (k.val.equals(want) || want.length() > 3 && want.contains(k.name)) cat = k.val;
        if (cat.length() == 0) cat = in ? "💵 Pendapatan Lainnya" : "💸 Lainnya";
        String d = r.optString("date");
        return new Tx("", in, r.optString("desc"), cat, Cats.icon(cat), Math.max(0, Math.round(r.optDouble("amount", 0))), Fmt.valid(d) && d.compareTo(Kalender.low()) >= 0 ? d : Fmt.today(), "", 0, "");
    }
    private Scan() {}
}
