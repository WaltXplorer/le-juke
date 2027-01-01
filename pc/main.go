// Le Juke pour Windows : met la soirée en place, associe les appareils et pilote la tablette.
// Il n'émet jamais de son : la fenêtre est lancée en muet, et il ne parle à aucun lecteur.
package main

import (
	"bytes"
	"crypto/rand"
	"embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"io"
	"io/fs"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"
)

//go:embed page
var fichiers embed.FS

var version = "0.0"

const urlInstalleur = "https://github.com/WaltXplorer/le-juke/raw/main/Le-Juke-PC.exe"
const urlVersion = "https://raw.githubusercontent.com/WaltXplorer/le-juke/main/version.json"
const urlAPK = "https://github.com/WaltXplorer/le-juke/raw/main/Le-Juke.apk"

type Joueur struct {
	H  string `json:"h"`
	ID string `json:"id"`
	N  string `json:"n"`
	DJ string `json:"dj,omitempty"`
}
type Config struct {
	ID     string  `json:"id"`
	Nom    string  `json:"nom"`
	Joueur *Joueur `json:"joueur"`
}

var (
	mu      sync.Mutex
	conf    Config
	dossier string
	essai   = os.Getenv("LEJUKE_ESSAI") != ""
	// Jamais de proxy : on ne parle qu'au Wi-Fi local.
	local  = &http.Client{Transport: &http.Transport{Proxy: nil, DialContext: (&net.Dialer{Timeout: 4 * time.Second}).DialContext, MaxIdleConnsPerHost: 2, IdleConnTimeout: 20 * time.Second}, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	majDit string
)

func hasard(n int) string { b := make([]byte, n); rand.Read(b); return hex.EncodeToString(b) }

func ecrit(nom string, v any) error {
	b, err := json.MarshalIndent(v, "", " ")
	if err != nil {
		return err
	}
	p := filepath.Join(dossier, nom)
	if err := os.WriteFile(p+".tmp", b, 0o600); err != nil {
		return err
	}
	return os.Rename(p+".tmp", p)
}

func charge() {
	d, err := os.UserConfigDir()
	if err != nil {
		d = "."
	}
	if x := os.Getenv("LEJUKE_DIR"); x != "" {
		d = x
	}
	dossier = filepath.Join(d, "Le Juke")
	os.MkdirAll(filepath.Join(dossier, "soirees"), 0o700)
	if b, err := os.ReadFile(filepath.Join(dossier, "pc.json")); err == nil {
		json.Unmarshal(b, &conf)
	}
	if conf.ID == "" {
		conf.ID = hasard(12)
	}
	if h, err := os.Hostname(); err == nil {
		conf.Nom = h
	}
	ecrit("pc.json", conf)
}

func joueur() *Joueur {
	mu.Lock()
	defer mu.Unlock()
	if conf.Joueur == nil {
		return nil
	}
	j := *conf.Joueur
	return &j
}
func poseJoueur(j *Joueur) { mu.Lock(); defer mu.Unlock(); conf.Joueur = j; ecrit("pc.json", conf) }

/* ---------- Réseau local ---------- */

func privee(ip net.IP) bool {
	return ip != nil && ip.To4() != nil && (ip.IsPrivate() || (essai && ip.IsLoopback()))
}

func hoteValide(h string) bool {
	a, p, err := net.SplitHostPort(h)
	return err == nil && privee(net.ParseIP(a)) && len(p) >= 2 && len(p) <= 5
}

// Dit ce qui coince, dans les mêmes mots que la page.
func raison(err error) string {
	var n net.Error
	s := err.Error()
	if strings.Contains(s, "refused") || strings.Contains(s, "refus") || strings.Contains(s, "actively") {
		return "!refus"
	}
	if errors.As(err, &n) && n.Timeout() {
		if strings.Contains(s, "dial") {
			return "!delai"
		}
		return "!lent"
	}
	return "!route"
}

func poste(h string, corps []byte, t time.Duration) (string, error) {
	if !hoteValide(h) {
		return "", errors.New("adresse refusée")
	}
	r, _ := http.NewRequest("POST", "http://"+h+"/api", bytes.NewReader(corps))
	r.Header.Set("Content-Type", "application/json")
	c := *local
	c.Timeout = t
	x, err := c.Do(r)
	if err != nil {
		return "", err
	}
	defer x.Body.Close()
	b, err := io.ReadAll(io.LimitReader(x.Body, 40<<20))
	if err != nil {
		return "", err
	}
	if x.StatusCode != 200 {
		return fmt.Sprintf("!%d", x.StatusCode), nil
	}
	return string(b), nil
}

var messages = map[string]string{"!refus": "Le Juke n’est pas ouvert sur cet appareil.", "!delai": "L’appareil ne répond pas. Vérifie qu’il est allumé et sur le même Wi-Fi.", "!lent": "L’appareil répond trop lentement. Garde Le Juke affiché dessus.", "!route": "Le PC et l’appareil ne se voient pas. Évite le Wi-Fi « invité »."}

// Une commande, et sa réponse décodée.
func commande(h, dj, c string, a ...any) (json.RawMessage, error) {
	corps, _ := json.Marshal(map[string]any{"c": c, "a": a, "d": dj, "v": 9e15})
	s, err := poste(h, corps, 20*time.Second)
	if err != nil {
		return nil, errors.New(messages[raison(err)])
	}
	var o struct {
		R json.RawMessage `json:"r"`
		E string          `json:"e"`
	}
	if json.Unmarshal([]byte(s), &o) != nil {
		return nil, errors.New("Réponse illisible. Mets Le Juke à jour sur l’appareil.")
	}
	if o.E != "" {
		return nil, errors.New(o.E)
	}
	return o.R, nil
}

func adresses() []net.IP {
	var l []net.IP
	vu := map[string]bool{}
	ajoute := func(ip net.IP) {
		if privee(ip) && !vu[ip.String()] {
			vu[ip.String()] = true
			l = append(l, ip.To4())
		}
	}
	// D'abord l'adresse qui mène à la box : les cartes virtuelles (WSL, VirtualBox) passent après.
	if c, err := net.Dial("udp4", "8.8.8.8:9"); err == nil {
		ajoute(c.LocalAddr().(*net.UDPAddr).IP)
		c.Close()
	}
	ifs, _ := net.Interfaces()
	for _, i := range ifs {
		if i.Flags&net.FlagUp == 0 {
			continue
		}
		as, _ := i.Addrs()
		for _, a := range as {
			if n, ok := a.(*net.IPNet); ok {
				ajoute(n.IP)
			}
		}
	}
	return l
}

type Trouve struct {
	H       string `json:"h"`
	ID      string `json:"id"`
	N       string `json:"n"`
	Attente bool   `json:"attente"`
	Joue    bool   `json:"joue"`
}

func carte(h string, t time.Duration) (Trouve, bool) {
	c := *local
	c.Timeout = t
	x, err := c.Get("http://" + h + "/juke")
	if err != nil {
		return Trouve{}, false
	}
	defer x.Body.Close()
	var o struct {
		Juke int    `json:"juke"`
		ID   string `json:"id"`
		N    string `json:"n"`
	}
	if json.NewDecoder(io.LimitReader(x.Body, 4096)).Decode(&o) != nil || o.Juke != 1 {
		return Trouve{}, false
	}
	return Trouve{H: h, ID: o.ID, N: o.N}, true
}

func balaie() []Trouve {
	var l []Trouve
	var m sync.Mutex
	var g sync.WaitGroup
	place := make(chan struct{}, 128)
	ips := adresses()
	if len(ips) > 4 {
		ips = ips[:4]
	}
	vu := map[string]bool{}
	for _, moi := range ips {
		base := fmt.Sprintf("%d.%d.%d.", moi[0], moi[1], moi[2])
		if vu[base] {
			continue
		}
		vu[base] = true
		for i := 1; i < 255; i++ {
			h := fmt.Sprintf("%s%d:8765", base, i)
			g.Add(1)
			go func() {
				defer g.Done()
				place <- struct{}{}
				defer func() { <-place }()
				c, err := net.DialTimeout("tcp4", h, 1300*time.Millisecond)
				if err != nil {
					return
				}
				c.Close()
				t, ok := carte(h, 3*time.Second)
				if !ok {
					return
				}
				if r, err := commande(h, "", "qui"); err == nil {
					var q struct{ Attente, Joue bool }
					json.Unmarshal(r, &q)
					t.Attente, t.Joue = q.Attente, q.Joue
				}
				m.Lock()
				double := false
				for _, x := range l { // même appareil vu par deux cartes réseau
					double = double || (t.ID != "" && x.ID == t.ID)
				}
				if !double {
					l = append(l, t)
				}
				m.Unlock()
			}()
		}
	}
	g.Wait()
	return l
}

// La box a pu changer l'adresse de la tablette : on la retrouve à son numéro.
var (
	rates   int
	retrouv bool
)

func echec() {
	mu.Lock()
	rates++
	go_ := rates%8 == 3 && !retrouv && conf.Joueur != nil && conf.Joueur.ID != ""
	if go_ {
		retrouv = true
	}
	mu.Unlock()
	if !go_ {
		return
	}
	go func() {
		defer func() { mu.Lock(); retrouv = false; mu.Unlock() }()
		j := joueur()
		for _, t := range balaie() {
			if j != nil && t.ID == j.ID && t.H != j.H {
				j.H = t.H
				poseJoueur(j)
				return
			}
		}
	}()
}

/* ---------- Association ---------- */

type Demande struct {
	H, Code, Role, Pin string
	Moderate           bool
}
type Fait struct {
	Nom    string  `json:"nom"`
	Joueur *Joueur `json:"joueur,omitempty"`
}

var reCode, rePin = regexp.MustCompile(`^\d{6}$`), regexp.MustCompile(`^\d{4}$`)

func associe(d Demande) (Fait, error) {
	var f Fait
	if !hoteValide(d.H) || !reCode.MatchString(d.Code) {
		return f, errors.New("Le code a 6 chiffres.")
	}
	if d.Role == "joue" {
		if !rePin.MatchString(d.Pin) {
			return f, errors.New("Choisis un code admin à 4 chiffres.")
		}
		r, err := commande(d.H, "", "assoc", map[string]any{"code": d.Code, "role": "joue", "pin": d.Pin, "moderate": d.Moderate, "pc": conf.Nom, "pcid": conf.ID})
		if err != nil {
			return f, err
		}
		var o struct{ DJ, Jid, Nom string }
		if json.Unmarshal(r, &o) != nil || len(o.DJ) != 36 {
			return f, errors.New("La tablette n’a pas confirmé. Mets Le Juke à jour dessus.")
		}
		j := &Joueur{H: d.H, ID: o.Jid, N: o.Nom, DJ: o.DJ}
		poseJoueur(j)
		return Fait{Nom: o.Nom, Joueur: public(j)}, nil
	}
	if d.Role != "admin" && d.Role != "mixte" {
		return f, errors.New("Choisis un rôle.")
	}
	j := joueur()
	if j == nil {
		return f, errors.New("Associe d’abord la tablette des invités.")
	}
	if j.H == d.H {
		return f, errors.New("C’est déjà la tablette des invités.")
	}
	t, _ := carte(d.H, 5*time.Second)
	r, err := commande(j.H, j.DJ, "appNouv", map[string]any{"nom": t.N, "role": d.Role})
	if err != nil {
		return f, err
	}
	var a struct{ ID, DJ, Jid string }
	json.Unmarshal(r, &a)
	if _, err = commande(d.H, "", "assoc", map[string]any{"code": d.Code, "role": d.Role, "hote": j.H, "jid": a.Jid, "dj": a.DJ}); err != nil {
		commande(j.H, j.DJ, "appSup", a.ID)
		return f, err
	}
	return Fait{Nom: t.N}, nil
}

func public(j *Joueur) *Joueur {
	if j == nil {
		return nil
	}
	return &Joueur{H: j.H, ID: j.ID, N: j.N}
}

/* ---------- QR codes : un petit serveur sur le Wi-Fi, ouvert seulement quand on en affiche un ---------- */

type billet struct {
	role, pin string
	fin       time.Time
}

var (
	billets = map[string]billet{}
	qrSrv   *http.Server
	qrVu    *Fait
)

const portQR = 8770

func qr(role, pin string) (string, error) {
	if role == "joue" && !rePin.MatchString(pin) {
		return "", nil
	}
	ips := adresses()
	if len(ips) == 0 {
		return "", errors.New("Ce PC n’est pas connecté au réseau.")
	}
	mu.Lock()
	defer mu.Unlock()
	if qrSrv == nil {
		l, err := net.Listen("tcp4", fmt.Sprintf(":%d", portQR))
		if err != nil {
			return "", errors.New("Impossible d’ouvrir le QR code. Redémarre Le Juke.")
		}
		m := http.NewServeMux()
		m.HandleFunc("/a/", pageQR)
		m.HandleFunc("/n/", naviQR)
		m.HandleFunc("/api", apiQR)
		s := &http.Server{Handler: m, ReadTimeout: 10 * time.Second, WriteTimeout: 40 * time.Second, MaxHeaderBytes: 8192}
		qrSrv = s
		go s.Serve(l)
		go func() {
			for {
				time.Sleep(20 * time.Second)
				mu.Lock()
				n := 0
				for k, b := range billets {
					if time.Now().After(b.fin) {
						delete(billets, k)
					} else {
						n++
					}
				}
				if n == 0 {
					qrSrv = nil
				}
				mu.Unlock()
				if n == 0 {
					s.Close()
					return
				}
			}
		}()
	}
	for k, b := range billets {
		if b.role == role {
			delete(billets, k)
		}
	}
	code := hasard(8)
	billets[code] = billet{role, pin, time.Now().Add(10 * time.Minute)}
	return fmt.Sprintf("http://%s:%d/a/%s", ips[0], portQR, code), nil
}

func prend(code string, retire bool) (billet, bool) {
	mu.Lock()
	defer mu.Unlock()
	b, ok := billets[code]
	if !ok || time.Now().After(b.fin) {
		return b, false
	}
	if retire {
		delete(billets, code)
	}
	return b, true
}

const gabarit = `<!DOCTYPE html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Le Juke</title><style>body{margin:0;min-height:100vh;display:grid;align-content:center;gap:14px;padding:28px;box-sizing:border-box;background:radial-gradient(80%% 50%% at 50%% 20%%,#39445c,#0a0d14);color:#f4f5f7;font:18px/1.45 system-ui,sans-serif;text-align:center}h1{font-size:44px;margin:0}a{display:block;padding:18px;border-radius:30px;border:1px solid #3a4459;color:inherit;text-decoration:none;font-weight:600}a.y{background:#f4f5f7;color:#0a0d14}p{margin:0;color:#aab1bf}</style><h1>Le Juke</h1>%s</html>`

func pageQR(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	code := strings.TrimPrefix(r.URL.Path, "/a/")
	b, ok := prend(code, false)
	if !ok {
		w.WriteHeader(404)
		fmt.Fprintf(w, gabarit, `<p>Ce QR code a expiré. Affiche-le à nouveau sur le PC.</p>`)
		return
	}
	lien := fmt.Sprintf("lejuke://callback?assoc=%s&pc=%s", code, html.EscapeString(r.Host))
	suite := ""
	if b.role != "joue" {
		suite = `<a href="/n/` + code + `">Continuer dans le navigateur</a>`
	}
	fmt.Fprintf(w, gabarit, `<p>Associer cet appareil à ta soirée.</p><a class="y" href="`+lien+`">Ouvrir Le Juke</a><a href="`+urlAPK+`">Installer l’appli Android</a>`+suite+`<p>Après l’installation, reviens ici et touche « Ouvrir Le Juke ».</p>`)
}

// iPhone ou appareil sans l'appli : le navigateur reçoit son propre accès.
func naviQR(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	b, ok := prend(strings.TrimPrefix(r.URL.Path, "/n/"), true)
	j := joueur()
	if !ok || b.role == "joue" || j == nil {
		http.Error(w, "QR code expiré", 404)
		return
	}
	nom := "Navigateur"
	if u := r.UserAgent(); strings.Contains(u, "iPhone") {
		nom = "iPhone"
	} else if strings.Contains(u, "iPad") {
		nom = "iPad"
	}
	x, err := commande(j.H, j.DJ, "appNouv", map[string]any{"nom": nom, "role": b.role})
	var a struct{ DJ string }
	if err != nil || json.Unmarshal(x, &a) != nil {
		http.Error(w, "La tablette ne répond pas", 502)
		return
	}
	mu.Lock()
	qrVu = &Fait{Nom: nom}
	mu.Unlock()
	http.Redirect(w, r, "http://"+j.H+"/#dj="+a.DJ, http.StatusSeeOther)
}

func apiQR(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	rep := func(e string) { json.NewEncoder(w).Encode(map[string]any{"e": e, "r": e == ""}) }
	ip, _, _ := net.SplitHostPort(r.RemoteAddr)
	if r.Method != "POST" || !strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") || !privee(net.ParseIP(ip)) {
		w.WriteHeader(403)
		return
	}
	var d struct {
		C, Code, Secret, Nom string
		Port                 int
	}
	if json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&d) != nil || d.C != "qr" {
		w.WriteHeader(400)
		return
	}
	b, ok := prend(d.Code, true)
	if !ok {
		rep("Ce QR code a expiré. Affiche-le à nouveau sur le PC.")
		return
	}
	// On revient vers l'adresse d'où vient la demande, jamais vers une adresse qu'elle annonce.
	f, err := associe(Demande{H: fmt.Sprintf("%s:%d", ip, d.Port), Code: d.Secret, Role: b.role, Pin: b.pin, Moderate: true})
	if err != nil {
		rep(err.Error())
		return
	}
	mu.Lock()
	qrVu = &f
	mu.Unlock()
	rep("")
}

