// Development server: serves app/ and a fake Xtream Codes API, to try the interface in a desktop browser.
//   node tools/mock-server.js [--port 8090] [--video C:\path\to\sample.mp4]
// Then open http://localhost:8090/ and log in with server http://localhost:8090, user "test", password "test".
require('./stamp.js'); // writes the revision shown by the application
'use strict';

var http = require('http');
var fs = require('fs');
var path = require('path');
var url = require('url');

var args = process.argv.slice(2);
function arg(name, def) {
    var i = args.indexOf('--' + name);
    return i >= 0 && args[i + 1] ? args[i + 1] : def;
}

var PORT = parseInt(arg('port', '8090'), 10);
// Default: the test pattern in tools/sample.mp4 (60 s, made with ffmpeg), so the test does not depend on a file elsewhere
var SAMPLE = path.join(__dirname, 'sample.mp4');
var VIDEO = arg('video', fs.existsSync(SAMPLE) ? SAMPLE : null);
// Live TV asked as HLS: 12 s of the same test pattern cut in three pieces (tools/sample-hls, made with ffmpeg),
// served in a loop as a stream without end
var HLS_DIR = path.join(__dirname, 'sample-hls');
var HLS_PIECES = 3, HLS_SECONDS = 4;
var APP_DIR = path.join(__dirname, '..', 'app');
var MIME = { '.ts': 'video/mp2t', '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.otf': 'font/otf', '.jpg': 'image/jpeg', '.png': 'image/png', '.xml': 'application/xml' };

// ------------------------------------------------------------ fake catalog
var categories = { live: [], vod: [], series: [] };
var streams = { live: [], vod: [], series: [] };
var seriesInfo = {};
var nextId = 1;

function img(text, w, h) { return 'http://localhost:' + PORT + '/img/' + w + 'x' + h + '/' + encodeURIComponent(text) + '.svg'; }

[['TNT', 27], ['Sport', 40], ['Cinéma', 12]].forEach(function (c, ci) {
    categories.live.push({ category_id: String(100 + ci), category_name: c[0], parent_id: 0 });
    for (var i = 1; i <= c[1]; i++) {
        streams.live.push({ num: i, name: c[0] + ' ' + i, stream_type: 'live', stream_id: nextId++, stream_icon: i % 5 === 0 ? '' : img(c[0][0] + i, 168, 108), category_id: String(100 + ci), epg_channel_id: 'ch' + i });
    }
});

[['Films récents', 240], ['Animation', 37], ['Classiques', 5], ['Vide', 0]].forEach(function (c, ci) {
    categories.vod.push({ category_id: String(200 + ci), category_name: c[0], parent_id: 0 });
    for (var i = 1; i <= c[1]; i++) {
        var name = c[0] === 'Animation' ? 'Le voyage animé n°' + i : c[0] + ' : le film ' + i + (i % 7 === 0 ? ' avec un titre vraiment très long pour tester la coupe' : '');
        streams.vod.push({ num: i, name: name, stream_type: 'movie', stream_id: nextId++, stream_icon: i % 9 === 0 ? 'http://localhost:' + PORT + '/missing.jpg' : img('Film ' + i, 300, 450), rating: (i % 10) + 0.4, age: ['', '0', '6', '12', '16', '18'][i % 6], year: String(1990 + (i * 7) % 35), category_id: String(200 + ci), container_extension: 'mp4' });
    }
});

[['Séries', 30], ['Docs', 8]].forEach(function (c, ci) {
    categories.series.push({ category_id: String(300 + ci), category_name: c[0], parent_id: 0 });
    for (var i = 1; i <= c[1]; i++) {
        var id = nextId++, episodes = {}, seasonCount = i % 3 === 0 ? 1 : 3;
        for (var s = 1; s <= seasonCount; s++) {
            episodes[s] = [];
            for (var e = 1; e <= 10; e++) {
                episodes[s].push({ id: String(nextId++), episode_num: e, title: 'Épisode ' + e + ' de la saison ' + s, container_extension: 'mp4', info: { duration_secs: 2700 }, season: s });
            }
        }
        var serie = { name: c[0] + ' : la série ' + i, series_id: id, cover: img('Série ' + i, 300, 450), plot: 'Résumé de la série ' + i + '. '.concat(new Array(12).join('Une phrase de plus pour remplir. ')), genre: 'Drame, Policier', releaseDate: '2021-3-4', rating: '7.8', age: '12', category_id: String(300 + ci) };
        streams.series.push(serie);
        seriesInfo[id] = { seasons: [], info: serie, episodes: episodes };
    }
});

