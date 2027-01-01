# Le Juke

Le jukebox de la soirée, pour tablette Android. Les invités cherchent, proposent et votent ; l'admin garde la main sur les créneaux, les priorités et les interdits.

## Installer

**[Télécharger l'appli](https://github.com/WaltXplorer/le-juke/raw/main/Le-Juke.apk)**

1. Installe `Le-Juke.apk` sur la tablette (Android 8 ou plus), avec les applis Spotify et Deezer connectées à vos comptes.
2. Sur [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard), avec le compte Premium, crée une app : coche « Web API » et mets `lejuke://callback` dans « Redirect URIs ».
3. Ouvre Le Juke et suis les étapes de l'accueil : Spotify, Deezer, playlist, code admin.

## Mettre à jour

Réglages, « Mise à jour » : l'appli compare sa version à `version.json` et propose le téléchargement. Pour publier une version, change ensemble `version.json` et `android/projet/apktool.yml`.

## L'admin

Le lecteur est en bas : précédent, lecture, suivant, position, volume et sortie du son. Un appui sur un morceau le lance ; un appui sur une playlist l'ouvre. Le mode simple montre l'essentiel ; le mode avancé (dans Réglages) ajoute les horaires, les règles et les réglages fins.

## Ne jamais couper

- Une notification garde la lecture active quand on quitte l'écran, avec précédent, pause et suivant. Dans Réglages, « Ne jamais couper », autorise l'appli à rester active.
- Si Internet coupe, une musique de secours prend le relais à la fin du morceau : des fichiers de la tablette (le plus sûr), ou une playlist téléchargée dans Spotify (à essayer avant). Spotify reprend seul au retour de la connexion.

## Plusieurs appareils

Une tablette joue la musique. Touche « Relier un téléphone », à l'accueil ou dans l'admin. Les autres, sur le même Wi-Fi, ouvrent l'appli et choisissent « Il commande une autre tablette », ou scannent le QR code dans un navigateur (iPhone et ordinateur compris). Les invités cherchent, proposent et votent ; l'admin demande le code.

La musique sort de la tablette, ou d'un autre appareil Spotify : le nom de l'appareil, en bas à droite du lecteur.

Le Wi-Fi doit laisser les appareils se voir : les réseaux « invité » le bloquent souvent. Les échanges ne sont pas chiffrés, réserve ça à un Wi-Fi de confiance.

## Revenir à une version précédente

[Le-Juke-5.2.apk](https://github.com/WaltXplorer/le-juke/raw/main/versions/Le-Juke-5.2.apk) ou [Le-Juke-3.3.apk](https://github.com/WaltXplorer/le-juke/raw/main/versions/Le-Juke-3.3.apk). Android oblige à désinstaller la version récente avant, ce qui efface les réglages.

## Spotify ou Deezer ?

La recherche interroge les deux catalogues et réunit les doublons. Spotify joue en premier, car il se commande sans quitter l'appli. Un morceau absent de Spotify part dans l'appli Deezer, puis Le Juke revient au premier plan.

## Le code

- `web/moteur.js` : lecture, programmation, recherche. `web/reseau.js` : les commandes et la liaison entre appareils. `web/secours.js` : annulation, vote pour passer, ambiances, musique de secours, arrière-plan. `web/vue.js` et `web/vue.css.html` : les écrans. `web/assemble.py` réunit tout dans `web/index.html`. `web/test.py` : les tests.
- `android/src` : l'enveloppe Android. `android/stubs` : signatures Android, pour compiler sans le SDK.
- `android/essai/Banc.java` : le vrai serveur de l'appli, lancé sur ordinateur pour les tests (demande un JDK).
- `android/fabrique.sh` : fabrique l'APK signé.

La clé de signature `android/cle.jks` et son mot de passe `cle.pass` restent hors du dépôt. Sans eux, impossible de mettre à jour l'appli déjà installée.
