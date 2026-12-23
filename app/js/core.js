// Helpers, storage, playlists and the catalogue client (Xtream Codes API or M3U file).
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
var QP = window.QP || {};

(function () {
    'use strict';

    // ---------------------------------------------------------------- util
    var U = QP.util = {};

    U.byId = function (id) { return document.getElementById(id); };

    U.esc = function (s) {
        if (s === null || s === undefined) { return ''; }
        return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    };

    U.pad2 = function (n) { return n < 10 ? '0' + n : String(n); };

    U.fmtTime = function (sec) {
        sec = Math.max(0, Math.floor(sec || 0));
        var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
        return (h ? h + ':' + U.pad2(m) : String(m)) + ':' + U.pad2(s);
    };

    U.fmtClock = function (date) { return U.pad2(date.getHours()) + ':' + U.pad2(date.getMinutes()); };

    // "mercredi 23 déc." / "Wednesday 23 Dec"
    U.fmtDay = function (date) {
        return QP.t('date.days').split(',')[date.getDay()] + ' ' + date.getDate() + ' ' + QP.t('date.months').split(',')[date.getMonth()];
    };

    // The decorated background of the day: 'xmas' from 1 December to 1 January, 'halloween' from 18 October
    // to 1 November, 'easter' from the Sunday before Easter to Easter Monday. '' the rest of the year.
    U.season = function (date) {
        var m = date.getMonth() + 1, d = date.getDate(), y = date.getFullYear(), a, b, c, e, g, h, k, n, easter, days;
        if (m === 12 || (m === 1 && d === 1)) { return 'xmas'; }
        if ((m === 10 && d >= 18) || (m === 11 && d === 1)) { return 'halloween'; }
        // Easter Sunday of the Gregorian calendar (Meeus, Jones and Butcher)
        a = y % 19; b = Math.floor(y / 100); c = y % 100;
        e = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
        g = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - e - (c % 4)) % 7;
        h = Math.floor((a + 11 * e + 22 * g) / 451);
        k = e + g - 7 * h + 114;
        n = Math.floor(k / 31);
        easter = new Date(y, n - 1, (k % 31) + 1);
        days = Math.round((new Date(y, m - 1, d).getTime() - easter.getTime()) / 86400000);
        return days >= -7 && days <= 1 ? 'easter' : '';
    };

    // A sorted copy of a list of films or series. mode: 'rating' (best first), 'az', 'za', 'year' (newest
    // first); anything else keeps the order of the server. Items without a mark or a year go last, and two
    // equal items keep their order: old engines do not promise it. By name, a tag in front of the title
    // ("[4K] Avatar", "|FR| Avatar") does not count.
    U.sortItems = function (items, mode) {
        var rows = [], out = [], i, it;
        if (mode !== 'rating' && mode !== 'az' && mode !== 'za' && mode !== 'year') { return items; }
        for (i = 0; i < items.length; i++) {
            it = items[i];
            rows.push({ i: i, it: it, k: mode === 'rating' ? (it.rating || 0) : (mode === 'year' ? (parseInt(it.year, 10) || 0) : U.fold(it.name).replace(/^(\s*[\[(|][^\])|]*[\])|])+/, '').replace(/^[^a-z0-9]+/, '')) });
        }
        rows.sort(function (a, b) {
            if (a.k === b.k) { return a.i - b.i; }
            if (mode === 'az') { return a.k < b.k ? -1 : 1; }
            if (mode === 'za') { return a.k < b.k ? 1 : -1; }
            return b.k - a.k;
        });
        for (i = 0; i < rows.length; i++) { out.push(rows[i].it); }
        return out;
    };

    U.b64utf8 = function (s) {
        if (!s) { return ''; }
        try { return decodeURIComponent(escape(window.atob(s))); } catch (e) { return String(s); }
    };

    var ACCENTS = { 'à': 'a', 'â': 'a', 'ä': 'a', 'é': 'e', 'è': 'e', 'ê': 'e', 'ë': 'e', 'î': 'i', 'ï': 'i', 'ô': 'o', 'ö': 'o', 'ù': 'u', 'û': 'u', 'ü': 'u', 'ç': 'c' };
    U.fold = function (s) {
        return String(s || '').toLowerCase().replace(/[àâäéèêëîïôöùûüç]/g, function (c) { return ACCENTS[c]; });
    };

    // Technical part of an error, for the connection test: "timeout, 15002 ms", "http 404, 120 ms"
    U.errDetail = function (err) {
        var out = String((err && err.code) || '?');
        if (err && err.status) { out += ' ' + err.status; }
        if (err && err.ms !== undefined) { out += ', ' + err.ms + ' ms'; }
        return out;
    };

    U.errMsg = function (err) {
        var code = err && err.code;
        return QP.i18n.has('err.' + code) ? QP.t('err.' + code, err.status) : QP.t('err.unknown');
    };

    // French: 31/12/2027. English: 2027-12-31
    U.fmtDate = function (date) {
        var d = U.pad2(date.getDate()), m = U.pad2(date.getMonth() + 1), y = date.getFullYear();
        return QP.i18n.get() === 'fr' ? d + '/' + m + '/' + y : y + '-' + m + '-' + d;
    };

    U.trim = function (s) { return String(s === null || s === undefined ? '' : s).replace(/^\s+|\s+$/g, ''); };

    U.host = function (url) { return String(url || '').replace(/^https?:\/\//i, '').replace(/[\/?#].*$/, ''); };

    // ---------------------------------------------------------------- store
    var Store = QP.store = {};
    var PREFIX = 'qp.';

    // The keys were named "oz." before the application was renamed: keep what a browser or a TV already holds
    (function () {
        var ls, old = [], i, k;
        try {
            ls = window.localStorage;
            for (i = 0; i < ls.length; i++) {
                k = ls.key(i);
                if (k && k.indexOf('oz.') === 0) { old.push(k); }
            }
            for (i = 0; i < old.length; i++) {
                k = PREFIX + old[i].substring(3);
                if (ls.getItem(k) === null) { ls.setItem(k, ls.getItem(old[i])); }
                ls.removeItem(old[i]);
            }
        } catch (e) { /* storage disabled */ }
    })();

    Store.get = function (key, def) {
        try {
            var raw = window.localStorage.getItem(PREFIX + key);
            return raw === null ? def : JSON.parse(raw);
        } catch (e) { return def; }
    };

    Store.set = function (key, value) {
        try { window.localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch (e) { /* storage full or disabled */ }
    };

    Store.del = function (key) {
        try { window.localStorage.removeItem(PREFIX + key); } catch (e) { /* ignore */ }
    };

    // ---------------------------------------------------------------- resume positions
    var Resume = QP.resume = {};
    var RESUME_MAX = 100;
    var resumeKey = 'resume';

    // One set of positions per playlist: the same id is another title in another playlist
    Resume.setScope = function (playlistId) { resumeKey = 'resume.' + playlistId; };

    Resume.all = function () { return Store.get(resumeKey, {}); };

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

    Resume.clear = function () { Store.del(resumeKey); };

    // ---------------------------------------------------------------- favourites
    // Titles the user marked, per playlist like the playback positions. An entry holds what a list needs to
    // show it without asking the server: { kind, id, name, icon, rating, ext }.
    var Favs = QP.favs = {};
    var favKey = 'fav';

    Favs.setScope = function (playlistId) { favKey = 'fav.' + playlistId; };

    Favs.all = function () { return Store.get(favKey, {}); };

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
    };

    Playlists.label = function (p) {
        if (p.name) { return p.name; }
        return p.type === 'm3u' ? U.host(p.url) : p.user + ' @ ' + U.host(p.url);
    };

    // ---------------------------------------------------------------- M3U playlist
    // Everything comes from one file: it is loaded and sorted once, then served from memory.
    var VIDEO_EXT = /\.(mp4|mkv|avi|mov|wmv|flv|webm|mpg|mpeg|m4v)$/i;
    var EPISODE = /^(.*?)[\s._-]*S(\d{1,2})[\s._-]*E(\d{1,3})\b[\s._-]*(.*)$/i;

    function m3uBucket() { return { cats: [], byCat: {}, all: [], catIds: {} }; }

    function m3uAdd(bucket, group, item) {
        var id = bucket.catIds.hasOwnProperty(group) ? bucket.catIds[group] : null;
        if (id === null) {
            id = 'g' + bucket.cats.length;
            bucket.catIds[group] = id;
            bucket.cats.push({ id: id, name: group || QP.t('pl.nogroup') });
            bucket.byCat[id] = [];
        }
        bucket.byCat[id].push(item);
        bucket.all.push(item);
    }

    function m3uParse(text) {
        var lines = String(text || '').split(/\r?\n/), m = { live: m3uBucket(), vod: m3uBucket(), series: m3uBucket(), urls: [], shows: {} };
        var i, line, info = null, group = '', cut, path, ext, ep, name, key, show, season, s, id, isVideo;
        var attr = /([a-zA-Z0-9_-]+)="([^"]*)"/g, match;

        for (i = 0; i < lines.length; i++) {
            line = U.trim(lines[i]);
            if (!line) { continue; }
            if (line.indexOf('#EXTINF') === 0) {
                info = { name: '', icon: '', group: '' };
                attr.lastIndex = 0;
                while ((match = attr.exec(line)) !== null) {
                    if (match[1] === 'tvg-logo') { info.icon = match[2]; } else if (match[1] === 'group-title') { info.group = match[2]; } else if (match[1] === 'tvg-name' && !info.name) { info.name = match[2]; }
                }
                cut = line.lastIndexOf('",');
                cut = cut >= 0 ? cut + 2 : line.indexOf(',') + 1;
                if (cut > 0 && U.trim(line.substr(cut))) { info.name = U.trim(line.substr(cut)); }
                continue;
            }
            if (line.indexOf('#EXTGRP:') === 0) {
                group = U.trim(line.substr(8));
                continue;
            }
            if (line.charAt(0) === '#') { continue; }

            // A line without '#' is the address of the entry described just above
            if (!info) { info = { name: '', icon: '', group: '' }; }
            path = line.replace(/[?#].*$/, '');
            ext = VIDEO_EXT.exec(path);
            name = info.name || path.replace(/^.*\//, '');
            id = m.urls.length;
            m.urls.push(line);
            isVideo = !!ext || /\/(movie|series)\//i.test(path);
            ep = isVideo ? EPISODE.exec(name) : null;

            if (/\/series\//i.test(path) || ep) {
                key = (info.group || group) + '\n' + (ep ? U.trim(ep[1]) || name : name);
                show = m.shows.hasOwnProperty(key) ? m.shows[key] : null;
                if (!show) {
                    show = m.shows[key] = { item: { id: 's' + id, name: ep ? U.trim(ep[1]) || name : name, icon: info.icon, rating: 0, plot: '', genre: '', year: '' }, seasons: {} };
                    m.shows['#' + show.item.id] = show;
                    m3uAdd(m.series, info.group || group, show.item);
                }
                season = ep ? parseInt(ep[2], 10) : 1;
                s = show.seasons[season] = show.seasons[season] || [];
                s.push({ id: id, num: ep ? parseInt(ep[3], 10) : s.length + 1, title: ep ? U.trim(ep[4]) : '', ext: ext ? ext[1].toLowerCase() : 'mp4', duration: 0 });
            } else if (isVideo) {
                m3uAdd(m.vod, info.group || group, { id: id, name: name, icon: info.icon, rating: 0, ext: ext ? ext[1].toLowerCase() : 'mp4' });
            } else {
                m3uAdd(m.live, info.group || group, { id: id, name: name, icon: info.icon, num: m.live.all.length + 1 });
            }
            info = null;
        }
        return m;
    }

    function m3uSeasons(show) {
        var out = [], k;
        for (k in show.seasons) {
            if (show.seasons.hasOwnProperty(k)) {
                show.seasons[k].sort(function (a, b) { return a.num - b.num; });
                out.push({ num: parseInt(k, 10) || 0, episodes: show.seasons[k] });
            }
        }
        out.sort(function (a, b) { return a.num - b.num; });
        return out;
    }

    // ---------------------------------------------------------------- catalogue (Xtream Codes API or M3U file)
    var Api = QP.api = { account: null, cache: {}, m3u: null, info: null };

    // Address of the built-in demo playlist (js/demo.js), stored like any M3U link
    Api.DEMO_URL = 'demo:';

    function isM3u() { return Api.account && Api.account.type === 'm3u'; }

    // Journal of the requests, shown by the connection test. Never an address, a user name nor a password:
    // only the name of the request, its result, its size and its duration.
    QP.logs = [];
    QP.log = function (text) {
        var d = new Date();
        QP.logs.push(U.pad2(d.getHours()) + ':' + U.pad2(d.getMinutes()) + ':' + U.pad2(d.getSeconds()) + '  ' + text);
        if (QP.logs.length > 40) { QP.logs.shift(); }
    };

    function logRequest(what, t0, err, size) {
        var ms = new Date().getTime() - t0;
        if (err) { err.ms = ms; }
        QP.log(what + ': ' + (err ? 'ERROR ' + U.errDetail(err) : 'OK, ' + (size >= 1048576 ? (size / 1048576).toFixed(1) + ' MB' : Math.ceil(size / 1024) + ' kB') + ', ' + ms + ' ms'));
    }

    function get(url, timeoutMs, cb) {
        var xhr = new XMLHttpRequest(), done = false, timer, t0 = new Date().getTime();

        function finish(err, text) {
            if (done) { return; }
            done = true;
            clearTimeout(timer);
            logRequest(url === Api.DEMO_URL ? 'built-in playlist' : 'playlist file', t0, err, text ? text.length : 0);
            cb(err, text);
        }

        // The demo playlist is inside the package: no request
        if (url === Api.DEMO_URL) {
            setTimeout(function () { finish(null, QP.demoPlaylist || ''); }, 0);
            return;
        }

        timer = setTimeout(function () {
            finish({ code: 'timeout' });
            try { xhr.abort(); } catch (e) { /* ignore */ }
        }, timeoutMs);

        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4) { return; }
            if (xhr.status === 200) { return finish(null, xhr.responseText); }
            if (xhr.status === 401 || xhr.status === 403) { return finish({ code: 'auth' }); }
            if (xhr.status === 429) { return finish({ code: 'locked' }); }
            if (xhr.status === 0) { return finish({ code: 'network' }); }
            finish({ code: 'http', status: xhr.status });
        };

        try {
            xhr.open('GET', url, true);
            xhr.send(null);
        } catch (e) {
            finish({ code: 'network' });
        }
    }

    // Checks the playlist and makes it ready: login for Xtream, download and sorting for M3U
    Api.connect = function (cb) {
        var account = Api.account;
        if (!isM3u()) { return Api.login(cb); }
        get(account.url, 120000, function (err, text) {
            var m;
            if (err) { return cb(err); }
            try { m = m3uParse(text); } catch (e) { return cb({ code: 'parse' }); }
            if (!m.urls.length) { return cb({ code: 'empty' }); }
            if (Api.account === account) { Api.m3u = m; }
            cb(null);
        });
    };

    // Steps of a connection, in order: the account (or the M3U file), then the categories of each section.
    // deep: also every channel, film and series, for the connection test. run(cb) gives cb(err, count).
    Api.steps = function (deep) {
        var out = [], types = ['live', 'vod', 'series'], i;
        function cats(type) {
            return function (cb) { Api.categories(type, function (err, list) { cb(err, list ? list.length : 0); }); };
        }
        function streams(type) {
            return function (cb) { Api.streams(type, null, function (err, list) { cb(err, list ? list.length : 0); }); };
        }
        out.push({ key: isM3u() ? 'm3u' : 'login', run: function (cb) {
            Api.connect(function (err) { cb(err, isM3u() && Api.m3u ? Api.m3u.urls.length : null); });
        } });
        for (i = 0; i < types.length; i++) {
            out.push({ key: 'cats.' + types[i], run: cats(types[i]) });
            if (deep) { out.push({ key: 'streams.' + types[i], run: streams(types[i]) }); }
        }
        return out;
    };

    // Runs the steps one after the other. onStep(index) at each change: a step has state 'run', 'ok' or
    // 'fail', then err, count and ms. A failure of the first step stops everything: nothing else can work.
    // alive(): false once the caller gave up, nothing is called any more.
    Api.runSteps = function (steps, alive, onStep, cb) {
        var i = 0;
        function next() {
            var step = steps[i], t0 = new Date().getTime();
            if (!step) { return cb(); }
            step.state = 'run';
            onStep(i);
            step.run(function (err, count) {
                if (!alive()) { return; }
                step.state = err ? 'fail' : 'ok';
                step.err = err;
                step.count = count;
                step.ms = new Date().getTime() - t0;
                onStep(i);
                if (err && i === 0) { return cb(); }
                i++;
                next();
            });
        }
        next();
    };

    Api.normalizeUrl = function (url) {
        url = String(url || '').replace(/^\s+|\s+$/g, '');
        if (!url) { return ''; }
        if (!/^https?:\/\//i.test(url)) { url = 'http://' + url; }
        url = url.replace(/\/(player_api|get|xmltv)\.php.*$/i, '');
        return url.replace(/\/+$/, '');
    };

    // Server address from the three fields of the add screen. An empty port is the default one of the
    // protocol (80 for http, 443 for https). An address typed or pasted whole ("https://host:8443/") wins.
    Api.buildUrl = function (proto, host, port) {
        var m;
        host = String(host || '').replace(/^\s+|\s+$/g, '');
        port = String(port || '').replace(/[^0-9]/g, '');
        m = /^(https?):\/\//i.exec(host);
        if (m) {
            proto = m[1].toLowerCase();
            host = host.substring(m[0].length);
        }
        host = host.replace(/\/.*$/, '');
        m = /:(\d+)$/.exec(host);
        if (m) {
            port = m[1];
            host = host.substring(0, host.length - m[0].length);
        }
        if (!host) { return ''; }
        if (port === (proto === 'https' ? '443' : '80')) { port = ''; }
        return proto + '://' + host + (port ? ':' + port : '');
    };

    Api.setAccount = function (account) {
        Api.account = account;
        Api.cache = {};
        Api.m3u = null;
        Api.info = null;
    };

    Api.clearCache = function () { Api.cache = {}; };

    Api.request = function (params, cb, timeoutMs) {
        var a = Api.account, k, xhr, timer, done = false, t0 = new Date().getTime();
        var qs = 'username=' + encodeURIComponent(a.user) + '&password=' + encodeURIComponent(a.pass);
        for (k in params) {
            if (params.hasOwnProperty(k) && params[k] !== null && params[k] !== undefined) {
                qs += '&' + k + '=' + encodeURIComponent(params[k]);
            }
        }

        function finish(err, data, size) {
            if (done) { return; }
            done = true;
            clearTimeout(timer);
            logRequest('player_api.php ' + (params.action || 'login') + (params.category_id ? ' (category)' : ''), t0, err, size || 0);
            cb(err, data);
        }

        xhr = new XMLHttpRequest();
        timer = setTimeout(function () {
            finish({ code: 'timeout' });
            try { xhr.abort(); } catch (e) { /* ignore */ }
        }, timeoutMs || 30000);

        xhr.onreadystatechange = function () {
            var data;
            if (xhr.readyState !== 4) { return; }
            if (xhr.status === 200) {
                try { data = JSON.parse(xhr.responseText); } catch (e) { return finish({ code: 'parse' }); }
                return finish(null, data, xhr.responseText.length);
            }
            if (xhr.status === 401 || xhr.status === 403) { return finish({ code: 'auth' }); }
            if (xhr.status === 429) { return finish({ code: 'locked' }); }
            if (xhr.status === 0) { return finish({ code: 'network' }); }
            finish({ code: 'http', status: xhr.status });
        };

        try {
            xhr.open('GET', a.url + '/player_api.php?' + qs, true);
            xhr.send(null);
        } catch (e) {
            finish({ code: 'network' });
        }
    };

    Api.cached = function (key, params, map, cb, timeoutMs) {
        if (Api.cache[key]) { return cb(null, Api.cache[key]); }
        var account = Api.account;
        Api.request(params, function (err, data) {
            if (err) { return cb(err); }
            var value;
            try { value = map(data); } catch (e) { return cb({ code: 'parse' }); }
            if (Api.account === account) { Api.cache[key] = value; }
            cb(null, value);
        }, timeoutMs);
    };

    Api.login = function (cb) {
        Api.request({}, function (err, data) {
            if (err) { return cb(err); }
            var u = data && data.user_info;
            if (!u || String(u.auth) === '0') { return cb({ code: 'auth' }); }
            // exp: end of the subscription in seconds since 1970, 0 when the server gives none
            Api.info = { exp: parseInt(u.exp_date, 10) || 0, status: String(u.status || ''), max: parseInt(u.max_connections, 10) || 0, active: parseInt(u.active_cons, 10) || 0 };
            cb(null, data);
        }, 15000);
    };

    var ACTIONS = {
        live: { cats: 'get_live_categories', streams: 'get_live_streams' },
        vod: { cats: 'get_vod_categories', streams: 'get_vod_streams' },
        series: { cats: 'get_series_categories', streams: 'get_series' }
    };

    function asArray(data) {
        var out = [], k;
        if (Object.prototype.toString.call(data) === '[object Array]') { return data; }
        if (data && typeof data === 'object') {
            for (k in data) { if (data.hasOwnProperty(k)) { out.push(data[k]); } }
        }
        return out;
    }

    function rating(v) {
        var n = parseFloat(v);
        return isNaN(n) ? 0 : n;
    }

    // The year of a film: its own field where the server has one, else a year between brackets in its name
    function yearOf(s) {
        var m = /^(19|20)[0-9]{2}/.exec(String(s.year || s.releaseDate || s.release_date || '')) || /[(\[]((19|20)[0-9]{2})[)\]]/.exec(String(s.name || ''));
        return m ? (m[1].length === 4 ? m[1] : m[0]) : '';
    }

    function mapStreams(type, data) {
        var list = asArray(data), out = [], i, s;
        for (i = 0; i < list.length; i++) {
            s = list[i];
            if (!s) { continue; }
            if (type === 'series') {
                out.push({ cat: String(s.category_id), id: s.series_id, name: s.name || '', icon: s.cover || '', rating: rating(s.rating), plot: s.plot || '', genre: s.genre || '', year: yearOf(s) });
            } else if (type === 'vod') {
                out.push({ cat: String(s.category_id), id: s.stream_id, name: s.name || '', icon: s.stream_icon || '', rating: rating(s.rating), year: yearOf(s), ext: s.container_extension || 'mp4' });
            } else {
                out.push({ cat: String(s.category_id), id: s.stream_id, name: s.name || '', icon: s.stream_icon || '', num: s.num || (i + 1) });
            }
        }
        return out;
    }

    Api.categories = function (type, cb) {
        if (isM3u()) { return cb(null, Api.m3u[type].cats); }
        Api.cached('cats:' + type, { action: ACTIONS[type].cats }, function (data) {
            var list = asArray(data), out = [], i;
            for (i = 0; i < list.length; i++) {
                if (list[i]) { out.push({ id: String(list[i].category_id), name: list[i].category_name || '' }); }
            }
            return out;
        }, cb);
    };

    // categoryId null: every stream of this type (can be large, longer timeout)
    Api.streams = function (type, categoryId, cb) {
        if (isM3u()) { return cb(null, categoryId === null ? Api.m3u[type].all : (Api.m3u[type].byCat[categoryId] || [])); }
        var params = { action: ACTIONS[type].streams };
        if (categoryId !== null) { params.category_id = categoryId; }
        Api.cached('streams:' + type + ':' + (categoryId === null ? '*' : categoryId), params, function (data) {
            return mapStreams(type, data);
        }, cb, categoryId === null ? 90000 : 45000);
    };

    // Number of titles per category: { categoryId: count, '*': total }. Xtream gives no count with its
    // categories: this reads the whole list of the section once (kept in memory, also used by the search).
    // Never on the path of the display: the caller shows the categories first and adds the numbers after.
    Api.counts = function (type, cb) {
        var key = 'counts:' + type, account = Api.account;
        if (Api.cache[key]) { return cb(null, Api.cache[key]); }
        Api.streams(type, null, function (err, list) {
            var out = { '*': 0 }, i, id, k;
            if (err) { return cb(err); }
            out['*'] = list.length;
            if (isM3u()) {
                for (k in Api.m3u[type].byCat) {
                    if (Api.m3u[type].byCat.hasOwnProperty(k)) { out[k] = Api.m3u[type].byCat[k].length; }
                }
            } else {
                for (i = 0; i < list.length; i++) {
                    id = list[i].cat;
                    out[id] = (out[id] || 0) + 1;
                }
            }
            if (Api.account === account) { Api.cache[key] = out; }
            cb(null, out);
        });
    };

    Api.vodInfo = function (id, cb) {
        if (isM3u()) { return cb(null, { plot: '', genre: '', cast: '', director: '', year: '', rating: 0, duration: 0, poster: '', backdrop: '', ext: '' }); }
        Api.cached('vod:' + id, { action: 'get_vod_info', vod_id: id }, function (data) {
            var info = (data && data.info) || {}, movie = (data && data.movie_data) || {};
            var backdrop = info.backdrop_path;
            if (backdrop && typeof backdrop !== 'string') { backdrop = backdrop[0]; }
            return {
                plot: info.plot || info.description || '',
                genre: info.genre || '',
                cast: info.cast || info.actors || '',
                director: info.director || '',
                year: /^(19[0-9]{2}|20[0-9]{2})/.test(String(info.releasedate || '')) && String(info.releasedate).substr(0, 4) !== '1970' ? String(info.releasedate).substr(0, 4) : '',
                rating: rating(info.rating),
                duration: parseInt(info.duration_secs, 10) || 0,
                poster: info.cover_big || info.movie_image || '',
                backdrop: backdrop || '',
                ext: movie.container_extension || ''
            };
        }, cb);
    };

    Api.seriesInfo = function (id, cb) {
        var show;
        if (isM3u()) {
            show = Api.m3u.shows['#' + id];
            return cb(null, { plot: '', genre: '', cast: '', rating: 0, poster: '', seasons: show ? m3uSeasons(show) : [] });
        }
        Api.cached('series:' + id, { action: 'get_series_info', series_id: id }, function (data) {
            var info = (data && data.info) || {}, eps = (data && data.episodes) || {}, seasons = [], k, i, list, e, einfo, episodes;
            for (k in eps) {
                if (!eps.hasOwnProperty(k)) { continue; }
                list = asArray(eps[k]);
                episodes = [];
                for (i = 0; i < list.length; i++) {
                    e = list[i];
                    if (!e) { continue; }
                    einfo = (e.info && typeof e.info === 'object') ? e.info : {};
                    episodes.push({ id: e.id, num: parseInt(e.episode_num, 10) || (i + 1), title: e.title || '', ext: e.container_extension || 'mp4', duration: parseInt(einfo.duration_secs, 10) || 0 });
                }
                episodes.sort(function (a, b) { return a.num - b.num; });
                if (episodes.length) { seasons.push({ num: parseInt(k, 10) || 0, episodes: episodes }); }
            }
            seasons.sort(function (a, b) { return a.num - b.num; });
            return { plot: info.plot || '', genre: info.genre || '', cast: info.cast || '', rating: rating(info.rating), poster: info.cover || '', seasons: seasons };
        }, cb);
    };

    // Not cached here: the caller keeps what it needs, programmes change with time
    Api.shortEpg = function (streamId, cb) {
        if (isM3u()) { return cb(null, []); } // an M3U file carries no programme guide
        Api.request({ action: 'get_short_epg', stream_id: streamId, limit: 6 }, function (err, data) {
            if (err) { return cb(err); }
            var list = asArray(data && data.epg_listings), out = [], i, p;
            for (i = 0; i < list.length; i++) {
                p = list[i];
                if (!p) { continue; }
                out.push({ title: U.b64utf8(p.title), desc: U.b64utf8(p.description), start: parseInt(p.start_timestamp, 10) || 0, stop: parseInt(p.stop_timestamp, 10) || 0 });
            }
            cb(null, out);
        }, 15000);
    };

    // kind: 'live', 'vod' or 'series' (an episode)
    Api.streamUrl = function (kind, id, ext) {
        var a = Api.account, folder = kind === 'vod' ? 'movie' : kind;
        if (isM3u()) { return Api.m3u.urls[id]; }
        return a.url + '/' + folder + '/' + encodeURIComponent(a.user) + '/' + encodeURIComponent(a.pass) + '/' + id + '.' + (ext || 'ts');
    };
})();