function b64(s) { return Buffer.from(s, 'utf8').toString('base64'); }

function api(q) {
    var now = Math.floor(Date.now() / 1000), list, i;
    switch (q.action) {
    case 'get_live_categories': return categories.live;
    case 'get_vod_categories': return categories.vod;
    case 'get_series_categories': return categories.series;
    case 'get_live_streams': return filter(streams.live, q);
    case 'get_vod_streams': return filter(streams.vod, q);
    case 'get_series': return filter(streams.series, q);
    case 'get_series_info': return seriesInfo[q.series_id] || [];
    case 'get_vod_info':
        return {
            info: { name: 'Film', plot: 'Synopsis du film ' + q.vod_id + '. ' + new Array(20).join('Encore une phrase de synopsis. '), genre: 'Action, Aventure', cast: 'Actrice Une, Acteur Deux, Actrice Trois', director: 'Réalisatrice Quatre', releasedate: '2023-5-17', rating: '7.3', duration_secs: '6840', cover_big: img('Film', 300, 450), backdrop_path: [img('Fond', 1280, 720)] },
            movie_data: { stream_id: String(q.vod_id), container_extension: 'mp4' }
        };
    case 'get_short_epg':
        list = [];
        for (i = 0; i < 5; i++) {
            list.push({ title: b64('Émission n°' + (i + 1) + ' (chaîne ' + q.stream_id + ')'), description: b64('Description de l\'émission ' + (i + 1) + ', avec des accents : éàù.'), start_timestamp: String(now - 1200 + i * 3600), stop_timestamp: String(now + 2400 + i * 3600) });
        }
        return { epg_listings: list };
    default:
        return { user_info: { username: q.username, auth: 1, status: 'Active', exp_date: String(Math.floor(Date.now() / 1000) + 20 * 86400), max_connections: '2', active_cons: '0', allowed_output_formats: ['m3u8', 'ts'] }, server_info: { url: 'localhost', port: String(PORT), version: '9.8.7' } };
    }
}

function filter(list, q) {
    if (!q.category_id || q.category_id === '*') { return list; }
    return list.filter(function (s) { return s.category_id === q.category_id; });
}

// ------------------------------------------------------------ http
function sendFile(req, res, file, type) {
    fs.stat(file, function (err, st) {
        if (err || !st.isFile()) {
            res.writeHead(404);
            return res.end('Not found');
        }
        var range = /bytes=(\d*)-(\d*)/.exec(req.headers.range || ''), start = 0, end = st.size - 1;
        var headers = { 'content-type': type, 'accept-ranges': 'bytes', 'access-control-allow-origin': '*', 'cache-control': 'no-store' };
        if (range) {
            if (range[1]) { start = parseInt(range[1], 10); }
            if (range[2]) { end = Math.min(end, parseInt(range[2], 10)); }
            headers['content-range'] = 'bytes ' + start + '-' + end + '/' + st.size;
        }
        headers['content-length'] = end - start + 1;
        res.writeHead(range ? 206 : 200, headers);
        fs.createReadStream(file, { start: start, end: end }).pipe(res);
    });
}

function m3u() {
    var base = 'http://localhost:' + PORT, out = ['#EXTM3U'], i, s, e;
    for (i = 1; i <= 15; i++) {
        out.push('#EXTINF:-1 tvg-id="c' + i + '" tvg-logo="' + img('M' + i, 120, 80) + '" group-title="' + (i <= 10 ? 'Infos' : 'Sport, direct') + '",Chaîne M3U, numéro ' + i);
        out.push(base + '/live/test/test/' + (5000 + i) + '.ts');
    }
    for (i = 1; i <= 8; i++) {
        out.push('#EXTINF:-1 tvg-logo="' + img('Film ' + i, 300, 450) + '" group-title="Films M3U",Film M3U ' + i);
        out.push(base + '/movie/test/test/' + (6000 + i) + '.mp4');
    }
    for (s = 1; s <= 2; s++) {
        for (e = 1; e <= 3; e++) {
            out.push('#EXTINF:-1 tvg-logo="' + img('Serie', 300, 450) + '" group-title="Séries M3U",Ma série S0' + s + ' E0' + e + ' Titre ' + e);
            out.push(base + '/series/test/test/' + (7000 + s * 10 + e) + '.mp4');
        }
    }
    return out.join('\r\n') + '\r\n';
}

