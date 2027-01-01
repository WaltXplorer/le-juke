package fr.unclaim.lejuke;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.net.wifi.WifiManager;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

/** Garde Le Juke en marche quand on quitte l'écran : notification permanente avec les commandes, et battement régulier pour la file. */
public class Veille extends Service {
    static final String CANAL = "lecture", FIN = "fin";
    static volatile String titre = "Le Juke", artiste = "";
    static volatile boolean joue, debout;
    private final Handler h = new Handler(Looper.getMainLooper());
    private PowerManager.WakeLock eveil;
    private WifiManager.WifiLock wifi;
    private final Runnable battement = new Runnable() {
        @Override public void run() {
            MainActivity a = MainActivity.ici;
            if (a == null) { stopSelf(); return; }
            // Les minuteries d'une page cachée sont ralenties par Android : ce battement les remplace.
            a.js("window.battement&&battement()");
            h.postDelayed(this, 1000);
        }
    };

    @Override public void onCreate() {
        super.onCreate();
        debout = true;
        NotificationChannel c = new NotificationChannel(CANAL, "Lecture en cours", 2);
        c.setShowBadge(false);
        ((NotificationManager) getSystemService("notification")).createNotificationChannel(c);
        try {
            eveil = ((PowerManager) getSystemService("power")).newWakeLock(1, "lejuke:lecture");
            eveil.acquire();
            wifi = ((WifiManager) getApplicationContext().getSystemService("wifi")).createWifiLock(3, "lejuke:wifi");
            wifi.acquire();
        } catch (RuntimeException e) { /* la musique continue, au risque d'une mise en sommeil */ }
        h.postDelayed(battement, 1000);
    }

    @Override public int onStartCommand(Intent i, int drapeaux, int id) {
        String ordre = i == null ? null : i.getAction();
        startForeground(1, notification());
        if (FIN.equals(ordre)) { stopSelf(); return 2; }
        MainActivity a = MainActivity.ici;
        if (ordre != null && a != null && ordre.matches("prec|pause|suiv")) a.js("window.ordreNotif&&ordreNotif('" + ordre + "')");
        return 2; // inutile de relancer le service sans l'écran
    }

    private PendingIntent vers(String ordre, int n) {
        return PendingIntent.getService(this, n, new Intent(this, Veille.class).setAction(ordre), 0x0C000000);
    }

    private Notification notification() {
        Intent ouvrir = new Intent(this, MainActivity.class).addFlags(0x10020000);
        return new Notification.Builder(this, CANAL)
            .setSmallIcon(17301540)
            .setContentTitle(titre)
            .setContentText(artiste)
            .setContentIntent(PendingIntent.getActivity(this, 9, ouvrir, 0x0C000000))
            .setOngoing(true)
            .setShowWhen(false)
            .setVisibility(1)
            .addAction(new Notification.Action.Builder(17301541, "Précédent", vers("prec", 1)).build())
            .addAction(new Notification.Action.Builder(joue ? 17301539 : 17301540, joue ? "Pause" : "Lecture", vers("pause", 2)).build())
            .addAction(new Notification.Action.Builder(17301538, "Suivant", vers("suiv", 3)).build())
            .setStyle(new Notification.MediaStyle().setShowActionsInCompactView(0, 1, 2))
            .build();
    }

    /** L'appli a été balayée de la liste : on s'arrête vraiment. */
    @Override public void onTaskRemoved(Intent i) { stopSelf(); }

    @Override public void onDestroy() {
        debout = false;
        h.removeCallbacksAndMessages(null);
        try { if (eveil != null) eveil.release(); if (wifi != null) wifi.release(); } catch (RuntimeException e) { /* déjà rendus */ }
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent i) { return null; }
}
