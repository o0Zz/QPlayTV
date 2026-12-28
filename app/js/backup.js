// The file "qplaytv.json" of a USB stick: what the application keeps, written so that a person can read it and
// write one by hand. Exposed as QP.backup.
//   { "playlists": [ { "name": "Home", "url": "http://host:8080", "user": "me", "pass": "secret" },
//                    { "name": "Free", "url": "http://host/list.m3u" } ],
//     "settings": { "lang": "en", "autoNext": true },          optional
//     "profiles": [...], "profile": "u2", "data": { ... } }    optional, written by a backup
// Only "playlists" is needed. A playlist with "user" is an Xtream Codes account, without it an M3U link.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var Store = QP.store, Prefs = QP.prefs, U = QP.util;

    var KEPT = /^(resume|fav|watched|last|taste)(\.|$)/; // what the profiles leave behind

    var Backup = QP.backup = { FILE: 'qplaytv.json' };

    function settingKeys() { return ['lang'].concat(Prefs.keys()); }

    function isObject(o) { return !!o && typeof o === 'object' && !(o instanceof Array); }

    // The text of the file, for what the device holds now
    Backup.dump = function () {
        var out = { app: 'QPlayTV', format: 1, date: new Date().toISOString(), playlists: [], settings: {} };
        var keys = Store.keys(), i, p, v, data = {};
        var list = QP.playlists.all();
        for (i = 0; i < list.length; i++) {
            p = list[i];
            out.playlists.push(p.type === 'm3u' ? { id: p.id, type: p.type, name: p.name || '', url: p.url } :
                { id: p.id, type: p.type, name: p.name || '', url: p.url, user: p.user, pass: p.pass });
        }
        keys = settingKeys();
        for (i = 0; i < keys.length; i++) {
            v = Store.get(keys[i]);
            if (v !== undefined) { out.settings[keys[i]] = v; }
        }
        if (Store.get('profiles', null)) {
            out.profiles = Store.get('profiles');
            out.profile = Store.get('profile', '');
        }
        keys = Store.keys();
        for (i = 0; i < keys.length; i++) {
            if (KEPT.test(keys[i])) { data[keys[i]] = Store.get(keys[i]); }
        }
        out.data = data;
        return JSON.stringify(out, null, 2);
    };

    // The text of a file -> { playlists, settings, profiles, profile, data }, checked, or null when it holds
    // no playlist that can be used
    Backup.read = function (text) {
        var o, out = { playlists: [], settings: {}, profiles: [], profile: '', data: {} }, used = {}, i, p, q, n = 1, k;
        try { o = JSON.parse(String(text || '').replace(/^\uFEFF/, '')); } catch (e) { return null; }
        if (!isObject(o) || !(o.playlists instanceof Array)) { return null; }
        for (i = 0; i < o.playlists.length; i++) {
            p = o.playlists[i];
            if (!isObject(p) || !U.trim(p.url)) { continue; }
            q = { id: '', type: p.type === 'm3u' || p.type === 'xtream' ? p.type : (p.user ? 'xtream' : 'm3u'), name: U.trim(p.name) };
            if (q.type === 'xtream') {
                if (!p.user || !p.pass) { continue; }
                q.url = QP.api.normalizeUrl(p.url);
                q.user = String(p.user);
                q.pass = String(p.pass);
            } else {
                q.url = U.trim(p.url);
            }
            if (/^p\d+$/.test(p.id) && !used[p.id]) {
                q.id = p.id;
                used[p.id] = true;
            }
            out.playlists.push(q);
        }
        if (!out.playlists.length) { return null; }
        for (i = 0; i < out.playlists.length; i++) { // a file written by hand has no ids
            if (!out.playlists[i].id) {
                while (used['p' + n]) { n++; }
                out.playlists[i].id = 'p' + n;
                used['p' + n] = true;
            }
        }
        if (isObject(o.settings)) { out.settings = o.settings; }
        if (o.profiles instanceof Array) {
            for (i = 0; i < o.profiles.length && out.profiles.length < QP.profiles.MAX; i++) {
                p = o.profiles[i];
                if (isObject(p) && typeof p.id === 'string' && /^(u\d+)?$/.test(p.id)) { out.profiles.push({ id: p.id, name: U.trim(p.name) }); }
            }
            for (i = 0; i < out.profiles.length; i++) {
                if (out.profiles[i].id === o.profile) { out.profile = o.profile; }
            }
        }
        if (isObject(o.data)) {
            for (k in o.data) {
                if (o.data.hasOwnProperty(k) && KEPT.test(k) && isObject(o.data[k])) { out.data[k] = o.data[k]; }
            }
        }
        return out;
    };

    // Replaces what the device holds with what read() gave
    Backup.restore = function (b) {
        var keys = Store.keys(), i, k;
        for (i = 0; i < keys.length; i++) { Store.del(keys[i]); }
        Store.set('playlists', b.playlists);
        keys = settingKeys();
        for (i = 0; i < keys.length; i++) {
            if (b.settings.hasOwnProperty(keys[i])) { Store.set(keys[i], b.settings[keys[i]]); }
        }
        if (b.profiles.length) { Store.set('profiles', b.profiles); }
        if (b.profile) { Store.set('profile', b.profile); }
        for (k in b.data) {
            if (b.data.hasOwnProperty(k)) { Store.set(k, b.data[k]); }
        }
    };

    // Restores, then starts the application again: everything in memory came from what was replaced
    Backup.apply = function (b) {
        Backup.restore(b);
        window.location.reload();
    };
})();
