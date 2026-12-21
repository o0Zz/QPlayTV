# QPlayTV — notes de projet

Lecteur IPTV gratuit pour TV Samsung (Tizen), client du protocole Xtream Codes servi par
`C:\dev\ozxtreamcodeserver`. Ce fichier rassemble tout ce qui a été appris et décidé, pour reprendre plus tard.

État au 21/12/2026 : l'application est écrite et testée dans Chrome contre un faux serveur. Elle n'a
**jamais tourné sur une vraie TV** et n'a pas été essayée contre le vrai `ozxtreamcodeserver`. Le paquet
`dist\QPlayTV.wgt` est construit mais **non signé**.

Légende des sources : **[doc]** documentation Samsung, **[communauté]** forums et dépôts GitHub (non vérifié),
**[testé]** vérifié ici.

---

## 1. Comment marchent les applications Samsung TV

### Plateformes

- 2015 et après : **Tizen**. Les applications sont des pages web (HTML/CSS/JS) empaquetées dans un `.wgt`
  (un zip avec un `config.xml` et des signatures). Samsung ne prend pas d'application native sur TV [doc].
- Avant 2015 : **Orsay**, autre plateforme, incompatible. Non visée par ce projet.

Moteur web selon l'année du modèle [doc, page « Web Engine Specifications »] :

| Année | Tizen | Moteur |
|---|---|---|
| 2015 | 2.3 | WebKit |
| 2016 | 2.4 | WebKit r152340 |
| 2017 | 3.0 | Chromium 47 |
| 2018 | 4.0 | Chromium 56 |
| 2019 | 5.0 | Chromium 63 |
| 2020 | 5.5 | Chromium 69 |
| 2021 | 6.0 | Chromium 76 |
| 2022 | 6.5 | Chromium 85 |
| 2023 | 7.0 | Chromium 94 |
| 2024 | 8.0 | Chromium 108 |
| 2025 | 9.0 | non trouvé |
| 2026 | 10.0 | non trouvé |

Conséquence : pour couvrir toutes les TV, le code doit être en **ES5** et le CSS sans grid, sans variables,
sans `gap`. C'est le choix fait ici (voir section 4).

### Le store (Smart Hub) et pourquoi il diffère d'une TV à l'autre

Ce qu'une TV affiche dans le store dépend de trois choses :

1. **Le pays** de la TV (région du Smart Hub). Chaque application est publiée pays par pays.
2. **L'année / le groupe de modèles**. Le Seller Office calcule les groupes de modèles compatibles à partir
   du `config.xml` et de la version de Tizen, et le vendeur choisit lesquels il vise [doc].
3. **Les retraits**. Les lecteurs IPTV sont régulièrement retirés du store dans certaines régions [communauté].

Trois TV de trois années différentes montrent donc trois catalogues différents, même dans le même pays.

### Publier sur le store : gratuit ou payant ?

- L'inscription au **Samsung TV Seller Office** ne mentionne aucun frais dans la documentation trouvée.
- Un nouveau compte est **« Public Seller » : publication aux États-Unis uniquement** [doc].
- Pour publier ailleurs (France comprise) il faut devenir **« Partner Seller »** : contrat hors ligne signé
  avec Samsung (siège ou filiale locale), puis demande dans le Seller Office [doc].
- Chaque version passe une vérification Samsung sur de vraies TV (compter quelques semaines) [doc + guides tiers].

Conclusion : le store n'est pas une voie réaliste pour un particulier en France. Rien à payer à Samsung,
mais la porte est fermée sans contrat.

### Pourquoi Set IPTV, IBO Player et les autres sont payants

Ce n'est pas Samsung qui fait payer, c'est l'éditeur. Le modèle est toujours le même [communauté] :

- L'application affiche l'**adresse MAC** de la TV (parfois une « device key »).
- On va sur le site de l'éditeur, on saisit la MAC, puis on y colle sa playlist ou ses identifiants Xtream.
  **La playlist transite donc par les serveurs de l'éditeur**, qui la pousse à la TV.
- Essai gratuit de quelques jours, puis licence à payer **par TV** (par MAC), de l'ordre de quelques euros
  à vie selon les sources. La licence ne suit pas si on change de TV.

QPlayTV n'a rien de tout ça : pas de serveur tiers, pas de licence, l'adresse du serveur est saisie sur la TV
ou embarquée dans le paquet.

