package id.xdape.app;

import android.text.Editable;
import android.text.TextWatcher;
import android.widget.EditText;

/**
 * Daftar bernomor saat mengetik. Nomor hanya diteruskan kalau barisnya sendiri diawali "1." / "1)" atau "A." / "a)";
 * selain itu Enter cuma pindah baris. Enter di baris yang isinya nomor saja mengakhiri daftar.
 */
final class Nomor implements TextWatcher {
    private final EditText e;
    private int enter = -1;                 // letak Enter yang baru ditekan
    private boolean busy, hadLine;
    private Nomor(EditText e) { this.e = e; }
    static void on(EditText e) { e.addTextChangedListener(new Nomor(e)); }

    /** Panjang penanda di awal baris ("12. " = 4), atau 0. Huruf wajib diikuti spasi, supaya "a.n. Budi" dan "1.500" tidak dianggap daftar. */
    static int mark(String s) {
        int i = 0, n = s.length();
        while (i < n && i < 3 && s.charAt(i) >= '0' && s.charAt(i) <= '9') i++;
        boolean num = i > 0;
        if (!num && n > 0 && letter(s.charAt(0))) i = 1;
        if (i == 0 || i >= n || s.charAt(i) != '.' && s.charAt(i) != ')') return 0;
        i++;
        if (i == n) return i;
        if (s.charAt(i) == ' ') { while (i < n && s.charAt(i) == ' ') i++; return i; }
        return num && !Character.isDigit(s.charAt(i)) ? i : 0;
    }
    private static boolean letter(char c) { return c >= 'A' && c <= 'Z' || c >= 'a' && c <= 'z'; }
    /** Penanda sesudahnya: "1." → "2. ", "A)" → "B) ". Kosong setelah Z atau 999. */
    static String next(String line) {
        int m = mark(line);
        if (m == 0) return "";
        int k = 0;
        while (line.charAt(k) != '.' && line.charAt(k) != ')') k++;
        String id = line.substring(0, k), end = line.charAt(k) + " ";
        if (letter(id.charAt(0))) return id.equalsIgnoreCase("z") ? "" : (char) (id.charAt(0) + 1) + end;
        int v = Integer.parseInt(id) + 1;
        return v > 999 ? "" : v + end;
    }

    @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {
        hadLine = false;
        for (int i = start; i < start + count; i++) if (s.charAt(i) == '\n') hadLine = true;
    }
    @Override public void onTextChanged(CharSequence s, int start, int before, int count) {
        if (busy) return;
        // sebagian papan ketik mengirim ulang kata terakhir bersama Enter, jadi yang dilihat selisihnya
        enter = !hadLine && count == before + 1 && s.charAt(start + count - 1) == '\n' ? start + count - 1 : -1;
    }
    @Override public void afterTextChanged(Editable s) {
        if (busy || enter < 0) return;
        int at = enter;
        enter = -1;
        String t = s.toString();
        int from = t.lastIndexOf('\n', at - 1) + 1;
        String line = t.substring(from, at);
        if (at == 0) return;
        int m = mark(line);
        if (m == 0) return;
        busy = true;
        if (m == line.length()) {                                   // nomor tanpa isi: daftar selesai
            s.replace(from, at + 1, "");
            e.setSelection(Math.min(from, s.length()));
        } else {
            String add = next(line);
            if (add.length() > 0) {
                s.replace(at + 1, at + 1, add);
                e.setSelection(Math.min(at + 1 + add.length(), s.length()));
                shift(s, at + 1);
            }
        }
        busy = false;
    }
    /** Baris disisipkan di tengah daftar: nomor di bawahnya ikut bergeser. */
    private static void shift(Editable s, int from) {
        while (true) {
            String t = s.toString();
            int nl = t.indexOf('\n', from);
            if (nl < 0) return;
            String want = next(t.substring(from, nl));
            int end = t.indexOf('\n', nl + 1);
            String line = t.substring(nl + 1, end < 0 ? t.length() : end);
            int m = mark(line);
            if (want.length() == 0 || m == 0 || letter(line.charAt(0)) != letter(want.charAt(0))) return;
            if (line.startsWith(want)) return;                       // sudah berurutan
            s.replace(nl + 1, nl + 1 + m, want);
            from = nl + 1;
        }
    }
}
