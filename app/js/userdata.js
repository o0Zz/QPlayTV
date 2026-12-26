// What the device keeps for the user: the playlists, the profiles, and for each profile and playlist the
// playback positions, the favourites, what was watched and the last channel.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Store = QP.store;

    // ---------------------------------------------------------------- scope
    // What a user leaves behind is kept per profile and per playlist: 'resume.<profile>.<playlist>'. The first
    // profile has no id, so its keys are the ones of the versions without profiles: 'resume.<playlist>'.
    var scope = { profile: '', playlist: '' };
    var boxes = []; // every Kept, to move them all to another profile or playlist

    function keyOf(base, profile, playlist) { return base + (profile ? '.' + profile : '') + (playlist ? '.' + playlist : ''); }

    // One table of the device, 'kind:id' -> entry, for the profile and the playlist in use. Read once then held
    // in memory: a grid asks for it at every cell it draws, which must never cost a read of the device.
    function Kept(base) {
        this.base = base;
        this.key = base;
        this.mem = null;
        boxes.push(this);
    }

    Kept.prototype.all = function () {
        if (!this.mem) { this.mem = Store.get(this.key, {}); }
        return this.mem;
    };

    Kept.prototype.get = function (kind, id) { return this.all()[kind + ':' + id] || null; };

    Kept.prototype.has = function (kind, id) { return !!this.all()[kind + ':' + id]; };

    // Writes an entry, or removes it when value is undefined. No more than max entries: the oldest go,
    // by age(entry).
    Kept.prototype.put = function (kind, id, value, max, age) {
        var all = this.all(), keys, i;
        if (value === undefined) { delete all[kind + ':' + id]; } else { all[kind + ':' + id] = value; }
        keys = Object.keys(all);
        if (max && keys.length > max) {
            keys.sort(function (x, y) { return age(all[x]) - age(all[y]); });
            for (i = 0; i < keys.length - max; i++) { delete all[keys[i]]; }
        }
        Store.set(this.key, all);
    };

    // The entries of one kind, newest first
    Kept.prototype.list = function (kind) {
        var all = this.all(), out = [], k;
        for (k in all) {
            if (all.hasOwnProperty(k) && all[k].kind === kind) { out.push(all[k]); }
        }
        out.sort(function (x, y) { return y.ts - x.ts; });
        return out;
    };

    Kept.prototype.clear = function () {
        this.mem = null;
        Store.del(this.key);
    };

    function now() { return new Date().getTime(); }

    function tsOf(entry) { return entry.ts; }

    function self(time) { return time; }

    QP.userdata = {
        // Called when a playlist opens and when the profile changes
        setScope: function (profile, playlist) {
            var i;
            scope = { profile: profile, playlist: playlist };
            for (i = 0; i < boxes.length; i++) {
                boxes[i].key = keyOf(boxes[i].base, profile, playlist);
                boxes[i].mem = null;
            }
            Favs.changes++;
            if (QP.taste) { QP.taste.setScope(profile); }
        }
    };

    // ---------------------------------------------------------------- resume positions
    // An entry: { kind, id, ext, name, icon, t, d, cat, genre, ts }
    var RESUME_MAX = 100;
    var resume = new Kept('resume');
    QP.resume = {
        get: function (kind, id) { return resume.get(kind, id); },
        set: function (entry) {
            entry.ts = now();
            resume.put(entry.kind, entry.id, entry, RESUME_MAX, tsOf);
        },
        remove: function (kind, id) { if (resume.has(kind, id)) { resume.put(kind, id); } },
        list: function (kind) { return resume.list(kind); },
        clear: function () { resume.clear(); }
    };

    // ---------------------------------------------------------------- favourites
    // Titles and channels the user marked. An entry holds what a list needs to show it without asking the
    // server: { kind, id, name, icon, rating, ext }.
    var favs = new Kept('fav');
    var Favs = QP.favs = {
        changes: 0, // goes up at each toggle, a list redraws its hearts only then
        has: function (kind, id) { return favs.has(kind, id); },
        // Adds or removes. Returns true when the title is now a favourite.
        toggle: function (entry) {
            var on = !favs.has(entry.kind, entry.id);
            entry.ts = now();
            favs.put(entry.kind, entry.id, on ? entry : undefined);
            Favs.changes++;
            return on;
        },
        list: function (kind) { return favs.list(kind); }
    };

    // ---------------------------------------------------------------- watched
    // Films and episodes played to their end: 'kind:id' -> time of the mark. Lists show a check.
    var WATCHED_MAX = 2000;
    var watched = new Kept('watched');
    QP.watched = {
        all: function () { return watched.all(); },
        has: function (kind, id) { return watched.has(kind, id); },
        add: function (kind, id) { watched.put(kind, id, now(), WATCHED_MAX, self); }
    };

    // ---------------------------------------------------------------- last channel
    // The channel last watched in full screen: { cat: id of its category, id }. For "start on the last channel".
    var last = new Kept('last');
    QP.lastChannel = {
        get: function () { return Store.get(last.key, null); },
        set: function (channel) { Store.set(last.key, channel); }
    };

    // ---------------------------------------------------------------- profiles
    // One per person who watches: { id, name }. Nothing kept = one profile, without id nor name.
    var Profiles = QP.profiles = { MAX: 6 };

    // Deletes what these profiles kept for these playlists
    function forget(profiles, playlistIds) {
        var i, j, k;
        for (i = 0; i < profiles.length; i++) {
            for (j = 0; j < playlistIds.length; j++) {
                for (k = 0; k < boxes.length; k++) { Store.del(keyOf(boxes[k].base, profiles[i].id, playlistIds[j])); }
            }
        }
        for (k = 0; k < boxes.length; k++) { boxes[k].mem = null; }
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
