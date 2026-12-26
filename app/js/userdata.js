// What the device keeps for the user: the playlists, the playback positions, the favourites and what was watched.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Store = QP.store;

    // ---------------------------------------------------------------- resume positions
    var Resume = QP.resume = {};
    var RESUME_MAX = 100;
    var resumeKey = 'resume';
    var resumeMem = null; // what the device holds, read once: a grid asks for it at every poster it draws

    // One set of positions per playlist: the same id is another title in another playlist
    Resume.setScope = function (playlistId) {
        resumeKey = 'resume.' + playlistId;
        resumeMem = null;
    };

    Resume.all = function () {
        if (!resumeMem) { resumeMem = Store.get(resumeKey, {}); }
        return resumeMem;
    };

    Resume.get = function (kind, id) { return Resume.all()[kind + ':' + id] || null; };

    Resume.set = function (entry) {
        var all = Resume.all(), keys, i;
        entry.ts = new Date().getTime();
        all[entry.kind + ':' + entry.id] = entry;
        keys = Object.keys(all);
        if (keys.length > RESUME_MAX) {
            keys.sort(function (a, b) { return all[a].ts - all[b].ts; });
            for (i = 0; i < keys.length - RESUME_MAX; i++) { delete all[keys[i]]; }
        }
        Store.set(resumeKey, all);
    };

    Resume.remove = function (kind, id) {
        var all = Resume.all();
        if (all[kind + ':' + id]) {
            delete all[kind + ':' + id];
            Store.set(resumeKey, all);
        }
    };

    Resume.list = function (kind) {
        var all = Resume.all(), out = [], k;
        for (k in all) {
            if (all.hasOwnProperty(k) && all[k].kind === kind) { out.push(all[k]); }
        }
        out.sort(function (a, b) { return b.ts - a.ts; });
        return out;
    };

    Resume.clear = function () {
        resumeMem = null;
        Store.del(resumeKey);
    };

    // ---------------------------------------------------------------- favourites
    // Titles and channels the user marked, per playlist like the playback positions. An entry holds what a
    // list needs to show it without asking the server: { kind, id, name, icon, rating, ext }.
    var Favs = QP.favs = { changes: 0 }; // changes: goes up at each toggle, a list redraws its hearts only then
    var favKey = 'fav';
    var favMem = null; // read once, as the positions: the channel list asks for it at every line it draws

    Favs.setScope = function (playlistId) {
        favKey = 'fav.' + playlistId;
        favMem = null;
    };

    Favs.all = function () {
        if (!favMem) { favMem = Store.get(favKey, {}); }
        return favMem;
    };

    Favs.has = function (kind, id) { return !!Favs.all()[kind + ':' + id]; };

    // Adds or removes. Returns true when the title is now a favourite.
    Favs.toggle = function (entry) {
        var all = Favs.all(), key = entry.kind + ':' + entry.id, on = !all[key];
        if (on) {
            entry.ts = new Date().getTime();
            all[key] = entry;
        } else {
            delete all[key];
        }
        Store.set(favKey, all);
        Favs.changes++;
        return on;
    };

    Favs.list = function (kind) {
        var all = Favs.all(), out = [], k;
        for (k in all) {
            if (all.hasOwnProperty(k) && all[k].kind === kind) { out.push(all[k]); }
        }
        out.sort(function (a, b) { return b.ts - a.ts; });
        return out;
    };

    // ---------------------------------------------------------------- last channel
    // The channel last watched in full screen, per playlist: { cat: id of its category, id }. For "start on the
    // last channel".
    var lastKey = 'last';
    QP.lastChannel = {
        setScope: function (playlistId) { lastKey = 'last.' + playlistId; },
        get: function () { return Store.get(lastKey, null); },
        set: function (channel) { Store.set(lastKey, channel); }
    };

    // ---------------------------------------------------------------- watched
    // Films and episodes played to their end, per playlist: 'kind:id' -> time of the mark. Lists show a check.
    var Watched = QP.watched = {};
    var WATCHED_MAX = 2000;
    var watchedKey = 'watched';
    var watchedMem = null; // read once, as the positions

    Watched.setScope = function (playlistId) {
        watchedKey = 'watched.' + playlistId;
        watchedMem = null;
    };

    Watched.all = function () {
        if (!watchedMem) { watchedMem = Store.get(watchedKey, {}); }
        return watchedMem;
    };

    Watched.has = function (kind, id) { return !!Watched.all()[kind + ':' + id]; };

    Watched.add = function (kind, id) {
        var all = Watched.all(), keys, i;
        all[kind + ':' + id] = new Date().getTime();
        keys = Object.keys(all);
        if (keys.length > WATCHED_MAX) { // the oldest marks go
            keys.sort(function (a, b) { return all[a] - all[b]; });
            for (i = 0; i < keys.length - WATCHED_MAX; i++) { delete all[keys[i]]; }
        }
        Store.set(watchedKey, all);
    };

    // ---------------------------------------------------------------- playlists
    // A playlist: { id, type: 'xtream' | 'm3u', name, url, user, pass } (user and pass: xtream only)
    var Playlists = QP.playlists = {};

    function newId(list) {
        var n = 1, i, used = {};
        for (i = 0; i < list.length; i++) { used[list[i].id] = true; }
        while (used['p' + n]) { n++; }
        return 'p' + n;
    }

    Playlists.all = function () {
        var list = Store.get('playlists', null), old, d;
        if (list) { return list; }
        list = [];
        old = Store.get('account', null); // version 1.0 kept a single Xtream account
        d = QP.defaults || {};
        if (old && old.url) {
            list.push({ id: 'p1', type: 'xtream', name: '', url: old.url, user: old.user, pass: old.pass });
            Store.set('resume.p1', Store.get('resume', {}));
            Store.del('account');
            Store.del('resume');
        } else if (d.m3u) {
            list.push({ id: 'p1', type: 'm3u', name: d.name || '', url: U.trim(d.m3u) });
        } else if (d.url && d.user && d.pass) {
            list.push({ id: 'p1', type: 'xtream', name: d.name || '', url: QP.api.normalizeUrl(d.url), user: d.user, pass: d.pass });
        }
        Store.set('playlists', list);
        return list;
    };

    Playlists.add = function (playlist) {
        var list = Playlists.all();
        playlist.id = newId(list);
        list.push(playlist);
        Store.set('playlists', list);
        return playlist;
    };

    Playlists.update = function (id, fields) {
        var list = Playlists.all(), i, k;
        for (i = 0; i < list.length; i++) {
            if (list[i].id === id) {
                for (k in fields) { if (fields.hasOwnProperty(k)) { list[i][k] = fields[k]; } }
            }
        }
        Store.set('playlists', list);
    };

    Playlists.remove = function (id) {
        var list = Playlists.all(), out = [], i;
        for (i = 0; i < list.length; i++) { if (list[i].id !== id) { out.push(list[i]); } }
        Store.set('playlists', out);
        Store.del('resume.' + id);
        Store.del('fav.' + id);
        Store.del('watched.' + id);
        Store.del('last.' + id);
        watchedMem = null;
        resumeMem = null;
        favMem = null;
    };

    Playlists.label = function (p) {
        if (p.name) { return p.name; }
        return p.type === 'm3u' ? U.host(p.url) : p.user + ' @ ' + U.host(p.url);
    };
})();
