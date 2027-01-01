package fr.unclaim.lejuke;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

/** Petit serveur web pour le Wi-Fi de la maison : il sert l'interface, et transmet les demandes à la tablette. */
final class Serveur {
    interface Source {
        InputStream fichier(String chemin) throws IOException;
        /** Réponse JSON de l'interface, ou null si elle ne répond pas à temps. */
        String demande(String corps, String ip);
        /** Carte de visite de la tablette, en JSON : de quoi la reconnaître dans une recherche. */
        String carte();
    }

    static final int PORT = 8765, MAX = 900000;
    /** On ne répond qu'à une adresse IP : un site web extérieur ne peut pas se faire passer pour la tablette. */
    static final Pattern HOTE = Pattern.compile("(?:\\d{1,3}\\.){3}\\d{1,3}(?::\\d+)?");

    private final Source source;
    private final ServerSocket ecoute;
    private final ThreadPoolExecutor bras = new ThreadPoolExecutor(8, 32, 30, TimeUnit.SECONDS, new ArrayBlockingQueue<Runnable>(16));
    final int port;

    Serveur(Source s) throws IOException {
        source = s;
        ServerSocket e = null;
        IOException raison = null;
        for (int p = PORT; p < PORT + 5 && e == null; p++) {
            ServerSocket x = new ServerSocket();
            try { x.setReuseAddress(true); x.bind(new InetSocketAddress(p), 50); e = x; }
            catch (IOException ex) { x.close(); raison = ex; }
        }
        if (e == null) throw raison;
        ecoute = e;
        port = e.getLocalPort();
        Thread t = new Thread(new Runnable() { @Override public void run() { boucle(); } }, "serveur");
        t.setDaemon(true);
        t.start();
    }

    void ferme() {
        try { ecoute.close(); } catch (IOException e) { /* déjà fermé */ }
        bras.shutdownNow();
    }

    private void boucle() {
        while (!ecoute.isClosed()) {
            final Socket c;
            try { c = ecoute.accept(); } catch (IOException e) { continue; }
            try { bras.execute(new Runnable() { @Override public void run() { traite(c); } }); }
            catch (RejectedExecutionException e) { ferme(c); }
        }
    }

    private static void ferme(Socket c) { try { c.close(); } catch (IOException e) { /* rien */ } }

    private void traite(Socket c) {
        try {
            c.setSoTimeout(8000);
            c.setTcpNoDelay(true);
            InputStream in = new BufferedInputStream(c.getInputStream());
            String[] premiere = ligne(in).split(" ");
            if (premiere.length < 3) return;
            int taille = 0;
            boolean json = false, hote = false;
            for (int n = 0; n < 100; n++) {
                String l = ligne(in);
                if (l.isEmpty()) break;
                int d = l.indexOf(':');
                if (d < 0) continue;
                String k = l.substring(0, d).trim().toLowerCase(java.util.Locale.ROOT), v = l.substring(d + 1).trim();
                if (k.equals("content-length")) taille = v.matches("\\d{1,7}") ? Integer.parseInt(v) : MAX + 1;
                else if (k.equals("content-type")) json = v.toLowerCase(java.util.Locale.ROOT).startsWith("application/json");
                else if (k.equals("host")) hote = HOTE.matcher(v).matches();
            }
            OutputStream out = c.getOutputStream();
            String chemin = premiere[1].split("[?#]")[0];
            if (!hote) { repond(out, 403, "text/plain", "Adresse refusée".getBytes("UTF-8"), false); return; }
            if (premiere[0].equals("POST") && chemin.equals("/api")) {
                if (!json || taille < 2 || taille > MAX) { repond(out, 400, "text/plain", new byte[0], false); return; }
                byte[] b = new byte[taille];
                for (int lu = 0, n; lu < taille; lu += n) if ((n = in.read(b, lu, taille - lu)) < 0) return;
                String r = source.demande(new String(b, "UTF-8"), c.getInetAddress().getHostAddress());
                repond(out, r == null ? 503 : 200, "application/json", (r == null ? "null" : r).getBytes("UTF-8"), false);
            } else if (premiere[0].equals("GET")) {
                if (chemin.equals("/")) {
                    String page = new String(lis(source.fichier("/index.html")), "UTF-8");
                    repond(out, 200, "text/html", page.replaceFirst("<html ", "<html data-tele ").getBytes("UTF-8"), false);
                } else if (chemin.matches("/f/[a-z-]+\\.woff2")) repond(out, 200, "font/woff2", lis(source.fichier(chemin)), true);
                else if (chemin.equals("/juke")) repond(out, 200, "application/json", source.carte().getBytes("UTF-8"), false);
                else repond(out, 404, "text/plain", new byte[0], false);
            } else repond(out, 405, "text/plain", new byte[0], false);
        } catch (IOException e) { /* l'appareil a coupé */ }
        finally { ferme(c); }
    }

    private static String ligne(InputStream in) throws IOException {
        StringBuilder s = new StringBuilder();
        for (int n; (n = in.read()) >= 0 && n != '\n'; ) {
            if (s.length() > 8000) throw new IOException("ligne trop longue");
            if (n != '\r') s.append((char) n);
        }
        return s.toString();
    }

    static byte[] lis(InputStream in) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[16384];
        try { for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n); } finally { in.close(); }
        return o.toByteArray();
    }

    private static void repond(OutputStream out, int code, String type, byte[] corps, boolean garde) throws IOException {
        String t = "HTTP/1.1 " + code + " .\r\nContent-Type: " + type + "; charset=utf-8\r\nContent-Length: " + corps.length
            + "\r\nCache-Control: " + (garde ? "max-age=86400" : "no-store") + "\r\nX-Content-Type-Options: nosniff\r\nX-Frame-Options: DENY\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\n\r\n";
        out.write(t.getBytes("US-ASCII"));
        out.write(corps);
        out.flush();
    }
}
