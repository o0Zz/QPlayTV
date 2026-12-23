// Interface texts, French and English. QP.t('key', a, b) replaces {0} and {1}.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
var QP = window.QP || {};

(function () {
    'use strict';

    var TEXT = {
        fr: {
            'lang.name': 'Français',
            'date.days': 'dimanche,lundi,mardi,mercredi,jeudi,vendredi,samedi',
            'date.months': 'janv.,févr.,mars,avr.,mai,juin,juil.,août,sept.,oct.,nov.,déc.',
            'tab.live': 'TV', 'tab.vod': 'Films', 'tab.series': 'Séries', 'tab.settings': 'Réglages',
            'yes': 'Oui', 'no': 'Non',
            'loading': 'Chargement…', 'connecting': 'Connexion…',
            'exit.confirm': 'Quitter QPlayTV ?', 'exit.tvonly': 'Quitter : uniquement sur la TV',

            'err.auth': 'Identifiants refusés par le serveur',
            'err.locked': 'Trop de tentatives, réessayez plus tard',
            'err.network': 'Serveur injoignable',
            'err.timeout': 'Le serveur ne répond pas',
            'err.parse': 'Réponse du serveur illisible',
            'err.http': 'Erreur du serveur (HTTP {0})',
            'err.empty': 'Playlist vide ou illisible',
            'err.unknown': 'Erreur inconnue',

            'home.foot': 'QPlayTV v{0} · © {1} o0Zz · Tous droits réservés',
            'home.playlist': 'Playlist', 'home.type': 'Type', 'home.exp': 'Expiration', 'home.conn': 'Connexions',
            'exp.on': '{0}', 'exp.days': '{0} ({1} j restants)', 'exp.expired': 'Expiré le {0}',
            'exp.none': 'Sans date limite', 'exp.unknown': '—',
            'set.exp': 'Expiration de l\'abonnement',

            'pl.choose': 'Playlists',
            'pl.add': 'Ajouter une playlist',
            'k.open': 'Ouvrir', 'k.delete': 'Supprimer', 'k.back': 'Retour', 'k.retest': 'Relancer le test', 'k.giveup': 'Abandonner',
            'pl.xtream': 'Xtream Codes', 'pl.m3u': 'Lien M3U', 'pl.demo': 'Films gratuits', 'add.demo': 'Films gratuits', 'add.free': 'Ou sans rien saisir, du contenu gratuit :', 'pl.freetv': 'Free-TV USA',
            'add.freetv.note': 'Chaînes américaines gratuites, liste du projet Free-TV/IPTV sur GitHub.',
            'add.demo.note': 'Quatre films libres de la Blender Foundation (licence Creative Commons).',
            'pl.nogroup': 'Sans catégorie',

            'add.title': 'Ajouter une playlist',
            'add.type': 'Type (OK pour changer)',
            'add.name': 'Nom (facultatif)',
            'add.server': 'Serveur', 'add.proto': 'Protocole', 'add.port': 'Port', 'add.user': 'Utilisateur', 'add.pass': 'Mot de passe',
            'add.m3u': 'Lien M3U',
            'add.go': 'Ajouter',
            'add.missing.xtream': 'Renseignez le serveur, l\'utilisateur et le mot de passe',
            'add.missing.m3u': 'Renseignez le lien M3U',
            'add.loading.m3u': 'Chargement de la playlist…',

            'cat.search': 'Rechercher…', 'cat.resume': 'Reprendre', 'cat.fav': 'Favoris', 'cat.all': 'Tout',
            'cat.none': 'Aucune catégorie', 'cat.empty': 'Catégorie vide',
            'search.in.live': 'Rechercher dans les chaînes',
            'search.in.vod': 'Rechercher dans les films',
            'search.in.series': 'Rechercher dans les séries',
            'search.busy': 'Recherche…',
            'search.none': 'Aucun résultat pour « {0} »',
            'search.press': 'Appuyez sur OK pour rechercher',
            'sort.label': 'Tri : {0}', 'sort.none': 'par défaut', 'sort.rating': 'meilleures notes', 'sort.az': 'A à Z', 'sort.za': 'Z à A', 'sort.year': 'année',
            'sort.press': 'Appuyez sur OK pour changer l\'ordre',
            'resume.none': 'Rien à reprendre',
            'pv.none': 'Aperçu indisponible',
            'epg.none': 'Pas de programme connu',

            'set.playlists': 'Playlists',
            'set.lang': 'Langue',
            'set.fmt': 'Format de la TV en direct',
            'set.refresh': 'Actualiser le catalogue',
            'set.sec.general': 'Général', 'set.sec.playback': 'Lecture', 'set.sec.tools': 'Outils', 'set.sec.about': 'À propos',
            'set.diag': 'Tester la connexion',
            'set.englive': 'Lecteur de la TV en direct', 'set.engvod': 'Lecteur des films et séries',
            'set.eng.native': 'Natif', 'set.eng.html': 'HTML5',
            'set.autonext': 'Épisode suivant automatique', 'set.on': 'Oui', 'set.off': 'Non',
            'set.terms': 'Conditions d\'utilisation',
            'terms.h1': 'Un lecteur, pas de contenu',
            'terms.p1': 'QPlayTV lit les playlists que vous ajoutez vous-même (serveur Xtream Codes ou lien M3U). Il ne fournit aucune chaîne, aucun film, aucune série ni aucun abonnement, et n\'est lié à aucun fournisseur. Les playlists gratuites proposées renvoient à des contenus publiés par des tiers.',
            'terms.h2': 'Votre responsabilité',
            'terms.p2': 'Vous choisissez seul les playlists ajoutées et devez avoir le droit de regarder ce qu\'elles contiennent. L\'auteur de QPlayTV ne vérifie, n\'héberge et ne contrôle aucune playlist.',
            'terms.h3': 'Vos données',
            'terms.p3': 'Aucun compte, aucune collecte. Playlists, identifiants, réglages et positions de lecture restent sur votre TV. L\'application ne parle qu\'aux serveurs de vos playlists.',
            'terms.h4': 'Sans garantie',
            'terms.p4': 'QPlayTV est gratuit et fourni « tel quel », sans garantie. Dans la limite permise par la loi, l\'auteur n\'est pas responsable des dommages liés à son utilisation.',
            'terms.h5': 'Texte complet',
            'terms.p5': 'Utiliser QPlayTV vaut acceptation de ces conditions. Texte complet : github.com/o0Zz/QPlayTV, fichier TERMS.md.',
            'step.login': 'Connexion au serveur', 'step.m3u': 'Téléchargement de la playlist',
            'step.cats.live': 'Catégories de la TV en direct', 'step.streams.live': 'Chaînes en direct',
            'step.cats.vod': 'Catégories de films', 'step.streams.vod': 'Films',
            'step.cats.series': 'Catégories de séries', 'step.streams.series': 'Séries',
            'diag.title': 'Test de connexion', 'diag.run': 'en cours…', 'diag.count': '{0} élément(s)',
            'diag.xtream': 'API Xtream Codes (player_api.php)', 'diag.m3u': 'fichier M3U',
            'diag.busy': 'Test en cours…',
            'set.history': 'Effacer les positions de lecture',
            'set.history.count': '{0} titre(s)',
            'set.delete': 'Supprimer cette playlist',
            'set.exit': 'Quitter',
            'set.refreshed': 'Catalogue actualisé',
            'set.history.confirm': 'Effacer toutes les positions de lecture ?',
            'set.delete.confirm': 'Supprimer la playlist « {0} » ?',
            'info.model': 'Modèle',

            'detail.resume': 'Reprendre à {0}', 'detail.start': 'Depuis le début', 'detail.play': 'Lecture', 'detail.fav.off': 'Ajouter aux favoris', 'detail.fav.on': 'Dans mes favoris',
            'detail.by': 'De {0}. ', 'detail.with': 'Avec {0}',
            'series.season': 'Saison {0}', 'series.episode': 'Épisode {0}', 'series.none': 'Aucun épisode',

            'p.k.seek': 'Avancer / reculer', 'p.k.pause': 'Pause', 'p.k.options': 'Options', 'p.k.exit': 'Quitter', 'p.k.zap': 'Chaîne', 'p.k.list': 'Liste des chaînes',
            'p.live': 'EN DIRECT', 'p.options': 'Options',
            'p.aspect': 'Image', 'p.aspect.fit': 'Adaptée (image entière)', 'p.aspect.fill': 'Zoom (bords coupés)', 'p.aspect.stretch': 'Étirée (plein écran)',
            'p.subsize': 'Taille des sous-titres', 'p.subsize.s': 'Petite', 'p.subsize.m': 'Normale', 'p.subsize.l': 'Grande', 'p.subsize.xl': 'Très grande',
            'p.buffering': 'Mise en mémoire tampon…',
            'p.failed': 'Lecture impossible ({0})',
            'p.reconnect': 'Reconnexion… ({0}/{1})',
            'p.ended': 'flux terminé',
            'p.audio': 'Audio', 'p.subs': 'Sous-titres', 'p.subs.off': 'Désactivés',
            'p.notracks': 'Aucune autre piste audio ni sous-titre',
            'p.track.refused': 'Changement de piste refusé par la TV',
            'p.track': 'Piste {0}', 'p.channels': '{0} canaux',
            'p.badformat': 'format non lu par ce navigateur',

            'l.fr': 'Français', 'l.en': 'Anglais', 'l.es': 'Espagnol', 'l.de': 'Allemand', 'l.it': 'Italien',
            'l.pt': 'Portugais', 'l.ja': 'Japonais', 'l.ar': 'Arabe', 'l.nl': 'Néerlandais'
        },
        en: {
            'lang.name': 'English',
            'date.days': 'Sunday,Monday,Tuesday,Wednesday,Thursday,Friday,Saturday',
            'date.months': 'Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec',
            'tab.live': 'Live', 'tab.vod': 'Movies', 'tab.series': 'Series', 'tab.settings': 'Settings',
            'yes': 'Yes', 'no': 'No',
            'loading': 'Loading…', 'connecting': 'Connecting…',
            'exit.confirm': 'Exit QPlayTV?', 'exit.tvonly': 'Exit: on the TV only',

            'err.auth': 'Credentials refused by the server',
            'err.locked': 'Too many attempts, try again later',
            'err.network': 'Server unreachable',
            'err.timeout': 'The server does not answer',
            'err.parse': 'Unreadable answer from the server',
            'err.http': 'Server error (HTTP {0})',
            'err.empty': 'Empty or unreadable playlist',
            'err.unknown': 'Unknown error',

            'home.foot': 'QPlayTV v{0} · © {1} o0Zz · All rights reserved',
            'home.playlist': 'Playlist', 'home.type': 'Type', 'home.exp': 'Expiry', 'home.conn': 'Connections',
            'exp.on': '{0}', 'exp.days': '{0} ({1} days left)', 'exp.expired': 'Expired on {0}',
            'exp.none': 'No expiry date', 'exp.unknown': '—',
            'set.exp': 'Subscription expiry',

            'pl.choose': 'Playlists',
            'pl.add': 'Add a playlist',
            'k.open': 'Open', 'k.delete': 'Delete', 'k.back': 'Back', 'k.retest': 'Run the test again', 'k.giveup': 'Give up',
            'pl.xtream': 'Xtream Codes', 'pl.m3u': 'M3U link', 'pl.demo': 'Free movies', 'add.demo': 'Free movies', 'add.free': 'Or with nothing to type, free content:', 'pl.freetv': 'Free-TV USA',
            'add.freetv.note': 'Free American channels, a list kept by the Free-TV/IPTV project on GitHub.',
            'add.demo.note': 'Four open films of the Blender Foundation (Creative Commons licence).',
            'pl.nogroup': 'Uncategorised',

            'add.title': 'Add a playlist',
            'add.type': 'Type (OK to change)',
            'add.name': 'Name (optional)',
            'add.server': 'Server', 'add.proto': 'Protocol', 'add.port': 'Port', 'add.user': 'Username', 'add.pass': 'Password',
            'add.m3u': 'M3U link',
            'add.go': 'Add',
            'add.missing.xtream': 'Enter the server, the username and the password',
            'add.missing.m3u': 'Enter the M3U link',
            'add.loading.m3u': 'Loading the playlist…',

            'cat.search': 'Search…', 'cat.resume': 'Continue watching', 'cat.fav': 'Favourites', 'cat.all': 'All',
            'cat.none': 'No category', 'cat.empty': 'Empty category',
            'search.in.live': 'Search channels',
            'search.in.vod': 'Search movies',
            'search.in.series': 'Search series',
            'search.busy': 'Searching…',
            'search.none': 'No result for "{0}"',
            'search.press': 'Press OK to search',
            'sort.label': 'Sort: {0}', 'sort.none': 'default', 'sort.rating': 'best rated', 'sort.az': 'A to Z', 'sort.za': 'Z to A', 'sort.year': 'year',
            'sort.press': 'Press OK to change the order',
            'resume.none': 'Nothing to continue',
            'pv.none': 'Preview unavailable',
            'epg.none': 'No programme information',

            'set.playlists': 'Playlists',
            'set.lang': 'Language',
            'set.fmt': 'Live TV format',
            'set.refresh': 'Refresh the catalogue',
            'set.sec.general': 'General', 'set.sec.playback': 'Playback', 'set.sec.tools': 'Tools', 'set.sec.about': 'About',
            'set.diag': 'Test the connection',
            'set.englive': 'Live TV player', 'set.engvod': 'Movie and series player',
            'set.eng.native': 'Native', 'set.eng.html': 'HTML5',
            'set.autonext': 'Play the next episode automatically', 'set.on': 'Yes', 'set.off': 'No',
            'set.terms': 'Terms and conditions',
            'terms.h1': 'A player, no content',
            'terms.p1': 'QPlayTV plays the playlists you add yourself (Xtream Codes server or M3U link). It provides no channel, no film, no series and no subscription, and is linked to no provider. The free playlists offered point to content published by third parties.',
            'terms.h2': 'Your responsibility',
            'terms.p2': 'You alone choose the playlists you add, and you must hold the rights to watch what they contain. The author of QPlayTV does not check, host nor control any playlist.',
            'terms.h3': 'Your data',
            'terms.p3': 'No account, nothing collected. Playlists, credentials, settings and playback positions stay on your TV. The application talks only to the servers of your playlists.',
            'terms.h4': 'No warranty',
            'terms.p4': 'QPlayTV is free and provided "as is", without warranty. To the extent the law allows, the author is not liable for any damage that comes from its use.',
            'terms.h5': 'Full text',
            'terms.p5': 'Using QPlayTV means you accept these terms. Full text: github.com/o0Zz/QPlayTV, file TERMS.md.',
            'step.login': 'Connecting to the server', 'step.m3u': 'Downloading the playlist',
            'step.cats.live': 'Live TV categories', 'step.streams.live': 'Live channels',
            'step.cats.vod': 'Movie categories', 'step.streams.vod': 'Movies',
            'step.cats.series': 'Series categories', 'step.streams.series': 'Series',
            'diag.title': 'Connection test', 'diag.run': 'running…', 'diag.count': '{0} item(s)',
            'diag.xtream': 'Xtream Codes API (player_api.php)', 'diag.m3u': 'M3U file',
            'diag.busy': 'Test running…',
            'set.history': 'Clear playback positions',
            'set.history.count': '{0} title(s)',
            'set.delete': 'Delete this playlist',
            'set.exit': 'Exit',
            'set.refreshed': 'Catalogue refreshed',
            'set.history.confirm': 'Clear all playback positions?',
            'set.delete.confirm': 'Delete the playlist "{0}"?',
            'info.model': 'Model',

            'detail.resume': 'Resume at {0}', 'detail.start': 'From the beginning', 'detail.play': 'Play', 'detail.fav.off': 'Add to favourites', 'detail.fav.on': 'In my favourites',
            'detail.by': 'By {0}. ', 'detail.with': 'With {0}',
            'series.season': 'Season {0}', 'series.episode': 'Episode {0}', 'series.none': 'No episode',

            'p.k.seek': 'Forward / rewind', 'p.k.pause': 'Pause', 'p.k.options': 'Options', 'p.k.exit': 'Exit', 'p.k.zap': 'Channel', 'p.k.list': 'Channel list',
            'p.live': 'LIVE', 'p.options': 'Options',
            'p.aspect': 'Picture', 'p.aspect.fit': 'Fit (whole picture)', 'p.aspect.fill': 'Zoom (edges cut)', 'p.aspect.stretch': 'Stretched (full screen)',
            'p.subsize': 'Subtitle size', 'p.subsize.s': 'Small', 'p.subsize.m': 'Normal', 'p.subsize.l': 'Large', 'p.subsize.xl': 'Very large',
            'p.buffering': 'Buffering…',
            'p.failed': 'Cannot play ({0})',
            'p.reconnect': 'Reconnecting… ({0}/{1})',
            'p.ended': 'stream ended',
            'p.audio': 'Audio', 'p.subs': 'Subtitles', 'p.subs.off': 'Off',
            'p.notracks': 'No other audio track or subtitle',
            'p.track.refused': 'Track change refused by the TV',
            'p.track': 'Track {0}', 'p.channels': '{0} channels',
            'p.badformat': 'format not supported by this browser',

            'l.fr': 'French', 'l.en': 'English', 'l.es': 'Spanish', 'l.de': 'German', 'l.it': 'Italian',
            'l.pt': 'Portuguese', 'l.ja': 'Japanese', 'l.ar': 'Arabic', 'l.nl': 'Dutch'
        }
    };

    var LANGS = ['fr', 'en'];
    var lang = QP.store.get('lang', null);

    if (LANGS.indexOf(lang) < 0) {
        // First start: the language of the TV, English when it is not French
        lang = /^fr/i.test(String(window.navigator.language || '')) ? 'fr' : 'en';
    }

    QP.i18n = {
        get: function () { return lang; },
        // The choice is kept for the next starts
        next: function () {
            lang = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length];
            QP.store.set('lang', lang);
        },
        has: function (key) { return TEXT[lang].hasOwnProperty(key); }
    };

    QP.t = function (key, a, b) {
        var s = TEXT[lang].hasOwnProperty(key) ? TEXT[lang][key] : (TEXT.fr.hasOwnProperty(key) ? TEXT.fr[key] : key);
        if (a !== undefined) { s = s.replace('{0}', a); }
        if (b !== undefined) { s = s.replace('{1}', b); }
        return s;
    };
})();
