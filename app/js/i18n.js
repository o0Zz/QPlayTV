// Interface texts, French and English. QP.t('key', a, b) replaces {0} and {1}.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
var QP = window.QP || {};

(function () {
    'use strict';

    var TEXT = {
        fr: {
            'lang.name': 'Français',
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
            'pl.hint': 'OK ouvrir · ▶ supprimer · RETOUR revenir',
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

            'cat.search': 'Rechercher…', 'cat.resume': 'Reprendre', 'cat.all': 'Tout',
            'cat.none': 'Aucune catégorie', 'cat.empty': 'Catégorie vide',
            'search.in.live': 'Rechercher dans les chaînes',
            'search.in.vod': 'Rechercher dans les films',
            'search.in.series': 'Rechercher dans les séries',
            'search.busy': 'Recherche…',
            'search.none': 'Aucun résultat pour « {0} »',
            'search.press': 'Appuyez sur OK pour rechercher',
            'resume.none': 'Rien à reprendre',
            'pv.none': 'Aperçu indisponible',
            'epg.none': 'Pas de programme connu',

            'set.playlists': 'Playlists',
            'set.lang': 'Langue',
            'set.fmt': 'Format de la TV en direct',
            'set.refresh': 'Actualiser le catalogue',
            'set.diag': 'Tester la connexion',
            'step.login': 'Connexion au serveur', 'step.m3u': 'Téléchargement de la playlist',
            'step.cats.live': 'Catégories de la TV en direct', 'step.streams.live': 'Chaînes en direct',
            'step.cats.vod': 'Catégories de films', 'step.streams.vod': 'Films',
            'step.cats.series': 'Catégories de séries', 'step.streams.series': 'Séries',
            'diag.title': 'Test de connexion', 'diag.run': 'en cours…', 'diag.count': '{0} élément(s)',
            'diag.xtream': 'API Xtream Codes (player_api.php)', 'diag.m3u': 'fichier M3U',
            'diag.hint': 'OK relancer le test · RETOUR revenir', 'diag.hint.busy': 'Test en cours… · RETOUR abandonner',
            'set.history': 'Effacer les positions de lecture',
            'set.history.count': '{0} titre(s)',
            'set.delete': 'Supprimer cette playlist',
            'set.exit': 'Quitter',
            'set.refreshed': 'Catalogue actualisé',
            'set.history.confirm': 'Effacer toutes les positions de lecture ?',
            'set.delete.confirm': 'Supprimer la playlist « {0} » ?',
            'info.model': 'Modèle',

            'detail.resume': 'Reprendre à {0}', 'detail.start': 'Depuis le début', 'detail.play': 'Lecture',
            'detail.by': 'De {0}. ', 'detail.with': 'Avec {0}',
            'series.season': 'Saison {0}', 'series.episode': 'Épisode {0}', 'series.none': 'Aucun épisode',

            'p.hint.live': '▲▼ chaîne · OK pistes audio · RETOUR liste des chaînes',
            'p.hint.vod': '◀▶ avancer / reculer · OK pause · ▲ pistes audio et sous-titres · RETOUR quitter',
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
            'pl.hint': 'OK open · ▶ delete · BACK go back',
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

            'cat.search': 'Search…', 'cat.resume': 'Continue watching', 'cat.all': 'All',
            'cat.none': 'No category', 'cat.empty': 'Empty category',
            'search.in.live': 'Search channels',
            'search.in.vod': 'Search movies',
            'search.in.series': 'Search series',
            'search.busy': 'Searching…',
            'search.none': 'No result for "{0}"',
            'search.press': 'Press OK to search',
            'resume.none': 'Nothing to continue',
            'pv.none': 'Preview unavailable',
            'epg.none': 'No programme information',

            'set.playlists': 'Playlists',
            'set.lang': 'Language',
            'set.fmt': 'Live TV format',
            'set.refresh': 'Refresh the catalogue',
            'set.diag': 'Test the connection',
            'step.login': 'Connecting to the server', 'step.m3u': 'Downloading the playlist',
            'step.cats.live': 'Live TV categories', 'step.streams.live': 'Live channels',
            'step.cats.vod': 'Movie categories', 'step.streams.vod': 'Movies',
            'step.cats.series': 'Series categories', 'step.streams.series': 'Series',
            'diag.title': 'Connection test', 'diag.run': 'running…', 'diag.count': '{0} item(s)',
            'diag.xtream': 'Xtream Codes API (player_api.php)', 'diag.m3u': 'M3U file',
            'diag.hint': 'OK run the test again · BACK go back', 'diag.hint.busy': 'Test running… · BACK give up',
            'set.history': 'Clear playback positions',
            'set.history.count': '{0} title(s)',
            'set.delete': 'Delete this playlist',
            'set.exit': 'Exit',
            'set.refreshed': 'Catalogue refreshed',
            'set.history.confirm': 'Clear all playback positions?',
            'set.delete.confirm': 'Delete the playlist "{0}"?',
            'info.model': 'Model',

            'detail.resume': 'Resume at {0}', 'detail.start': 'From the beginning', 'detail.play': 'Play',
            'detail.by': 'By {0}. ', 'detail.with': 'With {0}',
            'series.season': 'Season {0}', 'series.episode': 'Episode {0}', 'series.none': 'No episode',

            'p.hint.live': '▲▼ channel · OK audio tracks · BACK channel list',
            'p.hint.vod': '◀▶ forward / rewind · OK pause · ▲ audio tracks and subtitles · BACK exit',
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
