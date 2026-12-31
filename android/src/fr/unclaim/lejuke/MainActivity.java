package fr.unclaim.lejuke;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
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
import java.util.List;
import org.json.JSONException;
import org.json.JSONObject;

/** Affiche l'interface embarquée (assets/www) et la relie à la tablette. */
public class MainActivity extends Activity {
    // Domaine réservé par Google aux fichiers embarqués : rien ne part sur le réseau.
    static final String HOTE = "appassets.androidplatform.net";
    WebView web;
    Fondu son;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(0x80); // écran toujours allumé
        son = new Fondu();
        son.retablir();
        web = new WebView(this);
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

    @Override protected void onDestroy() { son.retablir(); web.destroy(); super.onDestroy(); }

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

    /** Baisse et remonte le volume en douceur. Le volume d'origine est noté, pour être rétabli quoi qu'il arrive. */
    class Fondu {
        final AudioManager am = (AudioManager) getSystemService("audio");
        final SharedPreferences memo = getSharedPreferences("son", 0);
        final Handler h = new Handler(Looper.getMainLooper());
        int origine = memo.getInt("origine", -1);

        void volume(int v) {
            try { am.setStreamVolume(3, v, 0); } catch (RuntimeException e) { /* refusé en mode Ne pas déranger */ }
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

        /** Réveille l'appli Spotify, puis tente de revenir au premier plan. */
        @JavascriptInterface public boolean spotify() {
            Intent i = getPackageManager().getLaunchIntentForPackage("com.spotify.music");
            if (i == null) return false;
            startActivity(i);
            revenir(4000);
            return true;
        }

        /** Lance un morceau dans l'appli Deezer. */
        @JavascriptInterface public boolean deezer(String id) {
            if (!id.matches("[0-9]+")) return false;
            Intent i = new Intent("android.intent.action.VIEW", Uri.parse("deezer://www.deezer.com/track/" + id + "?autoplay=true"));
            try { startActivity(i.setPackage("deezer.android.app").addFlags(0x10000000)); }
            catch (RuntimeException e) { return false; }
            revenir(4000);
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
            Intent i = "dessus".equals(quoi) ? new Intent("android.settings.action.MANAGE_OVERLAY_PERMISSION", Uri.parse("package:fr.unclaim.lejuke"))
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
