# Le Juke

Le jukebox de la soirée, pour tablette Android. Les invités cherchent, proposent et votent ; l'admin garde la main sur les créneaux, les priorités et les interdits.

## Installer

**[Télécharger l'appli](https://github.com/WaltXplorer/le-juke/releases/latest/download/Le-Juke.apk)**

1. Installe `Le-Juke.apk` sur la tablette (Android 8 ou plus), avec les applis Spotify et Deezer connectées à vos comptes.
2. Sur [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard), avec le compte Premium, crée une app : coche « Web API » et mets `lejuke://callback` dans « Redirect URIs ».
3. Ouvre Le Juke et suis les étapes de l'accueil : Spotify, Deezer, playlist, code admin.

## Spotify ou Deezer ?

La recherche interroge les deux catalogues et réunit les doublons. Spotify joue en premier, car il se commande sans quitter l'appli. Un morceau absent de Spotify part dans l'appli Deezer, puis Le Juke revient au premier plan.

## Le code

- `web/moteur.js` : lecture, programmation, recherche. `web/vue.js` et `web/vue.css.html` : les écrans. `web/assemble.py` réunit tout dans `web/index.html`. `web/test.py` : les tests.
- `android/src` : l'enveloppe Android. `android/stubs` : signatures Android, pour compiler sans le SDK.
- `android/fabrique.sh` : fabrique l'APK signé.

La clé de signature `android/cle.jks` et son mot de passe `cle.pass` restent hors du dépôt. Sans eux, impossible de mettre à jour l'appli déjà installée.
