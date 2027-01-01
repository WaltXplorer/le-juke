package fr.unclaim.lejuke;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.*;
import java.net.InetSocketAddress;
import java.nio.file.*;
import java.util.concurrent.*;

/** Banc d'essai sur ordinateur : le vrai serveur, relié à une page « tablette » ouverte dans un navigateur de test. */
public class Banc {
    static final BlockingQueue<String[]> file = new LinkedBlockingQueue<>();
    static final ConcurrentHashMap<String, CompletableFuture<String>> attentes = new ConcurrentHashMap<>();
    static int n;

    static synchronized String id() { return "r" + ++n; }

    static String demande(String corps, String ip) {
        String id = id();
        CompletableFuture<String> f = new CompletableFuture<>();
        attentes.put(id, f);
        file.add(new String[]{id, corps, ip});
        try { return f.get(20, TimeUnit.SECONDS); } catch (Exception e) { return null; } finally { attentes.remove(id); }
    }

    static void rend(HttpExchange x, String s) throws IOException {
        byte[] b = s.getBytes("UTF-8");
        x.getResponseHeaders().add("Access-Control-Allow-Origin", "*");
        x.sendResponseHeaders(200, b.length);
        x.getResponseBody().write(b);
        x.close();
    }

    public static void main(String[] a) throws Exception {
        final Path web = Paths.get(a[0]);
        Serveur s = new Serveur(new Serveur.Source() {
            public InputStream fichier(String c) throws IOException { return Files.newInputStream(web.resolve(c.substring(1))); }
            public String carte() { return "{\"juke\":1,\"id\":\"banc\",\"n\":\"Tablette du salon\"}"; }
            public String demande(String corps, String ip) { return Banc.demande(corps, ip); }
        });
        HttpServer h = HttpServer.create(new InetSocketAddress("127.0.0.1", a.length > 1 ? Integer.parseInt(a[1]) : 9100), 0);
        h.setExecutor(Executors.newCachedThreadPool());
        h.createContext("/suivant", x -> {
            String[] r = null;
            try { r = file.poll(5, TimeUnit.SECONDS); } catch (InterruptedException e) { }
            rend(x, r == null ? "" : r[0] + "\n" + r[2] + "\n" + r[1]);
        });
        h.createContext("/rep/", x -> {
            CompletableFuture<String> f = attentes.get(x.getRequestURI().getPath().substring(5));
            String c = new String(Serveur.lis(x.getRequestBody()), "UTF-8");
            if (f != null) f.complete(c);
            rend(x, "");
        });
        h.createContext("/relais", x -> rend(x, String.valueOf(demande(new String(Serveur.lis(x.getRequestBody()), "UTF-8"), "192.168.1.77"))));
        // Passe une demande à un autre programme de cette machine (un autre banc, ou celui du PC).
        h.createContext("/vers/", x -> {
            java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL("http://127.0.0.1:" + x.getRequestURI().getPath().substring(6) + "/api").openConnection();
            c.setDoOutput(true); c.setRequestProperty("Content-Type", "application/json");
            try { c.getOutputStream().write(Serveur.lis(x.getRequestBody())); rend(x, c.getResponseCode() == 200 ? new String(Serveur.lis(c.getInputStream()), "UTF-8") : "!" + c.getResponseCode()); }
            catch (java.io.IOException e) { rend(x, "!refus"); }
        });
        // Le vrai code client (recherche et appel), vers l'adresse réelle de cette machine.
        h.createContext("/appel/", x -> rend(x, Voisins.appel(x.getRequestURI().getPath().substring(7), "/juke", null, 3000)));
        h.createContext("/moi", x -> rend(x, String.valueOf(Voisins.moi())));
        h.start();
        System.out.println("port " + s.port);
        Thread.sleep(Long.MAX_VALUE);
    }
}
