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
            l.add(new String[]{"300", Store.made.size() == 1 ? "Transaksi rutin dicatat" : Store.made.size() + " transaksi rutin dicatat", String.join(", ", Store.made)});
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
            l.add(new String[]{"200", b[1] < 0 ? "Budget " + n + " lewat batas" : "Budget " + n + " menipis",
                    hide ? (b[1] < 0 ? "Pengeluaran bulan ini sudah melebihi batas." : "Tersisa " + b[2] + "% untuk bulan ini.") : b[1] < 0 ? "Lewat " + Fmt.rp(-b[1]) + " dari batas " + lim + "." : "Tinggal " + Fmt.rp(b[1]) + " dari " + lim + "."});
        } else if (low.size() > 1) {
            StringBuilder s = new StringBuilder();
            for (long[] b : low) s.append(s.length() > 0 ? ", " : "").append(Cats.brief(Store.budgets.optJSONObject((int) b[0]).optString("name"))).append(b[1] < 0 ? " (lewat)" : "");
            l.add(new String[]{"200", low.size() + " budget menipis", s.toString()});
        }

        for (int i = 0; i < Store.goals.length(); i++) {
            JSONObject g = Store.goals.optJSONObject(i);
            String d = g.optString("deadlineDate"), name = g.optString("name");
            if (!Fmt.valid(d)) continue;
            long n = Fmt.epoch(d) - Fmt.epoch(t), cur = g.optLong("current"), tar = g.optLong("target");
            if (n != 30 && n != 7 && n != 3 && n != 1 && n != 0 && n != -1 || sent("" + name.hashCode(), t)) continue;
            l.add(new String[]{"" + (100 + i), g.optString("icon") + " " + name + (n > 0 ? ": " + n + " hari lagi" : n == 0 ? ": tenggat hari ini" : ": tenggat sudah lewat"),
                    cur >= tar ? "Target sudah tercapai." : "Terkumpul " + (tar > 0 ? cur * 100 / tar : 0) + "%" + (hide ? "." : ", kurang " + Fmt.rp(tar - cur) + ".")});
        }

        if (hour >= MALAM - 1 && !Store.flag("tanpa_malam")) {
            boolean any = false;
            for (Tx x : Store.txs) if (x.date.equals(t)) { any = true; break; }
            if (!any && !sent("malam", t)) l.add(new String[]{"400", "Belum ada catatan hari ini", "Catat uang masuk dan keluar hari ini sebelum lupa."});
        }
        return l;
    }

    // ── login dan logout: langsung dikirim, juga saat aplikasi terbuka ──
    private static String login = "";                 // menunggu izin notifikasi pada login pertama
    static String kapan() { return Fmt.lengkap(Fmt.today()) + " jam " + Fmt.nowTime().replace(':', '.'); }
    static void login() { login = Store.user + " masuk pada " + kapan() + "."; }
    /** Kirim kabar login yang tertunda. false = tidak ada. */
    static boolean masuk(Context c) {
        if (login.length() == 0 || !on(c)) return false;
        show(c, 500, "Login berhasil", login);
        login = "";
        return true;
    }
    /** Dipanggil sebelum akun dilepas dari HP ini. Pengingat lama ikut dibersihkan supaya tidak terbaca setelah logout. */
    static void logout(Context c, String why) {
        login = "";
        NotificationManager nm = (NotificationManager) c.getSystemService(NOTIFICATION_SERVICE);
        if (nm != null) nm.cancelAll();
        if (on(c)) show(c, 501, why == null ? "Logout berhasil" : "Anda dikeluarkan otomatis", Store.user + " keluar pada " + kapan() + "." + (why == null ? "" : " " + why + (why.endsWith(".") ? "" : ".")));
    }

    private static int nomor;
    /** Uang atau transaksi berpindah dompet. Tiap pemindahan punya notifikasinya sendiri. */
    static void pindah(Context c, String what, String from, String to) {
        if (on(c)) show(c, 600 + nomor++ % 20, "Pindah dompet berhasil", what + " dari " + from + " ke " + to + " pada " + kapan() + ".");
    }
    /** Transaksi baru dicatat. Hanya yang terakhir yang tampil, supaya mencatat banyak sekaligus tidak memenuhi layar. */
    static void catat(Context c, Tx t) {
        if (on(c)) show(c, 900, t.income ? "Pemasukan berhasil dicatat" : "Pengeluaran berhasil dicatat", t.title() + (Store.flag("hide") ? "" : ", " + Fmt.rp(t.amount)) + ", dicatat pada " + kapan() + ".");
    }
    /** Nota selesai dibaca; berguna juga kalau aplikasi ditinggal selama menunggu. */
    static void scan(Context c, Tx t) {
        String n = t.title().length() > 0 ? t.title() : "Nota";
        if (on(c)) show(c, 700, "Scan nota berhasil", n + (Store.flag("hide") ? "" : ", " + Fmt.rp(t.amount) + ",") + " terbaca pada " + kapan() + ". Periksa isinya, lalu tekan Simpan.");
    }
    /** Laporan PDF atau Excel selesai dibuat. Diketuk = membuka berkasnya. */
    static void laporan(Context c, String name, String label, int count, boolean saved) {
        if (!on(c)) return;
        int id = 800 + nomor++ % 20;
        Intent v = new Intent(Intent.ACTION_VIEW).setDataAndType(FileProv.uri(name), FileProv.mime(name));
        v.setClipData(ClipData.newRawUri("", FileProv.uri(name)));
        v.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        Intent i = Intent.createChooser(v, "Buka laporan").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        show(c, id, "Laporan " + (name.endsWith(".pdf") ? "PDF" : "Excel") + " berhasil dibuat",
                label + ", " + Fmt.num(count) + " transaksi, dibuat pada " + kapan() + "." + (saved ? " Tersimpan di folder Download." : "") + " Ketuk untuk membuka.",
                PendingIntent.getActivity(c, id, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
    }
    static String uang(long n) { return Store.flag("hide") ? "Uang" : Fmt.rp(n); }

    static void hello(Context c) { show(c, 1, "Notifikasi x-dape sudah hidup", "Anda diberi tahu soal budget, tabungan, dan catatan harian walau aplikasi tidak dibuka."); }

    static String last = "";                            // yang terakhir dikirim
    private static void show(Context c, int id, String title, String text) {
        show(c, id, title, text, PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE));
    }
    private static void show(Context c, int id, String title, String text, PendingIntent tap) {
        last = title + "|" + text;
        NotificationManager nm = (NotificationManager) c.getSystemService(NOTIFICATION_SERVICE);
        if (nm == null) return;
        nm.createNotificationChannel(new NotificationChannel("tabungan", "Pengingat x-dape", NotificationManager.IMPORTANCE_DEFAULT));
        Tema.load();
        Notification.Builder b = new Notification.Builder(c, "tabungan").setSmallIcon(R.drawable.ic_note).setLargeIcon(Icon.createWithResource(c, R.drawable.ic_uang)).setContentTitle(title).setContentText(text).setAutoCancel(true)
                .setStyle(new Notification.BigTextStyle().bigText(text)).setColor(Tema.WARNA[Tema.warna][0])
                .setContentIntent(tap);
        nm.notify(id, b.build());
    }
}
