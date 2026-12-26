// What the device keeps for the user: the playlists, the profiles, and for each profile and playlist the
// playback positions, the favourites, what was watched and the last channel.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Store = QP.store;

    // ---------------------------------------------------------------- scope
    // What a user leaves behind is kept per profile and per playlist: 'resume.<profile>.<playlist>'. The first
    // profile has no id, so its keys are the ones of the versions without profiles: 'resume.<playlist>'.
    var BASES = ['resume', 'fav', 'watched', 'last'];
    var scope = { profile: '', playlist: '' };

    function keyOf(base, profile, playlist) { return base + (profile ? '.' + profile : '') + (playlist ? '.' + playlist : ''); }

    QP.userdata = {
        // Called when a playlist opens and when the profile changes
        setScope: function (profile, playlist) {
            scope = { profile: profile, playlist: playlist };
            resumeKey = keyOf('resume', profile, playlist);
            favKey = keyOf('fav', profile, playlist);
            watchedKey = keyOf('watched', profile, playlist);
            lastKey = keyOf('last', profile, playlist);
            resumeMem = favMem = watchedMem = null;
            Favs.changes++;
            if (QP.taste) { QP.taste.setScope(profile); }
        }
    };

    // ---------------------------------------------------------------- resume positions
    var Resume = QP.resume = {};
    var RESUME_MAX = 100;
    var resumeKey = 'resume';
    var resumeMem = null; // what the device holds, read once: a grid asks for it at every poster it draws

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
        get: function () { return Store.get(lastKey, null); },
        set: function (channel) { Store.set(lastKey, channel); }
    };

    // ---------------------------------------------------------------- watched
    // Films and episodes played to their end, per playlist: 'kind:id' -> time of the mark. Lists show a check.
    var Watched = QP.watched = {};
    var WATCHED_MAX = 2000;
    var watchedKey = 'watched';
    var watchedMem = null; // read once, as the positions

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

    // ---------------------------------------------------------------- profiles
    // One per person who watches: { id, name }. Nothing kept = one profile, without id nor name.
    var Profiles = QP.profiles = { MAX: 6 };

    // Deletes what these profiles kept for these playlists
    function forget(profiles, playlistIds) {
        var i, j, k;
        for (i = 0; i < profiles.length; i++) {
            for (j = 0; j < playlistIds.length; j++) {
                for (k = 0; k < BASES.length; k++) { Store.del(keyOf(BASES[k], profiles[i].id, playlistIds[j])); }
            }
        }
        resumeMem = favMem = watchedMem = null;
    }

    Profiles.all = function () {
        var list = Store.get('profiles', null);
        return list && list.length ? list : [{ id: '', name: '' }];
    };

    Profiles.current = function () {
        var list = Profiles.all(), id = Store.get('profile', ''), i;
        for (i = 0; i < list.length; i++) { if (list[i].id === id) { return list[i]; } }
        return list[0];
    };

    Profiles.label = function (p) { return p.name || QP.t('profile.first'); };

    // Returns the new profile, or null when there are already as many as allowed
    Profiles.add = function (name) {
        var list = Profiles.all(), used = {}, n = 2, i, p;
        if (list.length >= Profiles.MAX) { return null; }
        for (i = 0; i < list.length; i++) { used[list[i].id] = true; }
        while (used['u' + n]) { n++; }
        p = { id: 'u' + n, name: name };
        list.push(p);
        Store.set('profiles', list);
        return p;
    };

    Profiles.rename = function (id, name) {
        var list = Profiles.all(), i;
        for (i = 0; i < list.length; i++) { if (list[i].id === id) { list[i].name = name; } }
        Store.set('profiles', list);
    };

    // The first profile stays: it holds what was kept before there were profiles
    Profiles.remove = function (id) {
        var list = Profiles.all(), out = [], gone = [], playlists = Playlists.all(), ids = [], i;
        if (!id) { return false; }
        for (i = 0; i < list.length; i++) { (list[i].id === id ? gone : out).push(list[i]); }
        for (i = 0; i < playlists.length; i++) { ids.push(playlists[i].id); }
        Store.set('profiles', out);
        forget(gone, ids);
        Store.del('taste.' + id);
        if (Store.get('profile', '') === id) { Profiles.use(''); }
        return true;
    };

    // Makes it the profile in use, for the playlist that is open
    Profiles.use = function (id) {
        if (id) { Store.set('profile', id); } else { Store.del('profile'); }
        QP.userdata.setScope(Profiles.current().id, scope.playlist);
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
        forget(Profiles.all(), [id]);
    };

    Playlists.label = function (p) {
        if (p.name) { return p.name; }
        return p.type === 'm3u' ? U.host(p.url) : p.user + ' @ ' + U.host(p.url);
    };
})();
