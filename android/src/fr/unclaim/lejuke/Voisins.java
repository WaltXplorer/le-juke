package fr.unclaim.lejuke;

import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.Socket;
import java.net.URL;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

/** Trouve et contacte une autre tablette Le Juke sur le même Wi-Fi. */
final class Voisins {
    static final Pattern LOCALE = Pattern.compile("(?:10\\.\\d{1,3}|192\\.168|172\\.(?:1[6-9]|2\\d|3[01]))\\.\\d{1,3}\\.\\d{1,3}(?::\\d{2,5})?");

    /** Adresse de cet appareil sur le Wi-Fi, ou null. */
    static String moi() {
        String repli = null;
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!n.isUp() || n.isLoopback()) continue;
                for (InetAddress a : Collections.list(n.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || !a.isSiteLocalAddress()) continue;
                    String nom = n.getName();
                    if (nom.startsWith("wlan") || nom.startsWith("swlan") || nom.startsWith("ap") || nom.startsWith("eth")) return a.getHostAddress();
                    if (!nom.startsWith("rmnet") && !nom.startsWith("tun") && !nom.startsWith("ccmni")) repli = a.getHostAddress();
                }
            }
        } catch (Exception e) { /* pas de réseau */ }
        return repli;
    }

    /** Interroge les 254 adresses voisines, et renvoie celles où un Juke répond. */
    static List<String> cherche() {
        final List<String> trouves = Collections.synchronizedList(new ArrayList<String>());
        final String ici = moi();
        if (ici == null) return trouves;
        final String debut = ici.substring(0, ici.lastIndexOf('.') + 1);
        ExecutorService bras = Executors.newFixedThreadPool(48);
        for (int i = 1; i < 255; i++) {
            final String a = debut + i;
            if (a.equals(ici)) continue;
            bras.execute(new Runnable() { @Override public void run() {
                try {
                    Socket s = new Socket();
                    try { s.connect(new InetSocketAddress(a, Serveur.PORT), 700); } finally { s.close(); }
                    String r = appel(a + ":" + Serveur.PORT, "/juke", null, 2000);
                    if (r != null && r.contains("\"juke\"")) trouves.add(a + ":" + Serveur.PORT);
                } catch (IOException e) { /* personne à cette adresse */ }
            } });
        }
        bras.shutdown();
        try { bras.awaitTermination(9, TimeUnit.SECONDS); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        return new ArrayList<String>(trouves);
    }

    /** Requête vers une adresse du réseau local, jamais ailleurs. Renvoie null en cas d'échec. */
    static String appel(String hote, String chemin, String corps, int delai) {
        if (!LOCALE.matcher(hote).matches()) return null;
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL("http://" + hote + chemin).openConnection();
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(4000);
            c.setReadTimeout(delai);
            if (corps != null) {
                byte[] b = corps.getBytes("UTF-8");
                c.setRequestMethod("POST");
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json");
                c.setFixedLengthStreamingMode(b.length);
                c.getOutputStream().write(b);
            }
            return c.getResponseCode() == 200 ? new String(Serveur.lis(c.getInputStream()), "UTF-8") : null;
        } catch (IOException e) { return null; }
        finally { if (c != null) c.disconnect(); }
    }
}