// The list of a live stream: the three pieces around now. Each one starts its own clock again, which the
// list says with a discontinuity.
function hlsList() {
    var now = Math.floor(Date.now() / (HLS_SECONDS * 1000)), first = now - HLS_PIECES + 1, n;
    var out = ['#EXTM3U', '#EXT-X-VERSION:3', '#EXT-X-TARGETDURATION:' + HLS_SECONDS, '#EXT-X-MEDIA-SEQUENCE:' + first, '#EXT-X-DISCONTINUITY-SEQUENCE:' + first];
    for (n = first; n <= now; n++) {
        if (n > first) { out.push('#EXT-X-DISCONTINUITY'); }
        out.push('#EXTINF:' + HLS_SECONDS + '.0,', '/hls/seg' + (n % HLS_PIECES) + '.ts');
    }
    return out.join('\n') + '\n';
}

http.createServer(function (req, res) {
    var u = url.parse(req.url, true), p = decodeURIComponent(u.pathname), m, file, color;

    if (p === '/player_api.php') {
        if (u.query.username !== 'test' || u.query.password !== 'test') {
            res.writeHead(401, { 'access-control-allow-origin': '*' });
            return res.end('Unauthorized');
        }
        res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
        return res.end(JSON.stringify(api(u.query)));
    }

    if (p === '/get.php') { // the same kind of content as an M3U file
        res.writeHead(200, { 'content-type': 'audio/x-mpegurl; charset=utf-8', 'access-control-allow-origin': '*' });
        return res.end(m3u());
    }

    m = /^\/img\/(\d+)x(\d+)\/(.*)\.svg$/.exec(p);
    if (m) {
        color = 'hsl(' + (m[3].length * 47 + m[3].charCodeAt(m[3].length - 1) * 13) % 360 + ',45%,32%)';
        res.writeHead(200, { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': 'max-age=3600' });
        return res.end('<svg xmlns="http://www.w3.org/2000/svg" width="' + m[1] + '" height="' + m[2] + '"><rect width="100%" height="100%" fill="' + color + '"/>' +
            '<text x="50%" y="50%" fill="#fff" font-family="Arial" font-size="' + Math.round(m[1] / 8) + '" text-anchor="middle">' + m[3].replace(/[<&]/g, '') + '</text></svg>');
    }

    m = /^\/hls\/(seg\d+\.ts)$/.exec(p);
    if (m) { return sendFile(req, res, path.join(HLS_DIR, m[1]), MIME['.ts']); }

    if (/^\/(live|movie|series)\//.test(p)) {
        console.log('stream', p, req.headers.range || '');
        if (/^\/live\/.*\.m3u8$/.test(p)) {
            res.writeHead(200, { 'content-type': 'application/vnd.apple.mpegurl', 'access-control-allow-origin': '*', 'cache-control': 'no-store' });
            return res.end(hlsList());
        }
        if (!VIDEO) {
            res.writeHead(404);
            return res.end('No --video given');
        }
        return sendFile(req, res, VIDEO, 'video/mp4');
    }

    file = path.normalize(path.join(APP_DIR, p === '/' ? 'index.html' : p));
    if (file.indexOf(APP_DIR) !== 0) {
        res.writeHead(403);
        return res.end();
    }
    sendFile(req, res, file, MIME[path.extname(file)] || 'application/octet-stream');
}).listen(PORT, '127.0.0.1', function () {
    console.log('QPlayTV dev server: http://localhost:' + PORT + '/  (server http://localhost:' + PORT + ', user test, password test)');
});
