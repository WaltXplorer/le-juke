package fr.unclaim.lejuke;

import android.app.Activity;
import android.app.NotificationManager;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.net.ConnectivityManager;
import android.net.LinkAddress;
import android.net.LinkProperties;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.Socket;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.SynchronousQueue;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Affiche l'interface embarquée (assets/www) et la relie à la tablette. */
public class MainActivity extends Activity {
    // Domaine réservé par Google aux fichiers embarqués : rien ne part sur le réseau.
    static final String HOTE = "appassets.androidplatform.net";
    WebView web;
    Local local;
    volatile boolean devant;
    Fondu son;
    // Communs à toutes les ouvertures de l'écran : le serveur garde ainsi le même port quand Android recrée l'activité.
    static Serveur serveur;
    static volatile MainActivity ici;
    static final ConcurrentHashMap<String, SynchronousQueue<String>> attentes = new ConcurrentHashMap<String, SynchronousQueue<String>>();
    static final AtomicInteger numero = new AtomicInteger();

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        ici = this;
        Voisins.wifi = new Wifi();
        getWindow().addFlags(0x80); // écran toujours allumé
        son = new Fondu();
        son.retablir();
        local = new Local(this);
        web = new Ecran(this);
        web.setBackgroundColor(0xff0a0d14);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setTextZoom(100);
        web.setWebViewClient(new Client());
        web.addJavascriptInterface(new Pont(), "Natif");
        setContentView(web);
        charger(getIntent());
    }

    /** Page web qui continue de tourner quand l'écran est quitté, tant que la notification de lecture est là. */
    static class Ecran extends WebView {
        Ecran(Context c) { super(c); }
        @Override protected void onWindowVisibilityChanged(int v) { super.onWindowVisibilityChanged(Veille.debout ? 0 : v); }
    }

    @Override protected void onResume() {
        super.onResume();
        devant = true;
        js("document.dispatchEvent(new Event('visibilitychange'))");
    }

    @Override protected void onPause() { devant = false; super.onPause(); }

    /** Musiques choisies sur la tablette : on garde le droit de les lire, et on donne leur nom à l'interface. */
    @Override protected void onActivityResult(int code, int ok, Intent i) {
        super.onActivityResult(code, ok, i);
        if (code != 8 || ok != -1 || i == null) return;
        final List<Uri> l = new ArrayList<Uri>();
        ClipData c = i.getClipData();
        if (c != null) for (int n = 0; n < c.getItemCount() && n < 300; n++) l.add(c.getItemAt(n).getUri());
        else if (i.getData() != null) l.add(i.getData());
        new Thread(new Runnable() { @Override public void run() {
            JSONArray r = new JSONArray();
            for (Uri u : l) {
                try { getContentResolver().takePersistableUriPermission(u, 1); } catch (RuntimeException e) { continue; }
                String nom = "";
                try {
                    Cursor q = getContentResolver().query(u, new String[]{"_display_name"}, null, null, null);
                    if (q != null) try { if (q.moveToFirst() && q.getString(0) != null) nom = q.getString(0); } finally { q.close(); }
                } catch (RuntimeException e) { /* sans nom */ }
                try { r.put(new JSONObject().put("u", u.toString()).put("n", nom)); } catch (JSONException e) { /* ignoré */ }
            }
            js("window.sonsChoisis&&sonsChoisis(" + r.toString().replace("\u2028", "").replace("\u2029", "") + ")");
        } }).start();
    }

    /** Ouvre l'interface ; au retour de Spotify, lui transmet le code de connexion. */
    void charger(Intent i) {
        String url = "https://" + HOTE + "/index.html";
        Uri d = i == null ? null : i.getData();
        if (d != null && "lejuke".equals(d.getScheme()) && d.getEncodedQuery() != null) url += "?" + d.getEncodedQuery();
        else if (partage(i) != null) url += "?partage=" + Uri.encode(partage(i));
        web.loadUrl(url);
    }

    /** Texte reçu par le menu Partager de Deezer ou Spotify. */
    static String partage(Intent i) {
        return i != null && "android.intent.action.SEND".equals(i.getAction()) ? i.getStringExtra("android.intent.extra.TEXT") : null;
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        if (partage(i) != null) web.evaluateJavascript("partage(" + JSONObject.quote(partage(i)) + ")", null);
        else if (i.getData() != null) charger(i);
    }

    @Override public void onWindowFocusChanged(boolean f) {
        super.onWindowFocusChanged(f);
        if (f) getWindow().getDecorView().setSystemUiVisibility(0x1706); // plein écran immersif
    }

    @Override public void onBackPressed() { web.evaluateJavascript("window.retour&&retour()", null); }

    @Override protected void onDestroy() { if (ici == this) { ici = null; ferme(); if (Veille.debout) stopService(new Intent(this, Veille.class)); } local.arrete(); son.retablir(); web.destroy(); super.onDestroy(); }

    /** Fait répondre l'interface à une demande venue d'un autre appareil. */
    static class Relais implements Serveur.Source {
        @Override public InputStream fichier(String chemin) throws IOException {
            MainActivity a = ici;
            if (a == null) throw new IOException("écran fermé");
            return a.getAssets().open("www" + chemin);
        }

        @Override public String carte() {
            MainActivity a = ici;
            JSONObject o = new JSONObject();
            try { o.put("juke", 1); if (a != null) { o.put("id", a.identite()); o.put("n", a.nomAppareil()); } }
            catch (JSONException e) { return "{\"juke\":1}"; }
            return o.toString();
        }

        @Override public String demande(final String corps, final String ip) {
            final String id = "r" + numero.incrementAndGet();
            SynchronousQueue<String> q = new SynchronousQueue<String>();
            attentes.put(id, q);
            MainActivity a = ici;
            if (a == null) return null;
            a.js("window.serveur&&serveur('" + id + "'," + JSONObject.quote(corps) + "," + JSONObject.quote(ip) + ")");
            try { return q.poll(40, TimeUnit.SECONDS); }
            catch (InterruptedException e) { return null; }
            finally { attentes.remove(id); }
        }
    }

    void js(final String code) {
        runOnUiThread(new Runnable() { @Override public void run() { web.evaluateJavascript(code, null); } });
    }

    /** Numéro tiré au hasard, pour retrouver cette tablette même si son adresse change. */
    synchronized String identite() {
        SharedPreferences p = getSharedPreferences("juke", 0);
        String i = p.getString("id", "");
        if (i.isEmpty()) p.edit().putString("id", i = java.util.UUID.randomUUID().toString()).apply();
        return i;
    }

    String nomAppareil() {
        try { String n = Settings.Global.getString(getContentResolver(), "device_name"); return n == null || n.isEmpty() ? Build.MODEL : n; }
        catch (RuntimeException e) { return Build.MODEL; }
    }

    /** Force le passage par le Wi-Fi, même si Android préfère la 4G ou un VPN. */
    class Wifi implements Voisins.Porte {
        Network reseau() {
            try {
                ConnectivityManager g = (ConnectivityManager) getSystemService("connectivity");
                for (Network n : g.getAllNetworks()) {
                    NetworkCapabilities c = g.getNetworkCapabilities(n);
                    if (c != null && c.hasTransport(1) && !c.hasTransport(4)) return n;
                }
            } catch (RuntimeException e) { /* on garde la route habituelle */ }
            return null;
        }
        @Override public String adresse() {
            try {
                Network n = reseau();
                LinkProperties l = n == null ? null : ((ConnectivityManager) getSystemService("connectivity")).getLinkProperties(n);
                if (l != null) for (LinkAddress a : l.getLinkAddresses()) if (a.getAddress() instanceof Inet4Address) return a.getAddress().getHostAddress();
            } catch (RuntimeException e) { /* les autres méthodes prennent le relais */ }
            return null;
        }
        @Override public Socket prise() throws IOException { Network n = reseau(); return n == null ? new Socket() : n.getSocketFactory().createSocket(); }
        @Override public HttpURLConnection ouvre(URL u) throws IOException { Network n = reseau(); return (HttpURLConnection) (n == null ? u.openConnection() : n.openConnection(u)); }
    }

    static synchronized void ferme() {
        if (serveur != null) serveur.ferme();
        serveur = null;
    }

    boolean dehors(Uri u) {
        try { startActivity(new Intent("android.intent.action.VIEW", u).addFlags(0x10000000)); return true; }
        catch (RuntimeException e) { return false; }
    }

    class Client extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            if (!HOTE.equals(r.getUrl().getHost())) return null;
            String p = r.getUrl().getPath();
            String type = p.endsWith(".html") ? "text/html" : p.endsWith(".woff2") ? "font/woff2" : "application/octet-stream";
            try { return new WebResourceResponse(type, "utf-8", getAssets().open("www" + p)); }
            catch (IOException e) { return new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0])); }
        }
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            if (HOTE.equals(r.getUrl().getHost())) return false;
            if ("https".equals(r.getUrl().getScheme())) dehors(r.getUrl());
            return true;
        }
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }
    }

    interface Tache { String fais(); }

    /** Baisse et remonte le volume en douceur. Le volume d'origine est noté, pour être rétabli quoi qu'il arrive. */
    class Fondu {
        final AudioManager am = (AudioManager) getSystemService("audio");
        final SharedPreferences memo = getSharedPreferences("son", 0);
        final Handler h = new Handler(Looper.getMainLooper());
        int origine = memo.getInt("origine", -1);

        void volume(int v) {
            try { am.setStreamVolume(3, v, 0); } catch (RuntimeException e) { /* refusé en mode Ne pas déranger */ }
        }

        int lit() {
            int max = Math.max(1, am.getStreamMaxVolume(3)), o = origine;
            return Math.round(100f * (o >= 0 ? o : am.getStreamVolume(3)) / max);
        }

        void regle(int p) {
            // Un fondu en cours remettrait l'ancien niveau par-dessus : on l'arrête.
            h.removeCallbacksAndMessages(null);
            noter(-1);
            volume(Math.round(Math.max(0, Math.min(100, p)) / 100f * am.getStreamMaxVolume(3)));
        }

        void retablir() {
            h.removeCallbacksAndMessages(null);
            if (origine >= 0) volume(origine);
            noter(-1);
        }

        void noter(int v) { origine = v; memo.edit().putInt("origine", v).apply(); }

        void lancer(boolean monter, int ms) {
            h.removeCallbacksAndMessages(null);
            if (am.isVolumeFixed()) return;
            int ici = am.getStreamVolume(3);
            if (!monter && origine < 0) noter(ici);
            if (origine < 0) return;
            final int but = monter ? origine : 0;
            int pas = Math.abs(but - ici);
            if (ms <= 0 || pas == 0) volume(but);
            else for (int i = 1; i <= pas; i++) {
                final int v = but > ici ? ici + i : ici - i;
                h.postDelayed(new Runnable() { @Override public void run() { volume(v); } }, (long) ms * i / pas);
            }
            // À la fin d'une montée on oublie le volume noté ; après une baisse, on remonte tout seul au bout de 12 s.
            final boolean monte = monter;
            h.postDelayed(new Runnable() { @Override public void run() { if (monte) noter(-1); else lancer(true, 800); } }, monter ? ms + 50 : ms + 12000);
        }
    }

    /** Fonctions appelées par l'interface sous le nom « Natif ». */
    class Pont {
        @JavascriptInterface public boolean ouvrir(String u) { return u.startsWith("https://") && dehors(Uri.parse(u)); }

        @JavascriptInterface public void copie(final String texte) {
            runOnUiThread(new Runnable() {
                @Override public void run() { ((ClipboardManager) getSystemService("clipboard")).setPrimaryClip(ClipData.newPlainText("Le Juke", texte)); }
            });
        }

        /** Suit un lien court et répond à l'interface avec l'adresse de la playlist, ou rien. */
        @JavascriptInterface public void suivre(final String lien, final String id) {
            if (!id.matches("[a-z0-9]+")) return;
            new Thread(new Runnable() {
                @Override public void run() {
                    final String r = Liens.playlist(lien);
                    runOnUiThread(new Runnable() {
                        @Override public void run() { web.evaluateJavascript("rep('" + id + "'," + JSONObject.quote(r) + ")", null); }
                    });
                }
            }).start();
        }

        /** Ouvre Spotify et y reste, le temps de changer un réglage. */
        @JavascriptInterface public boolean spotifyReglages() {
            Intent i = getPackageManager().getLaunchIntentForPackage("com.spotify.music");
            if (i == null) return false;
            startActivity(i);
            return true;
        }

        /** Réveille l'appli Spotify, puis tente de revenir au premier plan. */
        @JavascriptInterface public boolean spotify() {
            Intent i = getPackageManager().getLaunchIntentForPackage("com.spotify.music");
            if (i == null) return false;
            boolean etait = devant;
            startActivity(i);
            if (etait) revenir(4000);
            return true;
        }

        /** Lance un morceau dans l'appli Deezer. */
        @JavascriptInterface public boolean deezer(String id) {
            if (!id.matches("[0-9]+")) return false;
            Intent i = new Intent("android.intent.action.VIEW", Uri.parse("deezer://www.deezer.com/track/" + id + "?autoplay=true"));
            boolean etait = devant; // si on utilisait une autre appli, on n'y revient pas de force
            try { startActivity(i.setPackage("deezer.android.app").addFlags(0x10000000)); }
            catch (RuntimeException e) { return false; }
            if (etait) revenir(4000);
            return true;
        }

        @JavascriptInterface public boolean installe(String paquet) { return getPackageManager().getLaunchIntentForPackage(paquet) != null; }

        /** État de lecture d'une appli musicale : {acces, joue, pos, titre}. */
        @JavascriptInterface public String etat(String paquet) {
            JSONObject o = new JSONObject();
            try {
                try {
                    MediaController c = lecteur(paquet);
                    o.put("acces", true);
                    PlaybackState p = c == null ? null : c.getPlaybackState();
                    MediaMetadata m = c == null ? null : c.getMetadata();
                    boolean joue = p != null && p.getState() == 3;
                    long pos = p == null ? 0 : p.getPosition();
                    if (joue) pos += SystemClock.elapsedRealtime() - p.getLastPositionUpdateTime();
                    o.put("joue", joue);
                    o.put("pos", pos);
                    String t = m == null ? null : m.getString("android.media.metadata.TITLE");
                    o.put("titre", t == null ? "" : t);
                } catch (SecurityException e) { o.put("acces", false); }
            } catch (JSONException e) { return "{\"acces\":false}"; }
            return o.toString();
        }

        @JavascriptInterface public void media(String paquet, String ordre, String texte) {
            try {
                MediaController c = lecteur(paquet);
                if (c == null) return;
                if ("play".equals(ordre)) c.getTransportControls().play();
                else if ("pause".equals(ordre)) c.getTransportControls().pause();
                else if ("suivant".equals(ordre)) c.getTransportControls().skipToNext();
                else if ("uri".equals(ordre) && texte.matches("spotify:playlist:[A-Za-z0-9]+")) c.getTransportControls().playFromUri(Uri.parse(texte), new Bundle());
                else if ("va".equals(ordre) && texte.matches("\\d{1,8}")) c.getTransportControls().seekTo(Long.parseLong(texte));
                else if ("cherche".equals(ordre)) c.getTransportControls().playFromSearch(texte, new Bundle());
            } catch (SecurityException e) { /* accès aux notifications non accordé */ }
        }

        MediaController lecteur(String paquet) {
            MediaSessionManager g = (MediaSessionManager) getSystemService("media_session");
            List<MediaController> l = g.getActiveSessions(new ComponentName(MainActivity.this, Ecoute.class));
            for (MediaController c : l) if (paquet.equals(c.getPackageName())) return c;
            return null;
        }

        @JavascriptInterface public boolean dessus() { return Settings.canDrawOverlays(MainActivity.this); }

        @JavascriptInterface public void reglage(String quoi) {
            if ("notif".equals(quoi)) { notifs(true); return; }
            Intent i = "batterie".equals(quoi) ? new Intent("android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS", Uri.parse("package:fr.unclaim.lejuke")) : "bluetooth".equals(quoi) ? new Intent("android.settings.BLUETOOTH_SETTINGS") : "dessus".equals(quoi) ? new Intent("android.settings.action.MANAGE_OVERLAY_PERMISSION", Uri.parse("package:fr.unclaim.lejuke"))
                                             : new Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS");
            try { startActivity(i); } catch (RuntimeException e) { /* écran absent sur cette tablette */ }
        }

        void revenir(long delai) {
            new Handler(Looper.getMainLooper()).postDelayed(new Runnable() {
                @Override public void run() {
                    try { startActivity(new Intent(MainActivity.this, MainActivity.class).addFlags(0x10020000)); }
                    catch (RuntimeException e) { /* l'utilisateur revient lui-même */ }
                }
            }, delai);
        }

        @JavascriptInterface public String nom() {
            try { String n = Settings.Global.getString(getContentResolver(), "device_name"); return n == null ? "" : n; }
            catch (RuntimeException e) { return ""; }
        }

        @JavascriptInterface public void fondu(final boolean monter, final int ms) {
            runOnUiThread(new Runnable() { @Override public void run() { son.lancer(monter, Math.min(ms, 5000)); } });
        }

        /** Ouvre ou ferme le partage sur le Wi-Fi. Renvoie l'adresse à donner aux autres, ou vide. */
        @JavascriptInterface public String partage(boolean ouvert) {
            synchronized (MainActivity.class) {
                if (!ouvert) { ferme(); return ""; }
                try { if (serveur == null) serveur = new Serveur(new Relais()); } catch (IOException e) { return ""; }
                String ip = Voisins.moi();
                return ip == null ? "" : ip + ":" + serveur.port;
            }
        }

        @JavascriptInterface public void repond(String id, String json) {
            SynchronousQueue<String> q = attentes.get(id);
            if (q == null) return;
            try { q.offer(json, 3, TimeUnit.SECONDS); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        }

        /** Adresse de cet appareil sur le Wi-Fi, ou vide. */
        @JavascriptInterface public String monIp() { String i = Voisins.moi(); return i == null ? "" : i; }

        @JavascriptInterface public String carte() { return identite(); }

        /** Télécommande : envoie une demande à la tablette qui joue. */
        @JavascriptInterface public void demande(final String id, final String hote, final String corps) {
            tache(id, new Tache() { @Override public String fais() { return Voisins.appel(hote, "/api", corps, 45000); } });
        }

        /** Télécommande : cherche les tablettes Le Juke du Wi-Fi. */
        @JavascriptInterface public void voisins(String id) {
            tache(id, new Tache() { @Override public String fais() { return new JSONArray(Voisins.cherche()).toString(); } });
        }

        void tache(final String id, final Tache t) {
            if (!id.matches("[a-z0-9]+")) return;
            new Thread(new Runnable() { @Override public void run() {
                String r = t.fais();
                js("window.rep&&rep('" + id + "'," + JSONObject.quote(r == null ? "" : r) + ")");
            } }).start();
        }

        /** Tient l'appli éveillée pendant la lecture, et met la notification à jour. */
        @JavascriptInterface public void veille(final boolean oui, final String titre, final String artiste, final boolean joue) {
            runOnUiThread(new Runnable() { @Override public void run() {
                Veille.titre = titre;
                Veille.artiste = artiste;
                Veille.joue = joue;
                Intent i = new Intent(MainActivity.this, Veille.class);
                try {
                    if (!oui) { if (Veille.debout) startService(i.setAction(Veille.FIN)); }
                    else if (Veille.debout) startService(i);
                    else if (devant) startForegroundService(i);
                } catch (RuntimeException e) { /* Android refuse : la lecture continue tant que l'écran reste ouvert */ }
            } });
        }

        /** Autorisations utiles en arrière-plan. */
        @JavascriptInterface public String fond() {
            boolean n = ((NotificationManager) getSystemService("notification")).areNotificationsEnabled();
            boolean b = ((PowerManager) getSystemService("power")).isIgnoringBatteryOptimizations("fr.unclaim.lejuke");
            return "{\"notif\":" + n + ",\"batterie\":" + b + "}";
        }

        @JavascriptInterface public void demandeNotif() { notifs(false); }

        void notifs(final boolean insiste) {
            runOnUiThread(new Runnable() { @Override public void run() {
                try {
                    if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != 0 && (!insiste || shouldShowRequestPermissionRationale("android.permission.POST_NOTIFICATIONS")))
                        requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 7);
                    else if (insiste) startActivity(new Intent("android.settings.APP_NOTIFICATION_SETTINGS").putExtra("android.provider.extra.APP_PACKAGE", "fr.unclaim.lejuke"));
                } catch (RuntimeException e) { /* réglage absent */ }
            } });
        }

        /** Musique de secours enregistrée sur la tablette. */
        @JavascriptInterface public void choisirSons() {
            runOnUiThread(new Runnable() { @Override public void run() {
                try { startActivityForResult(new Intent("android.intent.action.OPEN_DOCUMENT").addCategory("android.intent.category.OPENABLE").setType("audio/*").putExtra("android.intent.extra.ALLOW_MULTIPLE", true).addFlags(65), 8); }
                catch (RuntimeException e) { js("window.sonsChoisis&&sonsChoisis(null)"); }
            } });
        }

        @JavascriptInterface public void sonLocal(final String uri) {
            runOnUiThread(new Runnable() { @Override public void run() { if (uri == null || uri.isEmpty()) local.arrete(); else local.lance(uri); } });
        }

        @JavascriptInterface public void pauseLocal(final boolean oui) {
            runOnUiThread(new Runnable() { @Override public void run() { local.pause(oui); } });
        }

        @JavascriptInterface public String etatLocal() { return local.etat(); }

        /** Volume de la musique, de 0 à 100. */
        @JavascriptInterface public int volume() { return son.lit(); }

        @JavascriptInterface public void regleVolume(final int p) {
            runOnUiThread(new Runnable() { @Override public void run() { son.regle(p); } });
        }

        @JavascriptInterface public String modele() { return Build.MODEL; }

        @JavascriptInterface public void verrou(final boolean oui) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    try { if (oui) startLockTask(); else stopLockTask(); } catch (RuntimeException e) { /* refusé par la tablette */ }
                }
            });
        }
    }
}
