// Catalogue source: an M3U link. Everything comes from one file: it is loaded and sorted once, then served
// from memory. Same interface as sources/xtream.js (see api.js).
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util;

    // Address of the playlist built into the package (js/demo.js), kept like any M3U link
    var DEMO_URL = 'demo:';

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
        item.cat = id;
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
                    show = m.shows[key] = { item: { id: 's' + id, name: ep ? U.trim(ep[1]) || name : name, icon: info.icon, rating: 0, age: '', plot: '', genre: '', year: '' }, seasons: {} };
                    m.shows['#' + show.item.id] = show;
                    m3uAdd(m.series, info.group || group, show.item);
                }
                season = ep ? parseInt(ep[2], 10) : 1;
                s = show.seasons[season] = show.seasons[season] || [];
                s.push({ id: id, num: ep ? parseInt(ep[3], 10) : s.length + 1, title: ep ? U.trim(ep[4]) : '', ext: ext ? ext[1].toLowerCase() : 'mp4', duration: 0 });
            } else if (isVideo) {
                m3uAdd(m.vod, info.group || group, { id: id, name: name, icon: info.icon, rating: 0, age: '', ext: ext ? ext[1].toLowerCase() : 'mp4' });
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

    // cb(err, parsed)
    function load(url, cb) {
        var t0 = new Date().getTime();
        if (url === DEMO_URL) { // inside the package: no request
            setTimeout(function () {
                var text = QP.demoPlaylist || '';
                QP.logRequest('built-in playlist', t0, null, text.length);
                cb(null, m3uParse(text));
            }, 0);
            return;
        }
        QP.http.get(url, { timeout: 120000, label: 'playlist file', parse: m3uParse }, cb);
    }

    QP.sources = QP.sources || {};

    QP.sources.m3u = function (account) {
        var m = null; // the sorted file, once connect() has loaded it

        return {
            stepKey: 'm3u',

            connect: function (cb) {
                load(account.url, function (err, parsed) {
                    if (err) { return cb(err); }
                    if (!parsed.urls.length) { return cb({ code: 'empty' }); }
                    m = parsed;
                    cb(null, m.urls.length, null);
                });
            },

            clearCache: function () { /* nothing kept apart from the file itself: connect() loads it again */ },

            categories: function (type, cb) { cb(null, m[type].cats); },

            streams: function (type, categoryId, cb) { cb(null, categoryId === null ? m[type].all : (m[type].byCat[categoryId] || [])); },

            // An M3U file says nothing about a movie beyond its name
            vodInfo: function (id, cb) {
                cb(null, { plot: '', genre: '', cast: '', director: '', year: '', rating: 0, age: '', duration: 0, poster: '', backdrop: '', ext: '' });
            },

            seriesInfo: function (id, cb) {
                var show = m.shows['#' + id];
                cb(null, { plot: '', genre: '', cast: '', rating: 0, age: '', poster: '', seasons: show ? m3uSeasons(show) : [] });
            },

            shortEpg: function (streamId, cb) { cb(null, []); }, // an M3U file carries no programme guide

            streamUrl: function (kind, id) { return m.urls[id]; }
        };
    };
})();