/* ---------- Soirées enregistrées ---------- */

type Soiree struct {
	ID   string          `json:"id"`
	Nom  string          `json:"nom"`
	Le   int64           `json:"le"`
	N    int             `json:"n"`
	Data json.RawMessage `json:"data,omitempty"`
}

var reID = regexp.MustCompile(`^[0-9a-f]{12}$`)

func litSoiree(id string) (Soiree, error) {
	var s Soiree
	if !reID.MatchString(id) {
		return s, errors.New("Soirée inconnue.")
	}
	b, err := os.ReadFile(filepath.Join(dossier, "soirees", id+".json"))
	if err != nil || json.Unmarshal(b, &s) != nil {
		return s, errors.New("Cette soirée est introuvable.")
	}
	return s, nil
}

func soirees() []Soiree {
	l := []Soiree{}
	e, _ := fs.ReadDir(os.DirFS(dossier), "soirees")
	for _, x := range e {
		if s, err := litSoiree(strings.TrimSuffix(x.Name(), ".json")); err == nil {
			s.Data = nil
			l = append(l, s)
		}
	}
	for i := range l { // la plus récente d'abord
		for j := i + 1; j < len(l); j++ {
			if l[j].Le > l[i].Le {
				l[i], l[j] = l[j], l[i]
			}
		}
	}
	return l
}

