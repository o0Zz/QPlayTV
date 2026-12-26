// QP.api: the catalogue of the playlist in use. The screens only know this object; what answers behind it
// is a source, one per kind of playlist (sources/xtream.js, sources/m3u.js), all with the same interface:
//   stepKey                              name of the first step of a connection ('login', 'm3u')
//   connect(cb(err, count, info))        checks the playlist and makes it ready; count: entries found or
//                                        null, info: facts about the account ({ exp, ... }) or null
//   categories(type, cb), streams(type, categoryId, cb), vodInfo(id, cb), seriesInfo(id, cb),
//   shortEpg(streamId, cb), epg(streamId, cb), streamUrl(kind, id, ext), clearCache()
// type is 'live', 'vod' or 'series'. A stream carries cat, the id of its category.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var Api = QP.api = { account: null, source: null, info: null };
    var EPG_AGE = 300000; // ms a programme guide is good for
    var epgCache = {}; // channel id -> { at, list }

    // account: a playlist ({ type: 'xtream' | 'm3u', url, ... }), or null for none
    Api.setAccount = function (account) {
        Api.account = account;
        Api.source = account ? (QP.sources[account.type] || QP.sources.xtream)(account) : null;
        Api.info = null;
        Api.countsCache = {};
        epgCache = {};
    };

    // What is open now, to come back to it when another playlist fails to open
    Api.snapshot = function () { return { account: Api.account, source: Api.source, info: Api.info, counts: Api.countsCache }; };

    Api.restore = function (s) {
        Api.account = s.account;
        Api.source = s.source;
        Api.info = s.info;
        Api.countsCache = s.counts;
    };

    Api.clearCache = function () {
        Api.countsCache = {};
        if (Api.source) { Api.source.clearCache(); }
    };

    // Checks the playlist and makes it ready: login for Xtream, download and sorting for M3U. cb(err, count)
    Api.connect = function (cb) {
        var source = Api.source;
        source.connect(function (err, count, info) {
            if (!err && Api.source === source) { Api.info = info || null; }
            cb(err, count);
        });
    };

    Api.categories = function (type, cb) { Api.source.categories(type, cb); };

    // categoryId null: every stream of this type
    Api.streams = function (type, categoryId, cb) { Api.source.streams(type, categoryId, cb); };

    Api.vodInfo = function (id, cb) { Api.source.vodInfo(id, cb); };

    Api.seriesInfo = function (id, cb) { Api.source.seriesInfo(id, cb); };

    Api.shortEpg = function (streamId, cb) { Api.source.shortEpg(streamId, cb); };

    // The programmes of a channel for the screens: cb(list), an empty list when the server gives none.
    // Kept five minutes: going through the channels again asks nothing.
    Api.epg = function (streamId, cb) {
        var cached = epgCache[streamId], now = new Date().getTime();
        if (cached && now - cached.at < EPG_AGE) { return cb(cached.list); }
        Api.shortEpg(streamId, function (err, list) {
            if (err) { list = []; } else { epgCache[streamId] = { at: now, list: list }; }
            cb(list);
        });
    };

    // kind: 'live', 'vod' or 'series' (an episode)
    Api.streamUrl = function (kind, id, ext) { return Api.source.streamUrl(kind, id, ext); };

    // Number of titles per category: { categoryId: count, '*': total }. No source gives a count with its
    // categories: this reads the whole list of the section once (kept in memory, also used by the search).
    // Never on the path of the display: the caller shows the categories first and adds the numbers after.
    Api.counts = function (type, cb) {
        var cache = Api.countsCache;
        if (cache[type]) { return cb(null, cache[type]); }
        Api.streams(type, null, function (err, list) {
            var out = { '*': 0 }, i, id;
            if (err) { return cb(err); }
            out['*'] = list.length;
            for (i = 0; i < list.length; i++) {
                id = list[i].cat;
                out[id] = (out[id] || 0) + 1;
            }
            cache[type] = out;
            cb(null, out);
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
        out.push({ key: Api.source.stepKey, run: Api.connect });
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
})();
