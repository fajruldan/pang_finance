package id.xdape.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;

import org.json.JSONObject;

/** Sekali sehari memeriksa tenggat tabungan (30, 7, 3, 1 hari lagi, hari ini, dan lewat 1 hari). */
public class Reminder extends JobService {
    static void schedule(Context c) {
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        if (!Store.flag("notif")) { js.cancel(1); return; }
        check(c);
        for (JobInfo i : js.getAllPendingJobs()) if (i.getId() == 1) return;
        js.schedule(new JobInfo.Builder(1, new ComponentName(c, Reminder.class)).setPeriodic(12 * 3600000L).setPersisted(true).build());
    }
    @Override public boolean onStartJob(final JobParameters p) {
        if (Store.uid.length() == 0 && !Store.restoreUser()) return false;
        if (Store.loaded) { check(this); return false; }
        Store.load(() -> { check(this); jobFinished(p, false); });
        return true;
    }
    @Override public boolean onStopJob(JobParameters p) { return false; }

    static void check(Context c) {
        if (!Store.flag("notif")) return;
        String t = Fmt.today();
        for (int i = 0; i < Store.goals.length(); i++) {
            JSONObject g = Store.goals.optJSONObject(i);
            String d = g.optString("deadlineDate"), name = g.optString("name");
            if (!Fmt.valid(d)) continue;
            long n = Fmt.epoch(d) - Fmt.epoch(t), cur = g.optLong("current"), tar = g.optLong("target");
            if (n != 30 && n != 7 && n != 3 && n != 1 && n != 0 && n != -1) continue;
            String k = Store.pref("sent_" + name.hashCode());
            if (t.equals(App.prefs().getString(k, ""))) continue;
            App.prefs().edit().putString(k, t).apply();
            long pct = tar > 0 ? cur * 100 / tar : 0;
            show(c, 100 + i, g.optString("icon") + " " + name + (n > 0 ? ": " + n + " hari lagi" : n == 0 ? ": tenggat hari ini" : ": tenggat sudah lewat"),
                    cur >= tar ? "Target " + Fmt.rp(tar) + " sudah tercapai." : "Terkumpul " + pct + "%, kurang " + Fmt.rp(tar - cur) + ".");
        }
    }
    private static void show(Context c, int id, String title, String text) {
        NotificationManager nm = (NotificationManager) c.getSystemService(NOTIFICATION_SERVICE);
        nm.createNotificationChannel(new NotificationChannel("tabungan", "Tenggat tabungan", NotificationManager.IMPORTANCE_DEFAULT));
        Notification.Builder b = new Notification.Builder(c, "tabungan").setSmallIcon(R.drawable.ic_note).setContentTitle(title).setContentText(text).setAutoCancel(true)
                .setColor(0xff1d7a26).setContentIntent(PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE));
        nm.notify(id, b.build());
    }
}
