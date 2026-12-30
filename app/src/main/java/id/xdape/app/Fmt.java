package id.xdape.app;

import java.util.Calendar;
import java.util.Locale;

/** Format uang dan tanggal. Tanggal selalu teks "yyyy-MM-dd", sama seperti di server. */
final class Fmt {
    /** Nama bulan di data yang juga dibaca situs: selalu Indonesia. */
    static final String[] BLN_ID = {"", "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"};
    static String[] BLN, BULAN, HARI, HR;
    static char SEP = '.';                                 // pemisah ribuan
    static { lang(); }
    static void lang() {
        BLN = L.en ? new String[]{"", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"} : BLN_ID;
        BULAN = L.en ? new String[]{"", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"}
                : new String[]{"", "Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"};
        HARI = L.en ? new String[]{"Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"} : new String[]{"Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"};
        HR = L.en ? new String[]{"Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"} : new String[]{"Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"};
        SEP = L.en ? ',' : '.';
    }

    static String num(long n) {
        String s = Long.toString(Math.abs(n));
        StringBuilder b = new StringBuilder(s.length() + 5);
        for (int i = 0; i < s.length(); i++) {
            if (i > 0 && (s.length() - i) % 3 == 0) b.append(SEP);
            b.append(s.charAt(i));
        }
        return b.toString();
    }
    /** Untuk data yang juga dibaca situs: selalu bertitik. */
    static String rpId(long n) { char c = SEP; return "Rp " + num(n).replace(c, '.'); }
    static String rp(long n) { return "Rp " + num(n); }
    static String signed(long n) { return (n < 0 ? "-" : "") + rp(n); }
    static String shortRp(long n) {
        double a = Math.abs((double) n);
        String s = n < 0 ? "-" : "";
        if (a >= 1e9) return s + dec(a / 1e9) + (L.en ? "B" : " M");
        if (a >= 1e6) return s + dec(a / 1e6) + (L.en ? "M" : " jt");
        if (a >= 1e3) return s + Math.round(a / 1e3) + (L.en ? "K" : " rb");
        return s + Math.round(a);
    }
    private static String dec(double v) {
        String s = String.format(Locale.US, "%.1f", v);
        if (s.endsWith(".0")) s = s.substring(0, s.length() - 2);
        return L.en ? s : s.replace('.', ',');
    }
    static long digits(CharSequence s) {
        long v = 0;
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c >= '0' && c <= '9' && v < 1000000000000L) v = v * 10 + (c - '0');
        }
        return v;
    }

    // ── tanggal ──
    static String two(int n) { return n < 10 ? "0" + n : "" + n; }
    static String ymd(int y, int m, int d) { return y + "-" + two(m) + "-" + two(d); }
    static String today() {
        Calendar c = Calendar.getInstance();
        return ymd(c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }
    static String nowTime() {
        Calendar c = Calendar.getInstance();
        return two(c.get(Calendar.HOUR_OF_DAY)) + ":" + two(c.get(Calendar.MINUTE));
    }
    static int year(String d) { return Integer.parseInt(d.substring(0, 4)); }
    static int month(String d) { return Integer.parseInt(d.substring(5, 7)); }
    static int day(String d) { return Integer.parseInt(d.substring(8, 10)); }
    static int daysIn(int y, int m) {
        if (m == 2) return (y % 4 == 0 && y % 100 != 0) || y % 400 == 0 ? 29 : 28;
        return m == 4 || m == 6 || m == 9 || m == 11 ? 30 : 31;
    }
    static boolean valid(String d) {
        if (d == null || d.length() != 10 || d.charAt(4) != '-' || d.charAt(7) != '-') return false;
        for (int i = 0; i < 10; i++) if (i != 4 && i != 7 && (d.charAt(i) < '0' || d.charAt(i) > '9')) return false;
        int m = month(d), dd = day(d);
        return m >= 1 && m <= 12 && dd >= 1 && dd <= daysIn(year(d), m);
    }
    /** Nomor urut hari sejak 1970-01-01. */
    static long epoch(String s) {
        int y = year(s), m = month(s), d = day(s);
        if (m <= 2) y--;
        int era = Math.floorDiv(y, 400), yoe = y - era * 400;
        int doy = (153 * (m + (m > 2 ? -3 : 9)) + 2) / 5 + d - 1;
        return era * 146097L + (yoe * 365 + yoe / 4 - yoe / 100 + doy) - 719468;
    }
    static String fromEpoch(long z) {
        z += 719468;
        long era = Math.floorDiv(z, 146097L);
        int doe = (int) (z - era * 146097), yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
        int doy = doe - (365 * yoe + yoe / 4 - yoe / 100), mp = (5 * doy + 2) / 153;
        int d = doy - (153 * mp + 2) / 5 + 1, m = mp < 10 ? mp + 3 : mp - 9;
        return ymd((int) (yoe + era * 400) + (m <= 2 ? 1 : 0), m, d);
    }
    static String plus(String d, int n) { return fromEpoch(epoch(d) + n); }
    /** 0 = Minggu ... 6 = Sabtu */
    static int dow(String d) { return (int) Math.floorMod(epoch(d) + 4, 7L); }
    /** ym = "yyyy-MM" */
    static String ymPlus(String ym, int n) {
        int t = year(ym + "-01") * 12 + month(ym + "-01") - 1 + n;
        return (t / 12) + "-" + two(t % 12 + 1);
    }
    static String ymLast(String ym) { return ym + "-" + two(daysIn(year(ym + "-01"), month(ym + "-01"))); }
    static String ymLabel(String ym) { return BULAN[month(ym + "-01")] + " " + ym.substring(0, 4); }
    static String tgl(String d) { return !valid(d) ? "-" : day(d) + " " + BLN[month(d)] + " " + d.substring(0, 4); }
    static String hari(String d) {
        String t = today();
        if (d.equals(t)) return L.t("Hari ini");
        if (d.equals(plus(t, -1))) return L.t("Kemarin");
        return HARI[dow(d)] + ", " + day(d) + " " + BLN[month(d)] + (d.substring(0, 4).equals(t.substring(0, 4)) ? "" : " " + d.substring(0, 4));
    }
    /** "Senin, 27 November 2026" */
    static String lengkap(String d) { return HARI[dow(d)] + ", " + day(d) + " " + BULAN[month(d)] + " " + d.substring(0, 4); }
    static String hariPendek(String d) {
        String h = hari(d);
        return h.equals(L.t("Hari ini")) || h.equals(L.t("Kemarin")) ? h : day(d) + " " + BLN[month(d)] + (d.substring(0, 4).equals(today().substring(0, 4)) ? "" : " " + d.substring(0, 4));
    }
    static String waktu(long ms) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(ms);
        return c.get(Calendar.DAY_OF_MONTH) + " " + BLN[c.get(Calendar.MONTH) + 1] + " " + c.get(Calendar.YEAR) + ", " + two(c.get(Calendar.HOUR_OF_DAY)) + ":" + two(c.get(Calendar.MINUTE));
    }
    private Fmt() {}
}
