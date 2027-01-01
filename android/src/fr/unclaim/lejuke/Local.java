package fr.unclaim.lejuke;

import android.media.MediaPlayer;
import android.net.Uri;
import org.json.JSONException;
import org.json.JSONObject;

/** Joue les musiques enregistrées sur la tablette, quand Internet est coupé. Toujours appelé depuis le fil principal, sauf etat(). */
final class Local {
    private final MainActivity a;
    private volatile MediaPlayer m;
    private volatile boolean pret;

    Local(MainActivity a) { this.a = a; }

    void lance(String uri) {
        arrete();
        if (!uri.startsWith("content://")) return;
        final MediaPlayer p = m = new MediaPlayer();
        p.setOnPreparedListener(new MediaPlayer.OnPreparedListener() { @Override public void onPrepared(MediaPlayer x) { if (m == x) { pret = true; x.start(); } } });
        p.setOnCompletionListener(new MediaPlayer.OnCompletionListener() { @Override public void onCompletion(MediaPlayer x) { if (m == x) fin(true); } });
        p.setOnErrorListener(new MediaPlayer.OnErrorListener() { @Override public boolean onError(MediaPlayer x, int w, int e) { if (m == x) fin(false); return true; } });
        try { p.setDataSource(a, Uri.parse(uri)); p.prepareAsync(); }
        catch (Exception e) { fin(false); } // fichier déplacé ou accès retiré
    }

    private void fin(boolean bien) { arrete(); a.js("window.finLocal&&finLocal(" + bien + ")"); }

    void pause(boolean oui) {
        try { if (m != null && pret) { if (oui) m.pause(); else m.start(); } } catch (IllegalStateException e) { /* déjà fini */ }
    }

    void arrete() {
        MediaPlayer p = m;
        m = null;
        pret = false;
        if (p != null) p.release();
    }

    String etat() {
        JSONObject o = new JSONObject();
        try {
            MediaPlayer p = m;
            boolean b = p != null && pret;
            o.put("joue", b && p.isPlaying());
            o.put("pos", b ? p.getCurrentPosition() : 0);
            o.put("dur", b ? p.getDuration() : 0);
        } catch (JSONException e) { return "{}"; } catch (IllegalStateException e) { return "{}"; }
        return o.toString();
    }
}
