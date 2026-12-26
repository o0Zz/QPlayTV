// QP.taste: what kind of films the user watches, and the films suggested from it.
// One taste per profile, for every playlist: weights per category name and per genre, kept under one key. A film
// started, watched to its end or kept as a favourite adds to the weight of its category and genres.
// Nothing here runs at start nor while a video plays: the suggestions are worked out when the user opens
// their category, from the list of films already in memory. No request of its own.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Store = QP.store;

    var KEY = 'taste'; // 'taste.<profile>' for the profiles after the first one
    var MAX = 60; // films suggested at most: ten lines of the grid

    var Taste = QP.taste = {};

    Taste.setScope = function (profile) {
        KEY = 'taste' + (profile ? '.' + profile : '');
        mem = null;
    };
    var mem = null; // { c: { category name: weight }, g: { genre: weight } }, read once

    function all() {
        if (!mem) {
            mem = Store.get(KEY, null) || {};
            if (!mem.c || typeof mem.c !== 'object') { mem.c = {}; }
            if (!mem.g || typeof mem.g !== 'object') { mem.g = {}; }
        }
        return mem;
    }

    // "Science-Fiction " and "science-fiction" of two providers are one entry
    function norm(text) { return U.trim(U.fold(text)).replace(/\s+/g, ' '); }

    // "Action, Aventure / Drame" -> ['action', 'aventure', 'drame']
    function genres(text) {
        var parts = String(text || '').split(/[,\/|]/), out = [], i, g;
        for (i = 0; i < parts.length; i++) {
            g = norm(parts[i]);
            if (g && out.indexOf(g) < 0) { out.push(g); }
        }
        return out;
    }

    function weight(table, key) { return key && table.hasOwnProperty(key) ? table[key] : 0; }

    function add(table, key, w) {
        var v;
        if (!key || key === '__proto__') { return; }
        v = weight(table, key) + w;
        if (v > 0) { table[key] = v; } else { delete table[key]; }
    }

    // film: { cat: id of its category in the open playlist, genre: text or nothing }.
    // weight: 1 started, 2 watched to the end, 3 favourite, -3 favourite removed.
    Taste.note = function (film, w) {
        var api = QP.api;
        if (!film || !api.source) { return; }
        api.categories('vod', function (err, cats) { // already in memory: the film comes from that list
            var t = all(), i, g = genres(film.genre);
            for (i = 0; !err && i < cats.length; i++) {
                if (String(cats[i].id) === String(film.cat)) { add(t.c, norm(cats[i].name), w); }
            }
            for (i = 0; i < g.length; i++) { add(t.g, g[i], w); }
            Store.set(KEY, t);
        });
    };

    Taste.empty = function () {
        var t = all(), k;
        for (k in t.c) { if (t.c.hasOwnProperty(k)) { return false; } }
        for (k in t.g) { if (t.g.hasOwnProperty(k)) { return false; } }
        return true;
    };

    // cb(err, films): the films of the open playlist whose category or genre the user watches, best rated
    // first. Left out: films watched, films in progress, films without a rating.
    Taste.suggest = function (cb) {
        var api = QP.api, t = all();
        api.categories('vod', function (err, cats) {
            if (err) { return cb(err); }
            api.streams('vod', null, function (err2, items) {
                var names = {}, rows = [], out = [], i, j, it, w, g;
                if (err2) { return cb(err2); }
                for (i = 0; i < cats.length; i++) { names['c' + cats[i].id] = norm(cats[i].name); }
                for (i = 0; i < items.length; i++) {
                    it = items[i];
                    if (!(it.rating > 0)) { continue; }
                    w = weight(t.c, names['c' + it.cat]);
                    if (it.genre) {
                        g = genres(it.genre);
                        for (j = 0; j < g.length; j++) { w += weight(t.g, g[j]); }
                    }
                    if (w <= 0 || QP.watched.has('vod', it.id) || QP.resume.get('vod', it.id)) { continue; }
                    rows.push({ i: i, it: it, w: w });
                }
                // Stars first; then the kind watched most; then the order of the server (old engines do
                // not keep the order of equal items by themselves)
                rows.sort(function (a, b) { return (b.it.rating - a.it.rating) || (b.w - a.w) || (a.i - b.i); });
                for (i = 0; i < rows.length && i < MAX; i++) { out.push(rows[i].it); }
                cb(null, out);
            });
        });
    };
})();