/* ---------- Ce que demande la page ---------- */

func cmdPC(corps []byte) (any, error) {
	var d struct {
		C, H, Code, Role, Pin, ID, Nom, K string
		Moderate                          bool
		Data                              json.RawMessage
	}
	if json.Unmarshal(corps, &d) != nil {
		return nil, errors.New("Demande illisible.")
	}
	switch d.C {
	case "etat":
		ip := ""
		if l := adresses(); len(l) > 0 {
			ip = l[0].String()
		}
		mu.Lock()
		defer mu.Unlock()
		return map[string]any{"joueur": public(conf.Joueur), "ip": ip, "v": version, "maj": majDit, "nom": conf.Nom}, nil
	case "scan":
		return balaie(), nil
	case "associe":
		return associe(Demande{d.H, d.Code, d.Role, d.Pin, d.Moderate})
	case "qr":
		u, err := qr(d.Role, d.Pin)
		return map[string]string{"url": u}, err
	case "qrVu":
		mu.Lock()
		defer mu.Unlock()
		f := qrVu
		qrVu = nil
		return f, nil
	case "oublie":
		poseJoueur(nil)
		return true, nil
	case "soirees":
		return soirees(), nil
	case "soireeLis":
		s, err := litSoiree(d.ID)
		return s.Data, err
	case "soireeEcris":
		var n struct{ Pl []json.RawMessage }
		if json.Unmarshal(d.Data, &n) != nil {
			return nil, errors.New("Soirée illisible.")
		}
		if !reID.MatchString(d.ID) {
			d.ID = hasard(6)
		}
		r := []rune(strings.TrimSpace(d.Nom))
		if len(r) > 40 {
			r = r[:40]
		}
		if err := ecrit(filepath.Join("soirees", d.ID+".json"), Soiree{d.ID, string(r), time.Now().UnixMilli(), len(n.Pl), d.Data}); err != nil {
			return nil, errors.New("Impossible d’enregistrer sur ce PC.")
		}
		return soirees(), nil
	case "soireeSup":
		if reID.MatchString(d.ID) {
			os.Remove(filepath.Join(dossier, "soirees", d.ID+".json"))
		}
		return soirees(), nil
	case "ouvre":
		switch d.K { // jamais une adresse venue de la page
		case "maj":
			return true, ouvre(urlInstalleur)
		case "deck":
			b, err := fichiers.ReadFile("page/le-juke.streamDeckPlugin")
			if err != nil {
				return nil, errors.New("L’extension manque dans cette version.")
			}
			p := filepath.Join(dossier, "fr.unclaim.lejuke.streamDeckPlugin")
			if os.WriteFile(p, b, 0o600) != nil || ouvre(p) != nil {
				return nil, errors.New("Installe d’abord le logiciel Stream Deck d’Elgato.")
			}
			return true, nil
		}
	}
	return nil, errors.New("Commande inconnue.")
}

