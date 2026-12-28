package id.xdape.app;

import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Tiket sesi login disimpan terenkripsi AES-GCM. Kuncinya ada di Android Keystore dan tidak bisa disalin keluar HP. */
final class Secret {
    private static final String ALIAS = "xdape_session", PREF = "s";
    private static String cached;

    private static SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        SecretKey k = (SecretKey) ks.getKey(ALIAS, null);
        if (k != null) return k;
        KeyGenerator g = KeyGenerator.getInstance("AES", "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return g.generateKey();
    }

    static synchronized String session() {
        if (cached != null) return cached;
        cached = "";
        String v = App.prefs().getString(PREF, "");
        int i = v.indexOf('.');
        if (i > 0) {
            try {
                Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
                c.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(v.substring(0, i), Base64.NO_WRAP)));
                cached = new String(c.doFinal(Base64.decode(v.substring(i + 1), Base64.NO_WRAP)), "UTF-8");
            } catch (Exception e) { cached = ""; }      // kunci hilang: cukup login lagi
        }
        return cached;
    }

    static synchronized void setSession(String s) {
        if (s.equals(cached)) return;
        cached = s;
        SharedPreferences.Editor e = App.prefs().edit();
        if (s.length() == 0) { e.remove(PREF).apply(); return; }
        try {
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, key());
            byte[] out = c.doFinal(s.getBytes("UTF-8"));
            e.putString(PREF, Base64.encodeToString(c.getIV(), Base64.NO_WRAP) + "." + Base64.encodeToString(out, Base64.NO_WRAP)).apply();
        } catch (Exception x) { e.remove(PREF).apply(); }   // tidak disimpan polos; sesi hanya berlaku sampai aplikasi ditutup
    }
    private Secret() {}
}
