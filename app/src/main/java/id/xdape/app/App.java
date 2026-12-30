package id.xdape.app;

import android.app.Application;
import android.content.Context;
import android.content.SharedPreferences;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.os.Handler;
import android.os.Looper;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class App extends Application {
    private static App me;
    private static SharedPreferences prefs;
    static final Handler main = new Handler(Looper.getMainLooper());
    /** io = file & hal ringan, net = jaringan (berurutan, tidak pernah dua sinkron bersamaan), pic = foto profil, tidak ikut antre di net. */
    static final ExecutorService io = Executors.newSingleThreadExecutor(), net = Executors.newSingleThreadExecutor(), pic = Executors.newSingleThreadExecutor(), web = Executors.newFixedThreadPool(2);

    @Override public void onCreate() {
        super.onCreate();
        me = this;
        L.load();
    }
    /** true selama aplikasi ada di layar; saat itu notifikasi tidak dikirim. */
    static boolean open;
    static Context ctx() { return me; }
    static synchronized SharedPreferences prefs() {
        if (prefs == null) prefs = me.getSharedPreferences("xdape", MODE_PRIVATE);
        return prefs;
    }
    static boolean online() {
        ConnectivityManager cm = (ConnectivityManager) me.getSystemService(CONNECTIVITY_SERVICE);
        NetworkInfo n = cm == null ? null : cm.getActiveNetworkInfo();
        return n != null && n.isConnected();
    }
}
