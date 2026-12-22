# QPlayTV

Application IPTV gratuite pour TV Samsung (Tizen), cliente du serveur Xtream Codes
de l'utilisateur. Tout le contexte appris (store Samsung,
certificats, sideload, protocole, choix de code, points à vérifier) est dans `NOTES.md` :
le lire avant de travailler, et le tenir à jour.

## Exigences

### Obligatoire : zapping rapide

Le changement de chaîne rapide et la bascule rapide entre contenus sont le critère
numéro un. Une solution qui zappe lentement est refusée, même si elle est plus simple
ou plus complète par ailleurs.

Conséquences :

- Lecture directe du flux par le lecteur de la TV (AVPlay). Pas de transcodage, pas de
  serveur intermédiaire qui sonde ou remuxe le flux avant de le servir.
- Jellyfin est écarté pour la TV en direct : il sonde chaque flux, le zapping prend
  plusieurs secondes.
- Tout changement dans le lecteur, la liste des chaînes ou le chargement des données se
  juge d'abord sur le délai entre l'appui sur la touche et l'image.
- Usage attendu par l'utilisateur : depuis le plein écran, Retour ramène à la liste des
  chaînes, puis haut/bas passe d'une chaîne à l'autre avec un aperçu vidéo de la chaîne
  survolée. CH+/CH- en plein écran existe mais n'est pas indispensable.
- L'aperçu et le plein écran partagent un seul flux (`setRect`, `setCallbacks` dans
  `app/js/player.js`) : OK et Retour ne rouvrent jamais le flux. Ne pas casser ça.
- Ne rien ajouter sur le chemin du zapping (requête réseau bloquante, animation,
  rechargement de liste). L'EPG et les images se chargent après, sans bloquer.
- État actuel : l'aperçu attend 300 ms (`PV_DELAY`) et `plZap` 400 ms après le dernier
  appui avant d'ouvrir le flux, pour n'ouvrir qu'une connexion quand on enchaîne les
  appuis. Ces délais sont des réglages à mesurer sur une vraie TV, pas des valeurs
  validées.
- Le délai réel de zapping n'a jamais été mesuré sur une TV. C'est la première chose à
  mesurer lors du premier essai réel.

### Autres exigences

- Application légère : démarrage rapide, tout le catalogue visible vite, pas de
  bibliothèque ni d'écran intermédiaire inutile. EPG et direct corrects, sans viser un
  guide complet.
- Entièrement gratuit : pas de licence, pas d'activation par adresse MAC, aucun service
  tiers par lequel passe la playlist.
- Aucun compte à créer pour utiliser l'application : ni compte d'éditeur, ni compte de
  service tiers. Les seuls identifiants sont ceux du serveur Xtream de l'utilisateur,
  et ils peuvent être préremplis dans `app/js/defaults.js` pour que la famille n'ait
  rien à saisir. Stremio est écarté pour cette raison (compte Stremio). Seule exception
  connue : le compte Samsung gratuit nécessaire côté PC pour signer le paquet, utilisé
  par l'utilisateur seul, jamais sur la TV.
- Toutes les TV Samsung de la famille (maison, mère, beau-père), donc Tizen 2015 à
  aujourd'hui. Modèles et années pas encore connus.
- Protocole Xtream Codes tel que servi par le serveur de l'utilisateur. Un autre protocole est
  acceptable si l'utilisateur peut le coder côté serveur et si le zapping reste rapide.
- Parcourir la bibliothèque de la maison : TV en direct, films, séries.

## Contraintes techniques

- JavaScript ES5 uniquement, aucune dépendance à l'exécution (moteur WebKit des TV
  2015-2016).
- Pas de flexbox, grid ni variables CSS. Mise en page absolue en 1920x1080, mise à
  l'échelle par `transform: scale()`.
- Listes longues : grille virtuelle (`VGrid`), jamais des milliers de noeuds DOM.
- Distribution par sideload (mode développeur + certificat Samsung). Le store Samsung
  n'est pas une voie réaliste, voir `NOTES.md`.

