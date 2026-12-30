// Catalogue source: an Xtream Codes server, through its player_api.php. Answers are kept in memory for the
// time the playlist is open. Same interface as sources/m3u.js (see api.js).
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util;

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

    // The minimum age of a film or a series, as digits ('12', '0' for everybody), '' when the server does not
    // tell. Not in Xtream Codes: read from the field 'age' of the servers that add it.
    function age(v) {
        var m = /^\s*(\d{1,2})/.exec(v === null || v === undefined ? '' : String(v));
        return m ? m[1] : '';
    }

    // The year of a film: its own field where the server has one (releasedate is the name get_vod_info uses,
    // some servers also put it in the list), else a year between brackets in its name
    function yearOf(s) {
        var m = /^(19|20)[0-9]{2}/.exec(String(s.year || s.releasedate || s.releaseDate || s.release_date || '')) || /[(\[]((19|20)[0-9]{2})[)\]]/.exec(String(s.name || ''));
        return m ? (m[1].length === 4 ? m[1] : m[0]) : '';
    }

    function mapStreams(type, data) {
        var list = asArray(data), out = [], i, s;
        for (i = 0; i < list.length; i++) {
            s = list[i];
            if (!s) { continue; }
            if (type === 'series') {
                out.push({ cat: String(s.category_id), id: s.series_id, name: s.name || '', icon: s.cover || '', rating: rating(s.rating), age: age(s.age), plot: s.plot || '', genre: s.genre || '', year: yearOf(s) });
            } else if (type === 'vod') {
                out.push({ cat: String(s.category_id), id: s.stream_id, name: s.name || '', icon: s.stream_icon || '', rating: rating(s.rating), age: age(s.age), year: yearOf(s), ext: s.container_extension || 'mp4',
                    genre: typeof s.genre === 'string' ? s.genre : '' }); // not in Xtream Codes: some servers add it, the suggestions use it
            } else {
                out.push({ cat: String(s.category_id), id: s.stream_id, name: s.name || '', icon: s.stream_icon || '', num: s.num || (i + 1) });
            }
        }
        return out;
    }

    QP.sources = QP.sources || {};

    QP.sources.xtream = function (account) {
        var cache = {};

        function request(params, cb, timeoutMs) {
            var k, qs = 'username=' + encodeURIComponent(account.user) + '&password=' + encodeURIComponent(account.pass);
            for (k in params) {
                if (params.hasOwnProperty(k) && params[k] !== null && params[k] !== undefined) {
                    qs += '&' + k + '=' + encodeURIComponent(params[k]);
                }
            }
            QP.http.get(account.url + '/player_api.php?' + qs, {
                timeout: timeoutMs || 30000,
                label: 'player_api.php ' + (params.action || 'login') + (params.category_id ? ' (category)' : ''),
                parse: function (text) { return JSON.parse(text); }
            }, cb);
        }

        // map(data) turns the answer of the server into what the screens use; the result is kept under key
        function cached(key, params, map, cb, timeoutMs) {
            if (cache[key]) { return cb(null, cache[key]); }
            request(params, function (err, data) {
                var value;
                if (err) { return cb(err); }
                try { value = map(data); } catch (e) { return cb({ code: 'parse' }); }
                cache[key] = value;
                cb(null, value);
            }, timeoutMs);
        }

        return {
            stepKey: 'login',

            connect: function (cb) {
                request({}, function (err, data) {
                    var u = data && data.user_info, version = data && data.server_info && data.server_info.version;
                    if (err) { return cb(err); }
                    if (!u || String(u.auth) === '0') { return cb({ code: 'auth' }); }
                    // exp: end of the subscription in seconds since 1970, 0 when the server gives none
                    cb(null, null, { exp: parseInt(u.exp_date, 10) || 0, status: String(u.status || ''), max: parseInt(u.max_connections, 10) || 0, active: parseInt(u.active_cons, 10) || 0,
                        // Not in the Xtream Codes answer: some servers add their version, shown when it is there
                        server: typeof version === 'string' || typeof version === 'number' ? String(version).slice(0, 30) : '' });
                }, 15000);
            },

            clearCache: function () { cache = {}; },

            categories: function (type, cb) {
                cached('cats:' + type, { action: ACTIONS[type].cats }, function (data) {
                    var list = asArray(data), out = [], i;
                    for (i = 0; i < list.length; i++) {
                        if (list[i]) { out.push({ id: String(list[i].category_id), name: list[i].category_name || '' }); }
                    }
                    return out;
                }, cb);
            },

            // categoryId null: every stream of this type (can be large, longer timeout)
            streams: function (type, categoryId, cb) {
                var params = { action: ACTIONS[type].streams };
                if (categoryId !== null) { params.category_id = categoryId; }
                cached('streams:' + type + ':' + (categoryId === null ? '*' : categoryId), params, function (data) {
                    return mapStreams(type, data);
                }, cb, categoryId === null ? 90000 : 45000);
            },

            vodInfo: function (id, cb) {
                cached('vod:' + id, { action: 'get_vod_info', vod_id: id }, function (data) {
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
                        age: age(info.age),
                        duration: parseInt(info.duration_secs, 10) || 0,
                        poster: info.cover_big || info.movie_image || '',
                        backdrop: backdrop || '',
                        ext: movie.container_extension || ''
                    };
                }, cb);
            },

            seriesInfo: function (id, cb) {
                cached('series:' + id, { action: 'get_series_info', series_id: id }, function (data) {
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
                    return { plot: info.plot || '', genre: info.genre || '', cast: info.cast || '', rating: rating(info.rating), age: age(info.age), poster: info.cover || '', seasons: seasons };
                }, cb);
            },

            // Not cached here: the caller keeps what it needs, programmes change with time
            shortEpg: function (streamId, cb) {
                request({ action: 'get_short_epg', stream_id: streamId, limit: 6 }, function (err, data) {
                    if (err) { return cb(err); }
                    var list = asArray(data && data.epg_listings), out = [], i, p;
                    for (i = 0; i < list.length; i++) {
                        p = list[i];
                        if (!p) { continue; }
                        out.push({ title: U.b64utf8(p.title), desc: U.b64utf8(p.description), start: parseInt(p.start_timestamp, 10) || 0, stop: parseInt(p.stop_timestamp, 10) || 0 });
                    }
                    cb(null, out);
                }, 15000);
            },

            // kind: 'live', 'vod' or 'series' (an episode)
            streamUrl: function (kind, id, ext) {
                var folder = kind === 'vod' ? 'movie' : kind;
                return account.url + '/' + folder + '/' + encodeURIComponent(account.user) + '/' + encodeURIComponent(account.pass) + '/' + id + '.' + (ext || 'ts');
            }
        };
    };
})();