var vuA = time.Now()

func serveurPage(cle string, port int) http.Handler {
	hote := fmt.Sprintf("127.0.0.1:%d", port)
	m := http.NewServeMux()
	ok := func(r *http.Request) bool { c, err := r.Cookie("juke"); return err == nil && c.Value == cle }
	m.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("k") == cle {
			http.SetCookie(w, &http.Cookie{Name: "juke", Value: cle, Path: "/", HttpOnly: true, SameSite: http.SameSiteStrictMode})
			http.Redirect(w, r, "/", http.StatusSeeOther)
			return
		}
		if r.URL.Path != "/" {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		if !ok(r) {
			fmt.Fprintf(w, gabarit, "<p>Ouvre Le Juke depuis le menu Démarrer de Windows.</p>")
			return
		}
		b, _ := fichiers.ReadFile("page/index.html")
		b = bytes.Replace(b, []byte("<html "), []byte("<html data-tele data-pc "), 1)
		w.Write(bytes.Replace(b, []byte("</title>"), []byte("</title><link rel=\"icon\" href=\"/icone.png\">"), 1))
	})
	m.HandleFunc("/f/", func(w http.ResponseWriter, r *http.Request) {
		b, err := fichiers.ReadFile("page/f/" + filepath.Base(r.URL.Path))
		if err != nil {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "font/woff2")
		w.Header().Set("Cache-Control", "max-age=86400")
		w.Write(b)
	})
	m.HandleFunc("/icone.png", func(w http.ResponseWriter, r *http.Request) {
		b, _ := fichiers.ReadFile("page/icone.png")
		w.Header().Set("Content-Type", "image/png")
		w.Write(b)
	})
	corps := func(w http.ResponseWriter, r *http.Request) []byte {
		if r.Method != "POST" || !ok(r) || !strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") {
			w.WriteHeader(403)
			return nil
		}
		b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 8<<20))
		if err != nil {
			return nil
		}
		return b
	}
	m.HandleFunc("/api", func(w http.ResponseWriter, r *http.Request) {
		b := corps(w, r)
		if b == nil {
			return
		}
		mu.Lock()
		vuA = time.Now()
		mu.Unlock()
		j := joueur()
		if j == nil {
			io.WriteString(w, "!aucun")
			return
		}
		var o map[string]any
		if json.Unmarshal(b, &o) != nil {
			w.WriteHeader(400)
			return
		}
		o["d"] = j.DJ
		b, _ = json.Marshal(o)
		t := 45 * time.Second
		if o["c"] == "etat" {
			t = 8 * time.Second
		}
		s, err := poste(j.H, b, t)
		if err != nil {
			echec()
			io.WriteString(w, raison(err))
			return
		}
		mu.Lock()
		rates = 0
		mu.Unlock()
		w.Header().Set("Content-Type", "application/json")
		io.WriteString(w, s)
	})
	m.HandleFunc("/pc", func(w http.ResponseWriter, r *http.Request) {
		b := corps(w, r)
		if b == nil {
			return
		}
		x, err := cmdPC(b)
		o := map[string]any{"r": x}
		if err != nil {
			o = map[string]any{"e": err.Error()}
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(o)
	})
	m.HandleFunc("/ouvre", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == "POST" && r.Header.Get("X-Juke") == cle {
			go fenetre(fmt.Sprintf("http://%s/?k=%s", hote, cle))
			io.WriteString(w, "ok")
			return
		}
		w.WriteHeader(403)
	})
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != hote { // un site ne peut pas se faire passer pour nous
			w.WriteHeader(403)
			return
		}
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		m.ServeHTTP(w, r)
	})
}