## Commandes

- `npm run dev` : faux serveur Xtream + application sur `http://localhost:8090`
  (compte `test` / `test`). Le flux servi est `tools/sample.mp4` ; `--video <fichier.mp4>` en donne un autre.
- `npm test` : test de bout en bout dans Chrome sans fenêtre. Le faux serveur doit déjà
  tourner sur le port 8090.
- `npm run es5` : vérifie que le code de `app/js` est de l'ES5 valide.
- `.\build.ps1` : construit `dist\QPlayTV.wgt`, non signé.
- Version : un seul numéro, écrit par `node tools/set-version.js X.Y.Z` dans `app/js/version.js`
  (`QP.version`, affiché dans l'interface), `app/config.xml`, `app/appinfo.json` et `package.json`. Ne pas
  le modifier à la main ni l'augmenter à chaque changement : il vient du tag git.
- CI : `.github/workflows/ci.yml`. À chaque push : ES5, test de bout en bout, paquets Samsung et LG.
  Sur un tag `vX.Y.Z` : version tirée du tag, puis release GitHub avec les deux paquets. Publier une
  version = `git tag vX.Y.Z` puis `git push origin vX.Y.Z`, seulement quand l'utilisateur le demande.
- `npm run build:lg` : construit le paquet LG `.ipk` dans `dist` avec `ares-package` (téléchargé depuis npm).
  Jamais lancé jusqu'ici.

## Organisation

- `app/` : l'application Tizen (`config.xml`, `index.html`, `css/app.css`,
  `js/defaults.js`, `js/core.js`, `js/i18n.js`, `js/icons.js`, `js/platform/*.js`, `js/player.js`,
  `js/app.js`).
- Tout ce qui dépend de l'appareil (touches de télécommande, quitter, infos appareil, moteur de lecture)
  est dans `app/js/platform/` : une classe par appareil (`tizen.js` Samsung, `webos.js` LG, `browser.js` PC),
  qui hérite de `QP.Platform`. `app.js` et `player.js` ne nomment aucune marque : pas de `window.tizen` ni
  de `webapis` en dehors de `platform/tizen.js`. Seul Samsung est la cible ; `webos.js` n'a jamais tourné
  sur une TV.
- Tout texte affiché passe par `QP.t('clé')` et existe en français et en anglais dans
  `app/js/i18n.js`. Pas de texte en dur dans les écrans.
- Les écrans ne connaissent que `QP.api` : la même interface sert l'API Xtream et les
  fichiers M3U. Une nouvelle source de contenu s'ajoute dans `app/js/core.js`.
- `tools/` : faux serveur et test de bout en bout.
- `NOTES.md` : base de connaissances du projet.
- `README.md` : en anglais, pour le dépôt GitHub. Installation Samsung et LG. Le tenir à jour quand une
  étape d'installation change.

## Règles

- Après chaque changement terminé et vérifié (`npm run es5`, `npm test`) : commit puis push sur
  `origin` (`https://github.com/o0Zz/QPlayTV.git`, branche `main`), sans attendre qu'on le demande.
  Demandé par l'utilisateur le 21/12/2026. Avant chaque commit, vérifier qu'aucun identifiant n'est parti
  dans les fichiers, en particulier `app/js/defaults.js`.
- Ne jamais écrire d'identifiants, de clés ni d'URL de fournisseur dans le dépôt, ni dans
  un log ou un message d'erreur.
- Ne rien modifier en dehors de ce dépôt sans demande explicite, en particulier le projet du serveur
  Xtream Codes de l'utilisateur.
- Ne pas lire les fichiers de configuration réels de l'utilisateur (`config\*.yaml`,
  `.env`). Utiliser le faux serveur pour les essais.

## État

- Testé seulement dans Chrome contre le faux serveur.
- Jamais installé sur une vraie TV, jamais essayé contre le vrai serveur, paquet non
  signé. Tizen Studio n'est pas installé sur le PC.
