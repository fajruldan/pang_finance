package id.xdape.app;

import android.os.Build;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.List;
import java.util.Map;

/** Jembatan ke server x-dape di Vercel. Semua panggilan harus dari thread latar. */
final class Api {
    static final String SITE = "https://www.xdape.site/";
    /** Alamat utama, dan alamat lama Vercel sebagai cadangan kalau yang utama tidak bisa disambung. Jangan hapus alamat lama di Vercel. */
    static String BASE = SITE + "api/", CADANGAN = "https://xdape-track.vercel.app/api/";
    private static volatile boolean lama;
    private static final String COOKIE = "xdape_sess";

    static final class Err extends Exception {
        final String code; final int status;
        Err(String code, String msg, int status) { super(msg); this.code = code; this.status = status; }
        boolean offline() { return "network-error".equals(code); }
    }

    static JSONObject call(String path, String method, JSONObject body) throws Err {
        HttpURLConnection c = null;
        int status;
        String text;
        try {
            byte[] b = body == null ? null : body.toString().getBytes("UTF-8");
            c = sambung(path, method, b);
            if (b != null) {
                OutputStream o = c.getOutputStream();
                o.write(b);
                o.close();
            }
            status = c.getResponseCode();
            text = read(status >= 400 ? c.getErrorStream() : c.getInputStream());
            keepCookie(c.getHeaderFields());
        } catch (IOException e) {
            throw new Err("network-error", L.t("Tidak ada koneksi internet"), 0);
        } finally {
            if (c != null) c.disconnect();
        }
        JSONObject d;
        try { d = new JSONObject(text); } catch (JSONException e) { d = null; }
        if (status < 200 || status >= 300 || d == null) {
            throw new Err(d == null ? "server-error" : d.optString("code", "server-error"),
                    d == null ? L.t("Server bermasalah (") + status + ")" : L.t(d.optString("message", "Terjadi kesalahan")), status);
        }
        return d;
    }

    /** Pindah alamat hanya kalau sambungannya sendiri gagal, jadi tidak ada permintaan yang terkirim dua kali. */
    private static HttpURLConnection sambung(String path, String method, byte[] body) throws IOException {
        for (int coba = 0; ; coba++) {
            HttpURLConnection c = (HttpURLConnection) new URL((lama ? CADANGAN : BASE) + path).openConnection();
            c.setConnectTimeout(15000);
            c.setReadTimeout(25000);
            c.setInstanceFollowRedirects(false);
            c.setUseCaches(false);
            c.setRequestMethod(method);
            c.setRequestProperty("Accept", "application/json");
            c.setRequestProperty("User-Agent", "XDapeApp/" + BuildInfo.VERSION + " (Linux; Android " + Build.VERSION.RELEASE + "; " + Build.MODEL + ")");
            String s = Secret.session();
            if (s.length() > 0) c.setRequestProperty("Cookie", COOKIE + "=" + s);
            if (body != null) {
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json");
                c.setFixedLengthStreamingMode(body.length);
            }
            try { c.connect(); return c; }
            catch (IOException e) {
                c.disconnect();
                lama = !lama;
                if (coba > 0) throw e;
            }
        }
    }

    /** Sapa server tanpa membawa atau menerima sesi, hanya supaya ia bangun. */
    static void ping(String path) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL((lama ? CADANGAN : BASE) + path).openConnection();
            c.setConnectTimeout(8000);
            c.setReadTimeout(12000);
            c.setUseCaches(false);
            c.getResponseCode();
        } catch (IOException e) { /* tidak apa-apa, tombol Masuk tetap bekerja */ }
        finally { if (c != null) c.disconnect(); }
    }

    private static void keepCookie(Map<String, List<String>> h) {
        for (Map.Entry<String, List<String>> e : h.entrySet()) {
            if (!"set-cookie".equalsIgnoreCase(e.getKey())) continue;
            for (String v : e.getValue()) {
                if (!v.startsWith(COOKIE + "=")) continue;
                int end = v.indexOf(';');
                Secret.setSession(v.substring(COOKIE.length() + 1, end < 0 ? v.length() : end));
            }
        }
    }

    static String read(InputStream in) throws IOException {
        if (in == null) return "";
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
        in.close();
        return o.toString("UTF-8");
    }
    private Api() {}
}
