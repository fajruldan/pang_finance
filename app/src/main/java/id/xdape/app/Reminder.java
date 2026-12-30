package id.xdape.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ClipData;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.drawable.Icon;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;

/**
 * Notifikasi saat aplikasi sedang tidak dibuka: transaksi rutin yang dicatat, budget menipis, tenggat tabungan,
 * dan pengingat mencatat jam 20.00. Diperiksa dua kali sehari, dan data terbaru diambil dulu kalau ada internet.
 */
public class Reminder extends JobService {
    private static final String IZIN = "android.permission.POST_NOTIFICATIONS";
    private static final int JOB = 1, MALAM = 20;

    static boolean allowed(Context c) { return c.checkSelfPermission(IZIN) == PackageManager.PERMISSION_GRANTED; }
    static boolean on(Context c) { return Store.flag("notif") && allowed(c); }

    /** Saat aplikasi dibuka. Yang pertama kali: minta izin sekali, lalu notifikasi langsung hidup. */
    static void start(final MainActivity a) {
        if (!Store.flag("notif_tanya")) {
            Store.setFlag("notif_tanya", true);
            if (allowed(a)) Store.setFlag("notif", true);
            else { final int g = Store.gen(); App.main.postDelayed(() -> { if (g == Store.gen() && App.open) a.requestPermissions(new String[]{IZIN}, MainActivity.REQ_NOTIF); else Store.setFlag("notif_tanya", false); }, 1500); return; }
        }
        schedule(a);
        masuk(a);
    }
    static void schedule(Context c) {
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        alarm(c);
        if (!Store.flag("notif")) { js.cancel(JOB); return; }
        Store.made.clear();                              // sudah terlihat di aplikasi
        for (JobInfo i : js.getAllPendingJobs()) if (i.getId() == JOB) return;
        js.schedule(new JobInfo.Builder(JOB, new ComponentName(c, Reminder.class)).setPeriodic(12 * 3600000L).setPersisted(true).build());
    }
    /** Pasang alarm jam 20.00 berikutnya, atau lepaskan kalau notifikasi dimatikan. */
    static void alarm(Context c) {
        AlarmManager m = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (m == null) return;
        PendingIntent p = PendingIntent.getBroadcast(c, 1, new Intent(c, Malam.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        if (Store.uid.length() > 0 && !Store.flag("notif")) { m.cancel(p); return; }
        Calendar k = Calendar.getInstance();
        if (k.get(Calendar.HOUR_OF_DAY) >= MALAM) k.add(Calendar.DAY_OF_MONTH, 1);
        k.set(Calendar.HOUR_OF_DAY, MALAM); k.set(Calendar.MINUTE, 0); k.set(Calendar.SECOND, 0);
        m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, k.getTimeInMillis(), p);
    }

    @Override public boolean onStartJob(final JobParameters p) {
        run(this, 25000, () -> jobFinished(p, false));
        return true;
    }
    @Override public boolean onStopJob(JobParameters p) { return false; }

    /** Ambil data terbaru (paling lama selama `wait` milidetik), lalu kirim yang perlu diberitahukan. */
    static void run(final Context c, final int wait, final Runnable done) {
        L.load();
        if (App.open || Store.uid.length() == 0 && !Store.restoreUser() || !on(c)) { done.run(); return; }
        final boolean[] once = {false};
        final Runnable end = () -> {
            if (once[0]) return;
            once[0] = true;
            try { if (Store.loaded) send(c); } finally { done.run(); }
        };
        App.main.postDelayed(end, wait);
        Runnable go = () -> { if (App.online()) Store.sync(true, end); else end.run(); };
        if (Store.loaded) go.run(); else Store.load(go);
    }
    static void send(Context c) {
        if (App.open || !on(c)) return;
        alarm(c);
        for (String[] n : plan(Fmt.today(), Calendar.getInstance().get(Calendar.HOUR_OF_DAY))) show(c, Integer.parseInt(n[0]), n[1], n[2]);
    }

    private static boolean sent(String key, String value) {
        String k = Store.pref("sent_" + key);
        if (value.equals(App.prefs().getString(k, ""))) return true;
        App.prefs().edit().putString(k, value).apply();
        return false;
    }
    /** Yang perlu diberitahukan sekarang: {nomor, judul, isi}. Yang sudah pernah dikirim tidak diulang, dan malam hari tidak mengganggu. */
    static ArrayList<String[]> plan(String t, int hour) {
        ArrayList<String[]> l = new ArrayList<>();
        if (hour < 7 || hour >= 22) return l;
        boolean hide = Store.flag("hide");
        if (!Store.made.isEmpty()) {
            l.add(new String[]{"300", Store.made.size() == 1 ? L.t("Transaksi rutin dicatat") : L.n(Store.made.size(), " transaksi rutin dicatat"), String.join(", ", Store.made)});
            Store.made.clear();
        }

        ArrayList<long[]> low = new ArrayList<>();
        for (long[] b : Hero.thin()) {
            if (b[2] > 20) continue;
            String n = Store.budgets.optJSONObject((int) b[0]).optString("name"), ym = t.substring(0, 7);
            if (b[1] >= 0 && (ym + "lewat").equals(App.prefs().getString(Store.pref("sent_b_" + n), ""))) continue;
            if (!sent("b_" + n, ym + (b[1] < 0 ? "lewat" : "tipis"))) low.add(b);
        }
        if (low.size() == 1) {
            long[] b = low.get(0);
            JSONObject o = Store.budgets.optJSONObject((int) b[0]);
            String n = Cats.brief(o.optString("name")), lim = Fmt.rp(o.optLong("limit"));
            l.add(new String[]{"200", b[1] < 0 ? L.t("Budget ") + n + L.t(" lewat batas") : L.t("Budget ") + n + L.t(" menipis"),
                    hide ? (b[1] < 0 ? L.t("Pengeluaran bulan ini sudah melebihi batas.") : L.t("Tersisa ") + b[2] + L.t("% untuk bulan ini.")) : b[1] < 0 ? L.t("Lewat ") + Fmt.rp(-b[1]) + L.t(" dari batas ") + lim + "." : L.t("Tinggal ") + Fmt.rp(b[1]) + L.c("Reminder", " dari ") + lim + "."});
        } else if (low.size() > 1) {
            StringBuilder s = new StringBuilder();
            for (long[] b : low) s.append(s.length() > 0 ? ", " : "").append(Cats.brief(Store.budgets.optJSONObject((int) b[0]).optString("name"))).append(b[1] < 0 ? L.c("Reminder", " (lewat)") : "");
            l.add(new String[]{"200", L.n(low.size(), " budget menipis"), s.toString()});
        }

        for (int i = 0; i < Store.goals.length(); i++) {
            JSONObject g = Store.goals.optJSONObject(i);
            String d = g.optString("deadlineDate"), name = g.optString("name");
            if (!Fmt.valid(d)) continue;
            long n = Fmt.epoch(d) - Fmt.epoch(t), cur = g.optLong("current"), tar = g.optLong("target");
            if (n != 30 && n != 7 && n != 3 && n != 1 && n != 0 && n != -1 || sent("" + name.hashCode(), t)) continue;
            l.add(new String[]{"" + (100 + i), g.optString("icon") + " " + name + (n > 0 ? ": " + L.n(n, " hari lagi") : n == 0 ? L.t(": tenggat hari ini") : L.t(": tenggat sudah lewat")),
                    cur >= tar ? L.t("Target sudah tercapai.") : L.t("Terkumpul ") + (tar > 0 ? cur * 100 / tar : 0) + "%" + (hide ? "." : L.t(", kurang ") + Fmt.rp(tar - cur) + ".")});
        }

        String[] oli = oli(t);
        if (oli != null) l.add(oli);

        if (hour >= MALAM - 1 && !Store.flag("tanpa_malam")) {
            boolean any = false;
            for (Tx x : Store.txs) if (x.date.equals(t)) { any = true; break; }
            if (!any && !sent("malam", t)) l.add(new String[]{"400", L.t("Belum ada catatan hari ini"), L.t("Catat uang masuk dan keluar hari ini sebelum lupa.")});
        }
        return l;
    }

    // ── ganti oli ──
    /** Jarak pengingat dalam bulan, 0 = mati. */
    static int bulanOli() { return App.prefs().getInt(Store.pref("oli"), 2); }
    static void bulanOli(int n) { App.prefs().edit().putInt(Store.pref("oli"), n).apply(); }
    /** Catatan ganti oli yang terakhir, null kalau belum pernah dicatat. */
    static Tx oliAkhir() {
        Tx last = null;
        for (Tx x : Dompet.txs()) {
            if (x.income || !Cats.isVehicle(x.cat)) continue;
            String d = x.desc.toLowerCase();
            if ((x.svc.equals("Ganti Oli") || d.contains("ganti oli") || d.contains("oil change")) && (last == null || x.date.compareTo(last.date) > 0)) last = x;
        }
        return last;
    }
    static String jatuhOli(String d, int n) { String m = Fmt.ymPlus(d.substring(0, 7), n); return m + "-" + Fmt.two(Math.min(Fmt.day(d), Fmt.day(Fmt.ymLast(m)))); }
    /** Diingatkan pada harinya, lalu seminggu sekali (paling lama tiga bulan) sampai ganti oli berikutnya dicatat. */
    private static String[] oli(String t) {
        int n = bulanOli();
        Tx x = n > 0 ? oliAkhir() : null;
        if (x == null) return null;
        long late = Fmt.epoch(t) - Fmt.epoch(jatuhOli(x.date, n)), ago = Fmt.epoch(t) - Fmt.epoch(x.date);
        if (late < 0 || late > 90 || sent("oli", x.date + "/" + n + "/" + late / 7)) return null;
        String km = x.km > 0 ? Fmt.num(x.km) + " km" : "";
        return new String[]{"410", L.t("Waktunya ganti oli"), L.en ? "Last oil change: " + Fmt.tgl(x.date) + (km.length() > 0 ? " at " + km : "") + ", " + ago + " days ago."
                : "Terakhir ganti oli " + Fmt.tgl(x.date) + (km.length() > 0 ? " di " + km : "") + ", sudah " + ago + " hari."};
    }

    // ── login dan logout: langsung dikirim, juga saat aplikasi terbuka ──
    private static String login = "";                 // menunggu izin notifikasi pada login pertama
    static String kapan() { return Fmt.lengkap(Fmt.today()) + (L.en ? " at " + Fmt.nowTime() : " " + L.jam(Fmt.nowTime())); }
    static void login() { login = Store.user + L.t(" masuk pada ") + kapan() + "."; }
    /** Kirim kabar login yang tertunda. false = tidak ada. */
    static boolean masuk(Context c) {
        if (login.length() == 0 || !on(c)) return false;
        show(c, 500, L.t("Login berhasil"), login);
        login = "";
        return true;
    }
    /** Dipanggil sebelum akun dilepas dari HP ini. Pengingat lama ikut dibersihkan supaya tidak terbaca setelah logout. */
    static void logout(Context c, String why) {
        login = "";
        NotificationManager nm = (NotificationManager) c.getSystemService(NOTIFICATION_SERVICE);
        if (nm != null) nm.cancelAll();
        if (on(c)) show(c, 501, why == null ? L.t("Logout berhasil") : L.t("Anda dikeluarkan otomatis"), Store.user + L.t(" keluar pada ") + kapan() + "." + (why == null ? "" : " " + why + (why.endsWith(".") ? "" : ".")));
    }

    private static int nomor;
    /** Uang atau transaksi berpindah dompet. Tiap pemindahan punya notifikasinya sendiri. */
    static void pindah(Context c, String what, String from, String to) {
        if (on(c)) show(c, 600 + nomor++ % 20, L.t("Pindah dompet berhasil"), what + L.t(L.en ? " from " : " dari ") + from + L.t(" ke ") + to + L.t(" pada ") + kapan() + ".");
    }
    /** Transaksi baru dicatat. Hanya yang terakhir yang tampil, supaya mencatat banyak sekaligus tidak memenuhi layar. */
    static void catat(Context c, Tx t) {
        if (on(c)) show(c, 900, t.income ? L.t("Pemasukan berhasil dicatat") : L.t("Pengeluaran berhasil dicatat"), L.title(t.title()) + (t.svc.length() == 0 || t.svc.equalsIgnoreCase(t.title()) ? "" : ", " + L.t(t.svc)) + (t.km > 0 ? ", " + Fmt.num(t.km) + " km" : "") + (Store.flag("hide") ? "" : ", " + Fmt.rp(t.amount)) + L.t(", dicatat pada ") + kapan() + ".");
    }
    /** Nota selesai dibaca; berguna juga kalau aplikasi ditinggal selama menunggu. */
    static void scan(Context c, Tx t) {
        String n = t.title().length() > 0 ? t.title() : L.t("Nota");
        if (on(c)) show(c, 700, L.t("Scan nota berhasil"), n + (Store.flag("hide") ? "" : ", " + Fmt.rp(t.amount) + ",") + L.t(" terbaca pada ") + kapan() + L.t(". Periksa isinya, lalu tekan Simpan."));
    }
    /** Laporan PDF atau Excel selesai dibuat. Diketuk = membuka berkasnya. */
    static void laporan(Context c, String name, String label, int count, boolean saved) {
        if (!on(c)) return;
        int id = 800 + nomor++ % 20;
        Intent v = new Intent(Intent.ACTION_VIEW).setDataAndType(FileProv.uri(name), FileProv.mime(name));
        v.setClipData(ClipData.newRawUri("", FileProv.uri(name)));
        v.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        Intent i = Intent.createChooser(v, L.t("Buka laporan")).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        show(c, id, L.t("Laporan ") + (name.endsWith(".pdf") ? "PDF" : "Excel") + L.t(" berhasil dibuat"),
                label + ", " + L.n(count, " transaksi, dibuat pada ") + kapan() + "." + (saved ? L.t(" Tersimpan di folder Download.") : "") + L.t(" Ketuk untuk membuka."),
                PendingIntent.getActivity(c, id, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
    }
    static String uang(long n) { return Store.flag("hide") ? L.t("Uang") : Fmt.rp(n); }

    static void hello(Context c) { show(c, 1, L.t("Notifikasi x-dape sudah hidup"), L.t("Anda diberi tahu soal budget, tabungan, dan catatan harian walau aplikasi tidak dibuka.")); }

    static String last = "";                            // yang terakhir dikirim
    private static void show(Context c, int id, String title, String text) {
        show(c, id, title, text, PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE));
    }
    private static void show(Context c, int id, String title, String text, PendingIntent tap) {
        last = title + "|" + text;
        NotificationManager nm = (NotificationManager) c.getSystemService(NOTIFICATION_SERVICE);
        if (nm == null) return;
        nm.createNotificationChannel(new NotificationChannel("tabungan", L.t("Pengingat x-dape"), NotificationManager.IMPORTANCE_DEFAULT));
        Tema.load();
        Notification.Builder b = new Notification.Builder(c, "tabungan").setSmallIcon(R.drawable.ic_note).setLargeIcon(Icon.createWithResource(c, R.drawable.ic_uang)).setContentTitle(title).setContentText(text).setAutoCancel(true)
                .setStyle(new Notification.BigTextStyle().bigText(text)).setColor(Tema.WARNA[Tema.warna][0])
                .setContentIntent(tap);
        nm.notify(id, b.build());
    }
}
