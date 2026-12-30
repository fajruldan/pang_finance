package id.xdape.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Alarm jam 20.00: mengingatkan kalau hari itu belum ada catatan. */
public class Malam extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        final PendingResult r = goAsync();
        Reminder.alarm(c);                              // untuk besok
        Reminder.run(c, 7500, r::finish);
    }
}
