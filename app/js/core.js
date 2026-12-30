// Helpers, storage, the journal of the requests and the HTTP client.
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
    // first), 'age' (for the youngest first); anything else keeps the order of the server. Items without a
    // mark, a year or an age go last, and two
    // equal items keep their order: old engines do not promise it. By name, a tag in front of the title
    // ("[4K] Avatar", "|FR| Avatar") does not count.
    // The lowest age first in an order where the highest key comes first; unknown ages after age 99
    function ageKey(age) {
        var n = parseInt(age, 10);
        return isNaN(n) ? -100 : -n;
    }

    U.sortItems = function (items, mode) {
        var rows = [], out = [], i, it;
        if (mode !== 'rating' && mode !== 'az' && mode !== 'za' && mode !== 'year' && mode !== 'age') { return items; }
        for (i = 0; i < items.length; i++) {
            it = items[i];
            rows.push({ i: i, it: it, k: mode === 'rating' ? (it.rating || 0) : (mode === 'year' ? (parseInt(it.year, 10) || 0) : (mode === 'age' ? ageKey(it.age) : U.fold(it.name).replace(/^(\s*[\[(|][^\])|]*[\])|])+/, '').replace(/^[^a-z0-9]+/, ''))) });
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

    // In the way of the language ('date.format'). French: 31/12/2027. English: 2027-12-31
    U.fmtDate = function (date) {
        var d = U.pad2(date.getDate()), m = U.pad2(date.getMonth() + 1), y = date.getFullYear();
        return QP.t('date.format').replace('d', d).replace('m', m).replace('y', y);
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

    // Every key the application holds
    Store.keys = function () {
        var out = [], i, k;
        try {
            for (i = 0; i < window.localStorage.length; i++) {
                k = window.localStorage.key(i);
                if (k && k.indexOf(PREFIX) === 0) { out.push(k.substring(PREFIX.length)); }
            }
        } catch (e) { /* storage disabled */ }
        return out;
    };

    Store.del = function (key) {
        try { window.localStorage.removeItem(PREFIX + key); } catch (e) { /* ignore */ }
    };

    // ---------------------------------------------------------------- journal
    // Journal of the requests, shown by the connection test. Never an address, a user name nor a password:
    // only the name of the request, its result, its size and its duration.
    QP.logs = [];
    QP.log = function (text) {
        var d = new Date();
        QP.logs.push(U.pad2(d.getHours()) + ':' + U.pad2(d.getMinutes()) + ':' + U.pad2(d.getSeconds()) + '  ' + text);
        if (QP.logs.length > 40) { QP.logs.shift(); }
    };

    QP.logRequest = function (what, t0, err, size) {
        var ms = new Date().getTime() - t0;
        if (err) { err.ms = ms; }
        QP.log(what + ': ' + (err ? 'ERROR ' + U.errDetail(err) : 'OK, ' + (size >= 1048576 ? (size / 1048576).toFixed(1) + ' MB' : Math.ceil(size / 1024) + ' kB') + ', ' + ms + ' ms'));
    };

    // ---------------------------------------------------------------- http
    // One GET request with a timeout. o: { timeout: ms, label: its name in the journal (never the address),
    // parse: function (text) -> value, optional }. cb(err, value): err.code is 'timeout', 'auth', 'locked',
    // 'network', 'blocked', 'http' (with err.status) or 'parse'.
    QP.http = {};

    // The application opened as a web page (PC browser), the server being another site: the browser hides
    // the answers that do not carry the header Access-Control-Allow-Origin, and all a request sees is a
    // failure. Many servers send that header with their good answers and not with a refusal: a wrong
    // password then looks like a dead server. A second request, of the kind that may be sent but never
    // read, tells the two apart. cb(true): the server answered. An application installed on a TV is not
    // a web page: nothing is hidden from it, and it never comes here.
    function hiddenAnswer(url, cb) {
        var here = window.location;
        if (!/^https?:$/.test(here.protocol) || !window.fetch || url.indexOf(here.protocol + '//' + here.host + '/') === 0) { return cb(false); }
        window.fetch(url, { mode: 'no-cors' }).then(function () { cb(true); }, function () { cb(false); });
    }

    QP.http.get = function (url, o, cb) {
        var xhr = new XMLHttpRequest(), done = false, timer, t0 = new Date().getTime();

        function finish(err, text) {
            var value = text;
            if (done) { return; }
            done = true;
            clearTimeout(timer);
            if (!err && o.parse) {
                try { value = o.parse(text); } catch (e) { err = { code: 'parse' }; }
            }
            QP.logRequest(o.label, t0, err, text ? text.length : 0);
            cb(err, err ? undefined : value);
        }

        timer = setTimeout(function () {
            finish({ code: 'timeout' });
            try { xhr.abort(); } catch (e) { /* ignore */ }
        }, o.timeout || 30000);

        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4) { return; }
            if (xhr.status === 200) { return finish(null, xhr.responseText); }
            if (xhr.status === 401 || xhr.status === 403) { return finish({ code: 'auth' }); }
            if (xhr.status === 429) { return finish({ code: 'locked' }); }
            if (xhr.status === 0) {
                return hiddenAnswer(url, function (answered) { finish({ code: answered ? 'blocked' : 'network' }); });
            }
            finish({ code: 'http', status: xhr.status });
        };

        try {
            xhr.open('GET', url, true);
            xhr.send(null);
        } catch (e) {
            finish({ code: 'network' });
        }
    };
})();
