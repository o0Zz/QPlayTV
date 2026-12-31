# QPlayTV

Lecteur IPTV gratuit pour TV Samsung (Tizen), brouillon pour LG (webOS). Client d'un serveur
Xtream Codes ou d'un lien M3U. Dépôt public : `https://github.com/o0Zz/QPlayTV`.

Lire avant de travailler, et tenir à jour (en anglais) : `docs/architecture.md`, `docs/samsung.md`,
`docs/lg.md`, `docs/android.md`, `docs/protocol.md`. `README.md` : présentation et installation, en anglais.

## Exigences

1. **Zapping rapide, critère numéro un.** Une solution qui zappe lentement est refusée.
   - Lecture directe par le lecteur de la TV. Pas de transcodage ni de serveur intermédiaire.
   - Usage attendu : depuis le plein écran, Retour ramène à la liste, haut/bas change de chaîne
     avec aperçu vidéo. CH+/CH- existe, pas indispensable.
   - L'aperçu et le plein écran partagent un seul flux (`setRect`, `setCallbacks` dans
     `app/js/player.js`) : OK et Retour ne rouvrent jamais le flux. Ne pas casser ça.
   - Rien de bloquant sur le chemin du zapping. EPG et images se chargent après.
   - `PV_DELAY` (300 ms) et le délai de `plZap` (400 ms) sont des réglages jamais mesurés sur une TV.
2. Léger : démarrage rapide, catalogue visible vite, aucun écran intermédiaire inutile.
3. Gratuit : pas de licence, pas d'adresse MAC, aucun service tiers par lequel passe la playlist.
4. Aucun compte à créer dans l'application. Seuls identifiants : ceux du serveur de l'utilisateur,
   préremplissables dans `app/js/defaults.js`.
5. Toutes les TV Samsung depuis 2015. LG en second.

## Contraintes techniques

- JavaScript ES5, aucune dépendance à l'exécution, sauf hls.js (`app/lib/`), chargé à la demande par le
  lecteur « QPlay » (`app/js/platform/engine-hls.js`) et par lui seul. Pas de flexbox, grid ni variables CSS : mise en
  page absolue en 1920x1080, mise à l'échelle par `transform: scale()`.
- Jamais d'attribut `style="..."` dans le HTML produit : une TV Samsung l'ignore. Classes CSS, ou
  `element.style` depuis le code.
- Listes longues : grille virtuelle (`VGrid`).
- Tout texte affiché passe par `QP.t('clé')`. Un fichier par langue dans `app/js/lang/`, mêmes clés partout :
  une clé ajoutée ou retirée l'est dans tous les fichiers (`npm test` le vérifie).
- Un fichier par écran dans `app/js/screens/`. Un écran se construit avec les composants de
  `app/js/components/` (`Button`, `Bar`, `Row`, `Header`, `Field`, `Menu`, `Legend`, `VGrid`, `ActionList`, `NumEntry`, boîtes de `dialog.js`),
  tous dans `QP.ui` : pas de bouton, de ligne de liste, de champ ni de titre écrit à la main dans un écran, et un
  seul style de curseur (règle commune en tête de `app/css/app.css`). Le reste du partagé : `app/js/ui.js`.
  Un nouveau fichier s'ajoute aussi dans `app/index.html`.
- La souris : chaque composant écoute ses propres clics (`UI.onClick`, `UI.onWheel` de `app/js/pointer.js`), y place
  son curseur et prévient l'écran par son option `onPick` ; l'écran y lance l'action que OK lance au même endroit,
  écrite une seule fois. Jamais d'écouteur de clic posé à la main dans un écran sur un élément d'un composant.
  Une touche dessinée à l'écran porte `data-k`. Rien de tout cela ne s'exécute sur une TV sans pointeur.
- Les écrans ne connaissent que `QP.api` (`app/js/api.js`). Derrière, une source par type de playlist
  (`app/js/sources/xtream.js`, `m3u.js`), même interface : jamais de test du type hors de ces fichiers.
- Un choix gardé de l'utilisateur se déclare dans `app/js/prefs.js` (`QP.prefs`), pas avec `QP.store`.
- Ce qu'un utilisateur laisse derrière lui (reprises, favoris, vus, dernière chaîne, goûts) passe par
  `app/js/userdata.js` ou `taste.js`, rangé par profil et par playlist (`QP.userdata.setScope`). Playlists et
  réglages sont communs aux profils.
- Rien de propre à une marque hors de `app/js/platform/` (`tizen.js`, `webos.js`, `android.js`,
  `browser.js`) et de `android/` (coquille Android : WebView + lecteur ExoPlayer, Java).

## Commandes

- `npm run dev` : faux serveur Xtream + application sur `http://localhost:8090` (`test` / `test`).
- `npm run unit` : tests unitaires des sources (`xtream.js`, `m3u.js`), sans navigateur ni serveur, 1 s.
  Un changement dans `app/js/sources/` s'accompagne de son test dans `tools/unit.js`.
- `npm test` : tests unitaires, puis test de bout en bout, Chrome sans fenêtre, environ 1 min. Le faux serveur doit tourner.
  Le lancer une seule fois, à la fin d'un changement ; pour un contrôle visuel, une capture d'un seul
  écran suffit. `E2E_SHOTS=1` garde les captures dans `dist\e2e`.
- `npm run es5` : vérifie que `app/js` est de l'ES5 valide.
- `.\build.ps1` : paquet Samsung `dist\QPlayTV.wgt`, non signé. `npm run build:lg` : paquet LG.
  Android : `gradle -p android assembleRelease` (Gradle 8.9, SDK Android).
- `docker build -t qplaytv .` : image pour navigateur PC (`Dockerfile`, `docker/nginx.conf` : `app/` servi par
  nginx, rien d'autre). La CI la pousse sur `ghcr.io` : `edge` depuis `main`, `X.Y.Z` et `latest` sur un tag.
- Version : rien à modifier ni à committer, poser le tag `vX.Y.Z` suffit. `tools/stamp.js` (lancé par chaque
  construction) lit le dernier tag pour l'interface, `build.ps1` le met dans le paquet Samsung, la CI lance
  `node tools/set-version.js` pour LG et Android. Dans git, `config.xml`, `appinfo.json` et `package.json`
  restent à `0.0.0`. La CI (`.github/workflows/ci.yml`) publie une release sur un tag `vX.Y.Z`.

## Règles

- Après chaque changement terminé et vérifié (`npm run es5`, `npm test`) : commit puis push sur
  `origin main`, sans attendre qu'on le demande.
- Poser un tag (donc publier une release) seulement quand l'utilisateur le demande.
- Jamais d'identifiants, de clés ni d'URL de fournisseur dans le dépôt, un log ou un message
  d'erreur. Vérifier `app/js/defaults.js` avant chaque commit.
- Le dépôt est public : pas de nom de projet privé, de chemin local ni de détail personnel dans
  les fichiers.
- Ne rien modifier en dehors de ce dépôt sans demande explicite. Ne pas lire les fichiers de
  configuration réels de l'utilisateur (`config\*.yaml`, `.env`) : utiliser le faux serveur.

## État

Installé sur une TV Samsung (interface 2024) par l'utilisateur, contre son vrai serveur : débogage en
cours, constats dans `docs/samsung.md`. Android : lancé sur un Fire TV Stick (version 1.3.0, voir `docs/android.md`),
jamais sur Android TV. Jamais lancé sur LG.
