# Le Juke

Le jukebox de la soirée, pour tablette Android. Les invités cherchent, proposent et votent ; l'admin garde la main sur les créneaux, les priorités et les interdits.

## Installer

1. **La tablette des invités** (Android 8 ou plus) : installe [Le-Juke.apk](https://github.com/WaltXplorer/le-juke/raw/main/Le-Juke.apk), avec les applis Spotify et Deezer connectées à tes comptes. Elle affiche un code à 6 chiffres.
2. **Le PC** (Windows 10 ou 11) : installe [Le-Juke-PC.exe](https://github.com/WaltXplorer/le-juke/raw/main/Le-Juke-PC.exe). Il trouve la tablette sur le Wi-Fi et demande son code, puis te guide : Spotify, playlists, enceinte.
3. **Le Stream Deck** (facultatif, logiciel Stream Deck 7.1 ou plus) : sur le PC, Réglages, « Installer l'extension ». Pose l'action « Le Juke, 6 touches » sur chacune des six touches.

Pour Spotify, il faut une app sur [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard), créée avec le compte Premium : coche « Web API » et mets `lejuke://callback` dans « Redirect URIs ».

Sans PC, touche « Continuer sans PC » sur la tablette.

## Mettre à jour

Réglages, « Mise à jour » : l'appli compare sa version à `version.json` et propose le téléchargement. Le PC prévient aussi. Pour publier une version, change ensemble `version.json` et `android/projet/apktool.yml`.

## L'admin

Le lecteur est en bas : précédent, lecture, suivant, position, volume et sortie du son. Un appui sur un morceau le lance ; un appui sur une playlist l'ouvre. Le mode simple montre l'essentiel ; le mode avancé (dans Réglages) ajoute les horaires, les règles et les réglages fins.

## Ne jamais couper

- Une notification garde la lecture active quand on quitte l'écran, avec précédent, pause et suivant. Dans Réglages, « Ne jamais couper », autorise l'appli à rester active.
- Si Internet coupe, une musique de secours prend le relais à la fin du morceau : des fichiers de la tablette (le plus sûr), ou une playlist téléchargée dans Spotify (à essayer avant). Spotify reprend seul au retour de la connexion.

## Le fondu enchaîné

C'est Spotify qui superpose la fin d'un morceau et le début du suivant. Aucune commande ne permet de l'activer à distance : sur la tablette, dans Spotify, touche ta photo de profil, « Paramètres et confidentialité », « Lecture », puis règle « Fondu enchaîné ». Le Juke envoie le morceau suivant à l'avance, mesure l'enchaînement et affiche dans Réglages s'il est actif. Spotify ne mélange pas quand on passe un morceau à la main, et le passage de Spotify à Deezer se fait par une baisse du son.

## Plusieurs appareils

Le PC met la soirée en place et associe les appareils, par code ou par QR code. Chacun n'a qu'un rôle :

- **Tablette des invités** : elle joue la musique, et son admin demande le code.
- **Admin** : télécommande complète, sans écran invité.
- **Admin et invité** : le code est redemandé dès qu'on quitte l'admin.
- **PC** : admin seulement. Il n'émet jamais de son.

Dès qu'un appareil est associé, les inconnus sont refusés. La lecture tourne sur la tablette : elle continue si le PC s'éteint. Le son sort d'un appareil Android, en Bluetooth par exemple.

Le Wi-Fi doit laisser les appareils se voir : les réseaux « invité » le bloquent souvent. Les échanges ne sont pas chiffrés, réserve ça à un Wi-Fi de confiance.

## Le Stream Deck

Accueil : suggestion, lecture, suivant, volume moins, volume plus, « Plus ». Sur la suggestion, un appui accepte et un appui long refuse. « Plus » mène à précédent, couper le son, annuler, ambiances et playlists. Chaque touche existe aussi seule, pour composer ta propre page.

L'action « Un morceau » lance une chanson choisie d'avance : un appui la joue tout de suite, un appui long la fait passer juste après.

## Revenir à une version précédente

[Le-Juke-6.1.apk](https://github.com/WaltXplorer/le-juke/raw/main/versions/Le-Juke-6.1.apk) ou [Le-Juke-3.3.apk](https://github.com/WaltXplorer/le-juke/raw/main/versions/Le-Juke-3.3.apk). Android oblige à désinstaller la version récente avant, ce qui efface les réglages.

## Spotify ou Deezer ?

La recherche interroge les deux catalogues et réunit les doublons. Spotify joue en premier, car il se commande sans quitter l'appli. Un morceau absent de Spotify part dans l'appli Deezer, puis Le Juke revient au premier plan.

## Le code

- `web/moteur.js` : lecture, programmation, recherche. `web/reseau.js` : les commandes et la liaison entre appareils. `web/secours.js` : annulation, vote pour passer, ambiances, musique de secours, arrière-plan. `web/assoc.js` : les rôles et l'association. `web/vue.js` et `web/vue.css.html` : les écrans. `web/pc.js` : les écrans du PC. `web/depart.js` : le démarrage. `web/assemble.py` réunit tout dans `web/index.html`. `web/test.py` et `web/test_pc.py` : les tests.
- `android/src` : l'enveloppe Android. `android/stubs` : signatures Android, pour compiler sans le SDK.
- `android/essai/Banc.java` : le vrai serveur de l'appli, lancé sur ordinateur pour les tests (demande un JDK).
- `android/fabrique.sh` : fabrique l'APK signé.
- `pc/main.go` : le programme Windows, sans dépendance. `pc/construit.sh` : fabrique l'installeur.
- `deck/src/plugin.js` : l'extension Stream Deck. `deck/construit.sh` : la fabrique. `deck/essai.mjs` : un faux logiciel Stream Deck pour les tests.

La clé de signature `android/cle.jks` et son mot de passe `cle.pass` restent hors du dépôt. Sans eux, impossible de mettre à jour l'appli déjà installée.