### Installer sans le store (sideload) — la voie retenue

Samsung prévoit un **mode développeur** sur toutes les TV Tizen [doc] :

1. Sur la TV : Apps, taper `12345` sur la télécommande, « Developer mode » sur On, saisir l'IP du PC,
   puis redémarrer la TV.
2. Sur le PC : Tizen Studio (ou l'extension VS Code) avec les paquets « TV Extensions » et
   « Samsung Certificate Extension ». Device Manager, ajouter la TV (son IP, port 26101).
3. Créer un **certificat Samsung** dans le Certificate Manager : certificat auteur (connexion avec un compte
   Samsung, gratuit) puis certificat distributeur, privilège « Public », qui contient le **DUID** de chaque
   TV autorisée. Un même certificat distributeur peut lister plusieurs DUID.
4. Signer et installer.

Commandes prévues (documentation Samsung, **pas encore essayées ici**) :

```
sdb connect <ip-tv>
tizen package -t wgt -s <profil-de-certificat> -o dist -- app
tizen install -n QPlayTV.wgt -s <ip-tv>:26101 -- dist
```

Contraintes connues :

- Le PC doit être **sur le même réseau que la TV** au moment de l'installation, et la TV n'accepte que l'IP
  saisie à l'étape 1. Pour la TV d'une autre maison : y aller une fois avec un portable (ou passer par un VPN).
- Il faut le **DUID de chaque TV** pour faire le certificat. Tizen Studio le lit tout seul quand la TV est
  connectée. QPlayTV l'affiche aussi dans Réglages, une fois installée.
- **Durée du certificat distributeur : environ un an** [communauté]. Un certificat expiré bloque
  l'installation. On ne sait pas si une application déjà installée continue de se lancer après expiration.
  Prévoir de re-signer et réinstaller une fois par an.
- Une **mise à jour majeure du firmware** peut effacer les applications installées en mode développeur
  [communauté].
- Les versions de Samsung Certificate Extension antérieures à 2.0.73 ne peuvent plus créer de certificat
  depuis septembre 2025 [communauté, d'après une page Samsung].
- L'autorité « Tizen Developers CA » (certificats Tizen génériques, pas les certificats Samsung) expire le
  **01/01/2027** [communauté, Samsung/Tizen.Issues #126]. Pour une TV il faut de toute façon un certificat
  **Samsung**, donc a priori non concerné, mais à surveiller si une installation échoue début 2027.

Outils qui automatisent certificat + installation d'un `.wgt` quelconque [communauté, non essayés] :
**Apps2Samsung** (ex Samsung-Jellyfin-Installer) et **TizenBrew** (Tizen 3.0 / 2017 minimum, problèmes
signalés sur Tizen 8+).

### Pistes pour ne pas refaire le tour des maisons à chaque mise à jour

Non fait, à envisager : réduire le `.wgt` à un **chargeur** qui ouvre l'interface hébergée sur le serveur de
la maison (par exemple servie par `ozxtreamcodeserver` ou un nginx à côté). Les corrections se déploient alors
côté serveur, sans toucher aux TV. Le certificat annuel reste à refaire.

---

## 1 bis. TV LG (webOS) — brouillon, jamais essayé sur une TV

Demande de l'utilisateur (21/12/2026) : un voisin a une TV LG et le même problème d'applications payantes.

- Paquet : `app/appinfo.json` (id `com.qplaytv.app`) + `npm run build:lg`, qui lance `ares-package` de
  `@webos-tools/cli` (téléchargé depuis npm) et écrit un `.ipk` dans `dist`. **Commande jamais lancée ici.**
  Le même dossier `app/` sert aux deux marques : LG ignore `config.xml`, Samsung ignore `appinfo.json`.
  Tenir la version égale dans `config.xml`, `appinfo.json`, `package.json` et `app.js` (le test le vérifie
  pour les deux premiers).
- Installation : application « Developer Mode » du LG Content Store, compte développeur LG gratuit,
  puis `ares-setup-device`, `ares-novacom --getkey`, `ares-install`. Étapes dans `README.md`.
- **Session du mode développeur : 50 heures d'après la documentation LG** ; à expiration la TV retire les
  applications installées ainsi. À prolonger dans l'application Developer Mode ou par `ares-extend-dev`.
  Des outils de la communauté automatisent le renouvellement (non essayés). C'est le point faible pour une
  TV chez quelqu'un d'autre. Autre voie : TV rootée + Homebrew Channel, hors périmètre.
- Lecture : pas d'équivalent d'AVPlay, tout passe par `<video>`. Format du direct par défaut `m3u8` sur LG
  (`liveFormat` de la plateforme) car LG documente HLS, pas le MPEG-TS brut. Le serveur de l'utilisateur
  annonce `m3u8` et `ts`. Pistes audio par `video.audioTracks` si la TV les donne, pas de sous-titres.
- `disableBackHistoryAPI: true` pour recevoir la touche Retour (code 461). Un fil du forum LG signale un
  souci de touche Retour sur des modèles 2022 avec ce réglage : à vérifier.
- Non vérifié : appels HTTP vers le serveur local depuis l'application (origine `file://`), déplacement de
  l'aperçu vidéo, délai de zapping, taille des icônes acceptée.

Sources : https://webostv.developer.lge.com/develop/tools/cli-dev-guide ,
https://webostv.developer.lge.com/develop/references/appinfo-json ,
https://webostv.developer.lge.com/develop/getting-started/developer-mode-app ,
https://webostv.developer.lge.com/develop/specifications/streaming-protocol-drm ,
https://webostv.developer.lge.com/develop/specifications/video-audio-50

---

## 2. Le protocole (ozxtreamcodeserver)

`C:\dev\ozxtreamcodeserver` agrège des sources (Xtream Codes, m3u, dossiers locaux) et les ressert par une API
compatible **Xtream Codes**, via la bibliothèque `xtreamcodeserver` (sous-module git, port 8081 par défaut).
Lu dans `xtreamcodeserver/xtreamcodeserver/server.py` et `httprequesthandler.py`.

Toutes les requêtes sont des `GET`. Identifiants en clair dans l'URL.

| Requête | Réponse |
|---|---|
| `/player_api.php?username=U&password=P` | `{user_info:{auth,status,max_connections,allowed_output_formats}, server_info}` |
| `…&action=get_live_categories` / `get_vod_categories` / `get_series_categories` | `[{category_id, category_name, parent_id}]` |
| `…&action=get_live_streams[&category_id=N]` | `[{num, name, stream_id, stream_icon, epg_channel_id, category_id}]` |
| `…&action=get_vod_streams[&category_id=N]` | `[{name, stream_id, stream_icon, rating, container_extension, category_id}]` |
| `…&action=get_series[&category_id=N]` | `[{name, series_id, cover, plot, genre, releaseDate, rating}]` |
| `…&action=get_vod_info&vod_id=N` | `{info:{plot, genre, cast, director, releasedate, rating, duration_secs, cover_big, backdrop_path:[url]}, movie_data:{container_extension}}` |
| `…&action=get_series_info&series_id=N` | `{seasons:[], info:{…}, episodes:{"1":[{id, episode_num, title, container_extension, info:{duration_secs}}]}}` |
| `…&action=get_short_epg&stream_id=N&limit=L` | `{epg_listings:[{title, description, start_timestamp, stop_timestamp}]}` — `title` et `description` en **base64** UTF-8 |
| `/live/U/P/<id>.ts` ou `.m3u8`, `/movie/U/P/<id>.<ext>`, `/series/U/P/<id>.<ext>` | le flux |
| `/get.php`, `/xmltv.php` | playlist m3u, EPG complet (non utilisés par QPlayTV) |

Particularités de ce serveur :

- `category_id=*` vaut « toutes les catégories ». QPlayTV omet simplement le paramètre, ce qui marche aussi sur
  un serveur Xtream standard.
- Le serveur ne regarde que le dernier segment du chemin (`<id>.<ext>`) et accepte `/U/P/id` comme
  `/xxx/U/P/id`.
- 401 si identifiants faux, **429** si l'IP est bloquée (10 échecs, 5 minutes par défaut) ou si
  `max_connections` du compte est atteint (5 par défaut).
- En-tête `access-control-allow-origin: *` quand `allow_all_origin` est vrai : nécessaire pour tester dans un
  navigateur.
- Entrée spéciale `TriggerStream` : un faux film dont l'ouverture déclenche le rafraîchissement de la
  bibliothèque. Elle apparaît comme un film normal dans QPlayTV.
- Limite connue du serveur : provider xtreamcode en `method: api` ne charge pas les séries.

---

## 3. Ce que fait l'application

- **Playlists** : plusieurs, de deux types, **Xtream Codes** (serveur, utilisateur, mot de passe) ou **lien
  M3U**. Au démarrage : aucune playlist, écran d'ajout ; une seule, ouverture directe ; plusieurs, écran de
  choix (la dernière utilisée est présélectionnée). Ajout, changement et suppression depuis Réglages.
  `app/js/defaults.js` permet d'en embarquer une dans le paquet pour éviter la saisie à la télécommande.
- **Accueil** : quatre tuiles TV / Films / Séries / Réglages. Retour depuis les catégories y ramène.
  Sous le logo : nom de la playlist et **date d'expiration** de l'abonnement (orange à moins de 30 jours,
  rouge si dépassée). À côté de l'heure : petit bouton rond **Actualiser le catalogue** (flèche haut).
  En bas : « QPlayTV v1.x.x · © année o0Zz · Tous droits réservés » (choix de l'utilisateur, après essai
  d'une barre puis d'une ligne en bas). Le bouton rouvre la playlist :
  nouvelles chaînes, nouveaux films, nouvelle date. Type et connexions retirés à la demande de l'utilisateur.
  Écran Playlists : OK ouvre, flèche droite vise la corbeille de la ligne, qui supprime après confirmation. Ces valeurs viennent de `user_info`
  (`exp_date`, `max_connections`, `active_cons`) ; une playlist M3U n'en a pas. La date est aussi dans
  Réglages et dans l'écran de choix des playlists (dernière valeur connue, mémorisée).
- **Deux langues**, français et anglais (Réglages, Langue). Au premier démarrage : français si la TV est en
  français, anglais sinon. Le choix est conservé, comme les autres réglages (`localStorage`).
- M3U : les `group-title` deviennent les catégories. Une adresse en `/movie/` ou une extension vidéo
  (mp4, mkv…) donne un film ; `/series/` ou un nom en « S01 E02 » donne un épisode, regroupé par série et
  par saison ; le reste est une chaîne. Pas de programme TV, pas de fiche de film (le fichier n'en contient
  pas).
- Sections **TV / Films / Séries / Réglages**, choisies sur l'accueil. Catégories à gauche, contenu à droite.
- TV : liste des chaînes avec **aperçu vidéo** de la chaîne survolée, programme en cours et suivants.
  OK passe ce même flux en plein écran sans le rouvrir. Retour revient à la liste, le flux continue dans la
  fenêtre d'aperçu : on passe d'une chaîne à l'autre avec haut/bas sans quitter la liste. Zapping aussi
  possible en plein écran (haut/bas, CH+/CH-).
- Films : affiches, note, fiche détaillée (synopsis, durée, genre, réalisateur, acteurs), reprise de lecture.
- Séries : saisons, épisodes, enchaînement automatique sur l'épisode suivant, reprise.
- Pseudo-catégories : **Rechercher…**, **Reprendre** (apparaît dès qu'une position est mémorisée), **Tout**.
- Lecteur : pause, avance et recul (10 s, accélère si on insiste), pistes audio, sous-titres intégrés,
  reconnexion automatique en direct (3 essais).
- Réglages : changer de compte, format du direct (MPEG-TS ou HLS), actualiser le catalogue, effacer les
  positions, quitter. Affiche modèle, firmware, version de Tizen et DUID.

### Télécommande

| Touche | Navigation | Lecture film / épisode | Lecture TV |
|---|---|---|---|
| Flèches | se déplacer | gauche/droite : ±10 s. Haut : pistes. Bas : afficher les infos | haut/bas : chaîne précédente/suivante |
| OK | valider | pause / reprise | afficher les infos, puis pistes audio |
| Retour | contenu, catégories, accueil, puis quitter | arrêter | retour à la liste, le flux continue en aperçu |
| CH+ / CH- | page précédente/suivante | | chaîne suivante/précédente |
| Lecture, Pause, Stop, Avance, Retour rapide | | idem (avance/retour : ±60 s) | Stop |
| Info, Tools, Jaune | | menu des pistes | menu des pistes |

Au clavier (navigateur) : Échap = Retour, Espace = lecture/pause, Page préc./suiv. = CH+/CH-, I = Info.

---

## 4. Code

```
app/                 contenu du .wgt
  config.xml         identité (QPlayTV001.QPlayTV), privilèges, profil tv-samsung, required_version 2.3
  index.html         tous les écrans
  css/app.css        mise en page absolue en 1920x1080
  js/defaults.js     compte embarqué (vide par défaut)
  js/core.js         utilitaires, stockage local, positions de lecture, playlists, catalogue (QP.api :
                     API Xtream ou fichier M3U, même interface pour les écrans)
  js/i18n.js         textes français et anglais, QP.t('clé')
  js/icons.js        icônes, QP.icon('nom', taille) : police Material Icons
  fonts/, img/       police d'icônes réduite et image de fond
tools/make-font.sh   refait la police d'icônes
tools/make-bg.js     redessine l'image de fond
  js/platform/       ce qui change d'un appareil à l'autre, derrière deux classes
    platform.js      QP.Platform (touches, quitter, infos appareil, moteur de lecture), QP.PlayerEngine,
                     QP.KEY (touches logiques), QP.platforms (registre, détection)
    engine-html.js   QP.HtmlVideoEngine : lecture par <video> (PC, LG)
    tizen.js         Samsung : touches de la télécommande, moteur AVPlay
    webos.js         LG : touches, direct en m3u8. JAMAIS ESSAYÉ SUR UNE TV
    browser.js       PC : clavier, pour le développement et les tests
  js/player.js       QP.player : ce qui est commun à tous les moteurs (un flux à la fois, génération, pause, pistes)
  js/app.js          grille virtuelle, écrans, navigation
tools/mock-server.js faux serveur Xtream + fichiers de app/ (test dans un navigateur)
tools/e2e.js         test de bout en bout en Chrome sans fenêtre (96 vérifications, dont une fausse TV Samsung et une fausse TV LG)
build.ps1            fabrique dist\QPlayTV.wgt (non signé)
```

Commandes :

```
npm install
node tools/mock-server.js --port 8090        (flux : tools/sample.mp4, mire de 60 s faite avec ffmpeg ; --video pour un autre fichier)
   puis http://localhost:8090/   serveur http://localhost:8090, utilisateur test, mot de passe test
node tools/e2e.js            (le faux serveur doit tourner, captures dans dist\e2e\)
npm run es5                  vérifie que le code reste en ES5
pwsh -File build.ps1
```

Choix techniques et leur raison :

- **Aucune bibliothèque, aucune étape de compilation, ES5** : un seul code pour les TV de 2015 à 2026.
  Interdits : `let`/`const`, fonctions fléchées, `Promise`, `fetch`, gabarits de chaîne, `Object.assign`,
  `Array.find`/`includes`, `String.padStart`. `npm run es5` le vérifie.
- **CSS sans flexbox ni grid** : tout est en position absolue sur un canevas 1920x1080. `#app` est mis à
  l'échelle par `transform: scale()` si la fenêtre a une autre taille (TV HD en 1280x720, navigateur).
- **Grille virtuelle (`VGrid`)** : seules les cellules visibles existent dans le DOM. Une catégorie de
  plusieurs milliers d'entrées reste fluide sur une vieille TV.
- **Chargement par catégorie** (`category_id`), mis en cache en mémoire. « Tout » et la recherche chargent
  la liste complète du type (délai porté à 90 s).
- **AVPlay** (`webapis.avplay`) plutôt que `<video>` : c'est le lecteur matériel de la TV, il lit mkv, HEVC,
  AC3, DTS, MPEG-TS, là où `<video>` se limite à peu près au mp4/H.264. La vidéo AVPlay est affichée
  **derrière** la page : pendant la lecture le fond passe en transparent (classe `playing` sur `<html>`).
- `setDisplayRect(0, 0, 1920, 1080)` : coordonnées toujours en 1920x1080 d'après la doc.
- **Couche plateforme** (`app/js/platform/`) : `app.js` et `player.js` ne nomment aucune marque. Les écrans
  reçoivent des touches logiques (`QP.KEY.BACK`...), chaque plateforme donne sa table code de touche vers nom.
  Ajouter un appareil : un fichier qui hérite de `QP.Platform` (`QP.inherit`), s'enregistre avec
  `QP.platforms.register`, et sa ligne `<script>` dans `index.html` avant `browser.js` (la première
  plateforme dont `detect()` répond oui gagne, `browser.js` accepte tout). Un moteur de lecture hérite de
  `QP.PlayerEngine` ; `setRect` doit déplacer l'image sans rouvrir le flux (exigence de zapping).
  Pour LG il manque : les sous-titres et un essai réel (voir section 1 bis). La ligne `$WEBAPIS/webapis/webapis.js` de
  `index.html` est propre à Samsung : ailleurs elle donne une erreur 404 sans conséquence.
- Compteur de génération dans `player.js` : les rappels d'un flux précédent sont ignorés (zapping rapide).
- Zapping temporisé de 400 ms en plein écran, aperçu temporisé de 300 ms dans la liste (`PV_DELAY`) :
  dix appuis n'ouvrent qu'une connexion (les fournisseurs en autorisent souvent une seule).
- **Aperçu des chaînes** : la couche vidéo (`<object>` AVPlay et `<video>`) est sous tous les écrans.
  Dans l'onglet TV, `#pv-mask` peint tout l'écran sauf une fenêtre de 600x338 en (1280,136), par laquelle on
  voit la vidéo. `PV_RECT` dans `app.js` et les bordures de `#pv-mask` dans `app.css` doivent rester égaux.
- **Un seul flux, deux présentations** : `QP.player.setRect()` déplace l'image, `setCallbacks()` change de
  propriétaire. L'aperçu et le plein écran se passent le flux (`plAdopt`, `screens.player.leave`) sans
  `stop` ni `open`. C'est ce qui rend OK et Retour instantanés.
- Un aperçu qui échoue n'est pas relancé (message « Aperçu indisponible ») ; OK lance alors la lecture
  normale avec ses 3 essais.
- Stockage : `qp.playlists` (liste), `qp.playlist` (dernière ouverte), `qp.lang`, `qp.liveFmt`,
  `qp.resume.<id de playlist>`. Le compte unique de la version 1.0 (`qp.account`) est converti en
  playlist au premier démarrage.
- Un échec d'ouverture de playlist laisse la précédente active (`openPlaylist`, `cancelOpen`).
- M3U : tout le fichier est téléchargé et trié en mémoire à l'ouverture (délai 120 s). Un fichier de
  plusieurs dizaines de Mo sur une vieille TV est un risque non mesuré. Les identifiants des entrées sont
  leur rang dans le fichier : si le fichier change, les positions de lecture mémorisées ne correspondent
  plus.
- Positions de lecture dans `localStorage` (`qp.resume.<id>`, 100 titres max), enregistrées toutes les 10 s, à la
  sortie et à la mise en arrière-plan. Rien en dessous de 30 s, effacées au-delà de 95 %.
- Champs de saisie : un vrai `<input>` reçoit le focus sur OK, ce qui ouvre le clavier de la TV. Codes
  65376 (terminé) et 65385 (annulé).
- **Icônes : police Material Icons** (Google), réduite aux 22 glyphes utilisés (`app/fonts/material-icons.otf`,
  3 Ko). Source : le SDK Flutter déjà présent sur le PC (`C:\dev\flutter`), rien n'a été téléchargé.
  `tools/make-font.sh` refait le fichier quand on ajoute une icône ; les codes sont ceux de
  `icons.dart` de Flutter (variante pleine, tous sous U+FFFF). Licence jointe :
  `app/fonts/material-icons-LICENSE.txt`, à laisser dans le paquet.
- **Fond** : une image noire et grise, `app/img/bg.jpg` (28 Ko), dessinée par `tools/make-bg.js` (SVG rendu
  par Chrome, aucune image tierce). Le lecteur reste transparent. Dans l'onglet TV, quatre morceaux
  (`.pvm`) affichent chacun leur part de la même image et laissent un trou pour l'aperçu vidéo.
- **Logo** : `app/icon.png` (icône de l'application, 512x512) et `app/img/logo.png` (marque + nom, fond
  transparent), dessinés par `tools/make-logo.js`. Un Q dont la boucle contient un triangle de lecture,
  dégradé violet, rose, orange. Les quatre sections reprennent ces couleurs (rose TV, orange Films, violet
  Séries, turquoise Réglages) ; le bleu reste la couleur du focus.
- **Pas de barre d'onglets** dans la navigation : la section se choisit sur l'accueil, l'écran n'affiche
  que son titre. Retour depuis les catégories ramène à l'accueil.
- Icône lecture/pause dessinée en CSS : les polices de symboles des vieux modèles ne sont pas connues.

Codes de touches Samsung utilisés : Retour 10009, Lecture/Pause 10252, Lecture 415, Pause 19, Stop 413,
Retour rapide 412, Avance rapide 417, CH+ 427, CH- 428, Info 457, Tools 10135, Rouge 403, Vert 404,
Jaune 405, Bleu 406. Les touches média et couleur doivent être déclarées par
`tizen.tvinputdevice.registerKey()` (privilège `tv.inputdevice`).

---

## 5. À vérifier sur une vraie TV

Rien de ce qui suit n'a pu être testé sans TV :

1. Installation : mode développeur, certificat, `tizen install`. Noter ce qui marche réellement et corriger
   la section 1.
2. Requêtes vers le serveur depuis l'application (origine `file://`, `<access origin="*">`).
3. Lecture AVPlay : direct en `.ts`, films mkv, démarrage à une position (`seekTo` avant `play`), avance et
   recul, fin de flux.
4. Menu des pistes : `getTotalTrackInfo`, `setSelectTrack('AUDIO')` pendant la lecture, sous-titres
   (`onsubtitlechange`). Le format de `extra_info` varie selon les modèles.
5. Clavier à l'écran : ouverture sur OK, retour des codes 65376 / 65385.
5 bis. Police d'icônes au format OpenType (`@font-face`) et image de fond sur le modèle le plus ancien
   (2015-2016). Si la police ne charge pas, les icônes sont des carrés vides.
6. Caractères `★`, `●`, `◀▶▲▼` : présents ou non dans la police de la TV.
7. TV HD (1280x720) : mise à l'échelle et rectangle vidéo.
7 bis. Aperçu : `setDisplayRect` sur une petite fenêtre, puis changement de rectangle pendant la lecture
   (aperçu vers plein écran et retour). Vérifier que la fenêtre vidéo tombe bien dans le trou du masque,
   et mesurer le délai entre l'appui et l'image, en aperçu et en plein écran. C'est l'exigence numéro un.
8. Vraies données : `get_*_categories` du vrai serveur, affiches TMDB, EPG.
9. Fluidité de la grille sur le modèle le plus ancien.
10. 4K : pour du HLS/DASH en UHD il faut `setStreamingProperty("SET_MODE_4K", "TRUE")`, non fait (inutile
    pour un fichier en HTTP direct d'après la doc).

Informations manquantes : modèle et année des trois TV (maison, mère, beau-père). Elles déterminent la
version de Tizen, donc ce qu'il faut tester en priorité.

## 6. Idées non faites

- Chargeur distant (voir fin de section 1).
- Favoris, numéro de chaîne au pavé numérique, dernière chaîne regardée.
- Saisie par QR code depuis le téléphone, sans site externe. Une application web Tizen ne peut pas ouvrir
  de port : il faut soit un service Tizen (Node.js embarqué dans le paquet, non vérifié, dépend de la
  version de Tizen), soit une petite page hébergée sur le réseau local (NAS) que la TV interroge.
- Programme TV pour les playlists M3U (fichier XMLTV, volumineux).
- Guide des programmes en grille (`xmltv.php`).
- Sous-titres externes (`.srt`).

## Sources

- https://developer.samsung.com/tv/develop/specifications/web-engine-specifications
- https://developer.samsung.com/smarttv/develop/specifications/general-specifications.html
- https://developer.samsung.com/tv-seller-office/guides/membership/becoming-seller-office-member.html
- https://developer.samsung.com/tv-seller-office/guides/applications/tv-app-publication-process.html
- https://developer.samsung.com/SmartTV/develop/getting-started/using-sdk/tv-device.html
- https://developer.samsung.com/smarttv/develop/faq/tizen-studio.html
- https://github.com/Samsung/Tizen.Issues/issues/126
- https://github.com/Apps2Samsung/Apps2Samsung/wiki/FAQ
- https://github.com/reisxd/TizenBrew/blob/main/docs/README.md
- https://alternativeto.net/software/ibo-player/about/
