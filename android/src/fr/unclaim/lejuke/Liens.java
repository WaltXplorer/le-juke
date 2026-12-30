package fr.unclaim.lejuke;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLDecoder;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Retrouve la playlist cachée derrière un lien court de Deezer ou Spotify. */
final class Liens {
    static final Pattern HOTES = Pattern.compile("(^|\\.)(deezer\\.com|deezer\\.page\\.link|dzr\\.page\\.link|spotify\\.com|spotify\\.link|spotify\\.app\\.link)$");
    static final Pattern CIBLE = Pattern.compile("(?:deezer\\.com/(?:[a-z-]+/)?|deezer://(?:www\\.deezer\\.com/)?)(?:playlist|profile|user)/\\d+|(?:open\\.spotify\\.com/(?:intl-[a-z]+/)?playlist/|spotify:playlist:)[A-Za-z0-9]{16,}");

    static String playlist(String lien) {
        try {
            URL u = new URL(lien);
            for (int saut = 0; saut < 8; saut++) {
                String t = cherche(u.toString());
                if (t != null) return t;
                if (!"https".equals(u.getProtocol()) && !"http".equals(u.getProtocol())) return "";
                if (!HOTES.matcher(u.getHost()).find()) return "";
                if ("http".equals(u.getProtocol())) u = new URL("https" + u.toString().substring(4));
                HttpURLConnection c = (HttpURLConnection) u.openConnection();
                c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(6000);
                c.setReadTimeout(6000);
                c.setRequestProperty("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36");
                try {
                    int code = c.getResponseCode();
                    String suite = c.getHeaderField("Location");
                    if (code >= 300 && code < 400 && suite != null) {
                        t = cherche(suite);
                        if (t != null) return t;
                        u = new URL(u, suite);
                        continue;
                    }
                    t = code == 200 ? cherche(lis(c.getInputStream())) : null;
                    return t == null ? "" : t;
                } finally { c.disconnect(); }
            }
        } catch (Exception e) { /* lien illisible ou pas d'internet */ }
        return "";
    }

    static String cherche(String s) {
        for (int i = 0; i < 3; i++) {
            Matcher m = CIBLE.matcher(s.replace("\\/", "/"));
            if (m.find()) return m.group();
            if (s.length() > 4000) return null;
            try { s = URLDecoder.decode(s, "UTF-8"); } catch (Exception e) { return null; }
        }
        return null;
    }

    static String lis(InputStream in) throws java.io.IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[8192];
        for (int n; o.size() < 400000 && (n = in.read(b)) > 0; ) o.write(b, 0, n);
        return o.toString("UTF-8");
    }
}
