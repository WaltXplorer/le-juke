package fr.unclaim.lejuke;

import java.io.IOException;
import java.net.DatagramSocket;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.Socket;
import java.net.SocketTimeoutException;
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

    /** Chemin vers le Wi-Fi. Sans lui, un téléphone qui juge le Wi-Fi mauvais envoie tout par la 4G, et la tablette reste introuvable. */
    interface Porte {
        Socket prise() throws IOException;
        HttpURLConnection ouvre(URL u) throws IOException;
        /** Adresse donnée par le Wi-Fi, ou null si on ne la connaît pas. */
        String adresse();
    }
    static final Porte DIRECTE = new Porte() {
        @Override public Socket prise() { return new Socket(); }
        @Override public HttpURLConnection ouvre(URL u) throws IOException { return (HttpURLConnection) u.openConnection(); }
        @Override public String adresse() { return null; }
    };
    static volatile Porte wifi = DIRECTE;

    /** Adresse de cet appareil sur le Wi-Fi, ou null. */
    static String moi() {
        List<String> l = miennes();
        return l.isEmpty() ? null : l.get(0);
    }

    /** Toutes les adresses locales de cet appareil, le Wi-Fi d'abord. */
    static List<String> miennes() {
        List<String> bonnes = new ArrayList<String>(), autres = new ArrayList<String>();
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (n.isLoopback()) continue; // pas de test isUp() : il se trompe sur certains appareils
                String nom = n.getName();
                for (InetAddress a : Collections.list(n.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || !a.isSiteLocalAddress()) continue;
                    if (nom.startsWith("wlan")) bonnes.add(0, a.getHostAddress());
                    else if (nom.startsWith("swlan") || nom.startsWith("ap") || nom.startsWith("softap") || nom.startsWith("eth")) bonnes.add(a.getHostAddress());
                    else if (!nom.contains("rmnet") && !nom.startsWith("tun") && !nom.startsWith("ccmni") && !nom.startsWith("ppp") && !nom.startsWith("wg")) autres.add(a.getHostAddress());
                }
            }
        } catch (Exception e) { /* pas de réseau */ }
        bonnes.addAll(autres);
        String w = wifi.adresse();
        if (w != null) { bonnes.remove(w); bonnes.add(0, w); }
        if (bonnes.isEmpty()) {
            // Dernier recours : demander au système par où il passerait. Aucun paquet ne part.
            for (String vers : new String[]{"192.168.1.1", "192.168.0.1", "10.0.0.1"}) {
                try {
                    DatagramSocket d = new DatagramSocket();
                    try { d.connect(InetAddress.getByName(vers), 9); InetAddress a = d.getLocalAddress(); if (a instanceof Inet4Address && a.isSiteLocalAddress()) { bonnes.add(a.getHostAddress()); break; } }
                    finally { d.close(); }
                } catch (Exception e) { /* on essaie la suivante */ }
            }
        }
        return bonnes;
    }

    /** Interroge les adresses voisines. Chaque résultat : l'adresse, un retour à la ligne, puis la carte de la tablette. */
    static List<String> cherche() {
        List<String> l = balaie(900, wifi);
        // Une tablette au Wi-Fi endormi répond parfois tard : second passage plus patient, par l'autre chemin.
        return l.isEmpty() ? balaie(2500, DIRECTE) : l;
    }

    private static List<String> balaie(final int delai, final Porte porte) {
        final List<String> trouves = Collections.synchronizedList(new ArrayList<String>());
        List<String> ici = miennes();
        ExecutorService bras = Executors.newFixedThreadPool(64);
        List<String> vus = new ArrayList<String>();
        for (String moi : ici) {
            String debut = moi.substring(0, moi.lastIndexOf('.') + 1);
            if (vus.contains(debut) || vus.size() > 2) continue;
            vus.add(debut);
            for (int i = 1; i < 255; i++) {
                final String a = debut + i;
                if (ici.contains(a)) continue;
                bras.execute(new Runnable() { @Override public void run() {
                    try {
                        Socket s = porte.prise();
                        try { s.connect(new InetSocketAddress(a, Serveur.PORT), delai); } finally { s.close(); }
                        String r = appel(a + ":" + Serveur.PORT, "/juke", null, 3000);
                        if (r.contains("\"juke\"")) trouves.add(a + ":" + Serveur.PORT + "\n" + r);
                    } catch (IOException e) { /* personne à cette adresse */ }
                } });
            }
        }
        bras.shutdown();
        try { bras.awaitTermination(14, TimeUnit.SECONDS); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        bras.shutdownNow();
        return new ArrayList<String>(trouves);
    }

    /** Requête vers une adresse du réseau local, jamais ailleurs. En cas d'échec, renvoie « ! » suivi de la raison. */
    static String appel(String hote, String chemin, String corps, int delai) {
        if (!LOCALE.matcher(hote).matches()) return "!adresse";
        String raison = "!route";
        Porte[] portes = wifi == DIRECTE ? new Porte[]{DIRECTE} : new Porte[]{wifi, DIRECTE};
        for (Porte p : portes) {
            HttpURLConnection c = null;
            boolean relie = false;
            try {
                c = p.ouvre(new URL("http://" + hote + chemin));
                c.setInstanceFollowRedirects(false);
                c.setUseCaches(false);
                c.setConnectTimeout(5000);
                c.setReadTimeout(delai);
                byte[] b = corps == null ? null : corps.getBytes("UTF-8");
                if (b != null) {
                    c.setRequestMethod("POST");
                    c.setDoOutput(true);
                    c.setRequestProperty("Content-Type", "application/json");
                    c.setFixedLengthStreamingMode(b.length);
                }
                c.connect();
                relie = true; // au-delà, on ne réessaie plus : la demande a pu être exécutée
                if (b != null) c.getOutputStream().write(b);
                int code = c.getResponseCode();
                return code == 200 ? new String(Serveur.lis(c.getInputStream()), "UTF-8") : "!" + code;
            } catch (IOException e) {
                if (relie) return "!lent";
                String m = String.valueOf(e.getMessage());
                if (m.contains("refused")) raison = "!refus";
                else if (e instanceof SocketTimeoutException && !raison.equals("!refus")) raison = "!delai";
            } finally { if (c != null) c.disconnect(); }
        }
        return raison;
    }
}