func plusRecent(a, b string) bool {
	var x, y, p, q int
	fmt.Sscanf(a, "%d.%d", &x, &y)
	fmt.Sscanf(b, "%d.%d", &p, &q)
	return x > p || (x == p && y > q)
}

func suitMaj() {
	c := http.Client{Timeout: 10 * time.Second}
	for {
		if r, err := c.Get(urlVersion); err == nil {
			var o struct{ V string }
			if r.StatusCode == 200 && json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&o) == nil && regexp.MustCompile(`^\d+\.\d+$`).MatchString(o.V) && plusRecent(o.V, version) {
				mu.Lock()
				majDit = o.V
				mu.Unlock()
			}
			r.Body.Close()
		}
		time.Sleep(6 * time.Hour)
	}
}

func main() {
	charge()
	type Instance struct {
		Port int    `json:"port"`
		Cle  string `json:"cle"`
	}
	// Déjà ouvert ? On remet sa fenêtre devant.
	var av Instance
	if b, err := os.ReadFile(filepath.Join(dossier, "instance.json")); err == nil && json.Unmarshal(b, &av) == nil {
		r, _ := http.NewRequest("POST", fmt.Sprintf("http://127.0.0.1:%d/ouvre", av.Port), nil)
		r.Header.Set("X-Juke", av.Cle)
		c := http.Client{Timeout: 2 * time.Second, Transport: &http.Transport{Proxy: nil}}
		if x, err := c.Do(r); err == nil {
			x.Body.Close()
			if x.StatusCode == 200 {
				return
			}
		}
	}
	var l net.Listener
	var err error
	port := 8772
	for ; port < 8780; port++ {
		if l, err = net.Listen("tcp4", fmt.Sprintf("127.0.0.1:%d", port)); err == nil {
			break
		}
	}
	if err != nil {
		os.Exit(1)
	}
	cle := hasard(20)
	ecrit("instance.json", Instance{port, cle})
	defer os.Remove(filepath.Join(dossier, "instance.json"))
	go http.Serve(l, serveurPage(cle, port))
	go suitMaj()
	u := fmt.Sprintf("http://127.0.0.1:%d/?k=%s", port, cle)
	if essai {
		fmt.Println(u)
		select {}
	}
	debut := time.Now()
	fenetre(u) // rend la main à la fermeture de la fenêtre
	if time.Since(debut) > 15*time.Second {
		return
	}
	for { // la fenêtre vit dans un Edge déjà ouvert : on reste tant que la page donne signe de vie
		time.Sleep(10 * time.Second)
		mu.Lock()
		vieux := time.Since(vuA) > 3*time.Minute
		mu.Unlock()
		if vieux {
			return
		}
	}
}
