// Unit tests of the catalogue sources (app/js/sources/xtream.js, m3u.js), of the helpers they use and of the
// suggestions (app/js/taste.js).
// No browser, no server: the files run in a bare context and the HTTP client is replaced by canned answers.
//   node tools/unit.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const APP = path.join(__dirname, '..', 'app', 'js');

// A new copy of the application code for each test: nothing kept from the previous one
function load() {
    const store = {};
    const window = {
        atob: s => Buffer.from(String(s), 'base64').toString('binary'),
        localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }, key: i => Object.keys(store)[i] || null, get length() { return Object.keys(store).length; } }
    };
    const ctx = vm.createContext({ window, setTimeout, clearTimeout, XMLHttpRequest: function () {}, escape, decodeURIComponent, encodeURIComponent, console });
    ['core.js', 'userdata.js', 'sources/xtream.js', 'sources/m3u.js', 'taste.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(APP, f), 'utf8'), ctx, { filename: f }));
    const QP = ctx.QP;
    QP.t = k => '[' + k + ']';
    QP.calls = [];
    // answers: a function (url) -> text or { err }, or a table "action" -> answer of the server
    QP.serve = answers => {
        QP.http.get = (url, o, cb) => {
            QP.calls.push(url);
            const action = (/[?&]action=([a-z_]+)/.exec(url) || [0, 'login'])[1];
            let a = typeof answers === 'function' ? answers(url) : answers[action];
            if (a && a.err) { return cb(a.err); }
            if (typeof a !== 'string') { a = JSON.stringify(a === undefined ? null : a); }
            let value;
            try { value = o.parse ? o.parse(a) : a; } catch (e) { return cb({ code: 'parse' }); }
            cb(null, value);
        };
    };
    return QP;
}

const ACCOUNT = { type: 'xtream', url: 'http://box.lan:8080', user: 'jo hn', pass: 'p&ss/1' };
const b64 = s => Buffer.from(s, 'utf8').toString('base64');
// The sources answer through a callback; with the canned HTTP client it is called at once
const get = (fn) => { let out; fn((err, a, b) => { out = { err, value: a, extra: b }; }); assert(out, 'callback not called'); return out; };
const plain = v => JSON.parse(JSON.stringify(v));

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ---------------------------------------------------------------- Xtream Codes
test('xtream connect: account facts, credentials encoded in the address', () => {
    const QP = load(), s = QP.sources.xtream(ACCOUNT);
    QP.serve({ login: { user_info: { auth: 1, status: 'Active', exp_date: '1900000000', max_connections: '2', active_cons: '1' }, server_info: { url: 'box.lan' } } });
    const r = get(cb => s.connect(cb));
    assert.strictEqual(r.err, null);
    assert.strictEqual(r.value, null);
    assert.deepStrictEqual(plain(r.extra), { exp: 1900000000, status: 'Active', max: 2, active: 1, server: '' });
    assert.strictEqual(QP.calls[0], 'http://box.lan:8080/player_api.php?username=jo%20hn&password=p%26ss%2F1');
    assert.strictEqual(s.stepKey, 'login');
});

test('xtream connect: refused account, answer without account, error of the request', () => {
    const QP = load(), s = QP.sources.xtream(ACCOUNT);
    QP.serve({ login: { user_info: { auth: 0 } } });
    assert.deepStrictEqual(plain(get(cb => s.connect(cb)).err), { code: 'auth' });
    QP.serve({ login: { user_info: { auth: '0' } } });
    assert.deepStrictEqual(plain(get(cb => s.connect(cb)).err), { code: 'auth' });
    QP.serve({ login: [] });
    assert.deepStrictEqual(plain(get(cb => s.connect(cb)).err), { code: 'auth' });
    QP.serve({ login: null });
    assert.deepStrictEqual(plain(get(cb => s.connect(cb)).err), { code: 'auth' });
    QP.serve({ login: { err: { code: 'timeout' } } });
    assert.deepStrictEqual(plain(get(cb => s.connect(cb)).err), { code: 'timeout' });
    QP.serve({ login: '<html>not json</html>' });
    assert.deepStrictEqual(plain(get(cb => s.connect(cb)).err), { code: 'parse' });
});

test('xtream connect: no end of subscription, version of the server when it gives one', () => {
    const QP = load(), s = QP.sources.xtream(ACCOUNT);
    const info = server => { QP.serve({ login: { user_info: { auth: 1, exp_date: null }, server_info: server } }); return get(cb => s.connect(cb)).extra; };
    assert.strictEqual(info({ version: '1.2.0' }).server, '1.2.0');
    assert.strictEqual(info({ version: 3 }).server, '3');
    assert.strictEqual(info({ version: { a: 1 } }).server, '');
    assert.strictEqual(info({ version: null }).server, '');
    assert.strictEqual(info(undefined).server, '');
    assert.strictEqual(info({ version: new Array(60).join('x') }).server.length, 30);
    assert.strictEqual(info({}).exp, 0);
});

test('xtream categories: list or table, holes skipped, kept in memory', () => {
    const QP = load(), s = QP.sources.xtream(ACCOUNT);
    QP.serve({ get_live_categories: [{ category_id: 5, category_name: 'News' }, null, { category_id: '7' }], get_vod_categories: { a: { category_id: '1', category_name: 'Films' } }, get_series_categories: 'null' });
    assert.deepStrictEqual(plain(get(cb => s.categories('live', cb)).value), [{ id: '5', name: 'News' }, { id: '7', name: '' }]);
    assert.deepStrictEqual(plain(get(cb => s.categories('vod', cb)).value), [{ id: '1', name: 'Films' }]);
    assert.deepStrictEqual(plain(get(cb => s.categories('series', cb)).value), []);
    const n = QP.calls.length;
    get(cb => s.categories('live', cb));
    assert.strictEqual(QP.calls.length, n, 'second call must not ask the server');
    s.clearCache();
    get(cb => s.categories('live', cb));
    assert.strictEqual(QP.calls.length, n + 1, 'after clearCache the server is asked again');
});

test('xtream streams: one shape per section', () => {
    const QP = load(), s = QP.sources.xtream(ACCOUNT);
    QP.serve({
        get_live_streams: [{ stream_id: 11, name: 'One', stream_icon: 'http://i/1.png', category_id: 5, num: 101 }, null, { stream_id: 12, category_id: '5' }],
        get_vod_streams: [{ stream_id: 21, name: 'Alien (1979)', rating: '8.5', age: '16', category_id: '1', container_extension: 'mkv' }, { stream_id: 22, name: 'Plain', rating: '', age: 0, category_id: 1, year: '2011', genre: 'Action, Drama' }, { stream_id: 23, name: 'Old [1955]', rating: 'n/a', age: 'PG', releaseDate: '1956-02-01', genre: ['x'] },
            { stream_id: 24, name: 'Dated (1999)', category_id: '1', releasedate: '2001-01-01' }, { stream_id: 25, name: 'Undated (1999)', category_id: '1', releasedate: '' }],
        get_series: [{ series_id: 31, name: 'Show', cover: 'http://i/s.png', rating: 7, age: '12+', plot: 'P', genre: 'G', category_id: 9, release_date: '2020-01-05' }]
    });
    assert.deepStrictEqual(plain(get(cb => s.streams('live', null, cb)).value), [
        { cat: '5', id: 11, name: 'One', icon: 'http://i/1.png', num: 101 },
        { cat: '5', id: 12, name: '', icon: '', num: 3 }]);
    assert.deepStrictEqual(plain(get(cb => s.streams('vod', null, cb)).value), [
        { cat: '1', id: 21, name: 'Alien (1979)', icon: '', rating: 8.5, age: '16', year: '1979', ext: 'mkv', genre: '' },
        { cat: '1', id: 22, name: 'Plain', icon: '', rating: 0, age: '0', year: '2011', ext: 'mp4', genre: 'Action, Drama' },
        { cat: 'undefined', id: 23, name: 'Old [1955]', icon: '', rating: 0, age: '', year: '1956', ext: 'mp4', genre: '' },
        { cat: '1', id: 24, name: 'Dated (1999)', icon: '', rating: 0, age: '', year: '2001', ext: 'mp4', genre: '' },
        { cat: '1', id: 25, name: 'Undated (1999)', icon: '', rating: 0, age: '', year: '1999', ext: 'mp4', genre: '' }]);
    assert.deepStrictEqual(plain(get(cb => s.streams('series', null, cb)).value), [
        { cat: '9', id: 31, name: 'Show', icon: 'http://i/s.png', rating: 7, age: '12', plot: 'P', genre: 'G', year: '2020' }]);
});

test('xtream streams: a category is asked by its id and kept apart from the whole list', () => {
    const QP = load(), s = QP.sources.xtream(ACCOUNT);
    QP.serve(url => /category_id=7/.test(url) ? [{ stream_id: 1, category_id: 7 }] : [{ stream_id: 1, category_id: 7 }, { stream_id: 2, category_id: 8 }]);
    assert.strictEqual(get(cb => s.streams('live', '7', cb)).value.length, 1);
    assert.strictEqual(get(cb => s.streams('live', null, cb)).value.length, 2);
    assert(/action=get_live_streams&category_id=7$/.test(QP.calls[0]));
    assert(/action=get_live_streams$/.test(QP.calls[1]));
    get(cb => s.streams('live', '7', cb));
    assert.strictEqual(QP.calls.length, 2);
});

test('xtream: an error is not kept, the next call asks again', () => {
    const QP = load(), s = QP.sources.xtream(ACCOUNT);
    QP.serve({ get_vod_streams: { err: { code: 'http', status: 502 } } });
    assert.deepStrictEqual(plain(get(cb => s.streams('vod', null, cb)).err), { code: 'http', status: 502 });
    QP.serve({ get_vod_streams: [{ stream_id: 1 }] });
    assert.strictEqual(get(cb => s.streams('vod', null, cb)).value.length, 1);
});

test('xtream vodInfo: facts of a film', () => {
    const QP = load(), s = QP.sources.xtream(ACCOUNT);
    QP.serve({ get_vod_info: { info: { plot: 'Plot', genre: 'Drama', cast: 'A, B', director: 'D', releasedate: '2019-03-02', rating: '6.8', age: '12', duration_secs: '5400', cover_big: 'http://i/c.jpg', backdrop_path: ['http://i/b1.jpg', 'http://i/b2.jpg'] }, movie_data: { container_extension: 'mkv' } } });
    assert.deepStrictEqual(plain(get(cb => s.vodInfo(4, cb)).value), { plot: 'Plot', genre: 'Drama', cast: 'A, B', director: 'D', year: '2019', rating: 6.8, age: '12', duration: 5400, poster: 'http://i/c.jpg', backdrop: 'http://i/b1.jpg', ext: 'mkv' });
    assert(/action=get_vod_info&vod_id=4$/.test(QP.calls[0]));
});

test('xtream vodInfo: other names of the same facts, empty answer', () => {
    const QP = load(), s = QP.sources.xtream(ACCOUNT);
    QP.serve({ get_vod_info: { info: { description: 'Desc', actors: 'C', releasedate: '1970-01-01', movie_image: 'http://i/m.jpg', backdrop_path: 'http://i/b.jpg' } } });
    const v = get(cb => s.vodInfo(5, cb)).value;
    assert.deepStrictEqual([v.plot, v.cast, v.year, v.poster, v.backdrop, v.ext, v.rating, v.duration], ['Desc', 'C', '', 'http://i/m.jpg', 'http://i/b.jpg', '', 0, 0]);
    QP.serve({ get_vod_info: { info: [], movie_data: null } }); // a server without facts answers an empty list
    const e = get(cb => s.vodInfo(6, cb));
    assert.strictEqual(e.err, null);
    assert.strictEqual(e.value.plot, '');
    assert.strictEqual(e.value.backdrop, '');
});

test('xtream seriesInfo: seasons and episodes in order', () => {
    const QP = load(), s = QP.sources.xtream(ACCOUNT);
    QP.serve({ get_series_info: { info: { plot: 'P', cover: 'http://i/c.jpg', rating: '8' }, episodes: {
        '2': [{ id: '202', episode_num: '2', title: 'S2E2', container_extension: 'mkv', info: { duration_secs: '1500' } }, { id: '201', episode_num: 1, title: 'S2E1' }],
        '1': { x: { id: '101', title: 'first', info: [] }, y: null },
        '3': []
    } } });
    const v = plain(get(cb => s.seriesInfo(9, cb)).value);
    assert.deepStrictEqual(v.seasons, [
        { num: 1, episodes: [{ id: '101', num: 1, title: 'first', ext: 'mp4', duration: 0 }] },
        { num: 2, episodes: [{ id: '201', num: 1, title: 'S2E1', ext: 'mp4', duration: 0 }, { id: '202', num: 2, title: 'S2E2', ext: 'mkv', duration: 1500 }] }]);
    assert.deepStrictEqual([v.plot, v.poster, v.rating], ['P', 'http://i/c.jpg', 8]);
    QP.serve({ get_series_info: {} });
    assert.deepStrictEqual(plain(get(cb => s.seriesInfo(10, cb)).value.seasons), []);
});

test('xtream shortEpg: texts decoded, never kept', () => {
    const QP = load(), s = QP.sources.xtream(ACCOUNT);
    QP.serve({ get_short_epg: { epg_listings: [{ title: b64('Journal télévisé'), description: b64('Été à Noël'), start_timestamp: '100', stop_timestamp: 200 }, null, { title: 'not base64 !', description: '' }] } });
    assert.deepStrictEqual(plain(get(cb => s.shortEpg(11, cb)).value), [{ title: 'Journal télévisé', desc: 'Été à Noël', start: 100, stop: 200 }, { title: 'not base64 !', desc: '', start: 0, stop: 0 }]);
    get(cb => s.shortEpg(11, cb));
    assert.strictEqual(QP.calls.length, 2);
    assert(/action=get_short_epg&stream_id=11&limit=6$/.test(QP.calls[0]));
    QP.serve({ get_short_epg: [] });
    assert.deepStrictEqual(plain(get(cb => s.shortEpg(11, cb)).value), []);
    QP.serve({ get_short_epg: { err: { code: 'network' } } });
    assert.deepStrictEqual(plain(get(cb => s.shortEpg(11, cb)).err), { code: 'network' });
});

test('xtream streamUrl: folder per kind, container, credentials encoded', () => {
    const s = load().sources.xtream(ACCOUNT);
    assert.strictEqual(s.streamUrl('live', 11, 'm3u8'), 'http://box.lan:8080/live/jo%20hn/p%26ss%2F1/11.m3u8');
    assert.strictEqual(s.streamUrl('live', 11), 'http://box.lan:8080/live/jo%20hn/p%26ss%2F1/11.ts');
    assert.strictEqual(s.streamUrl('vod', 21, 'mkv'), 'http://box.lan:8080/movie/jo%20hn/p%26ss%2F1/21.mkv');
    assert.strictEqual(s.streamUrl('series', 301, 'mp4'), 'http://box.lan:8080/series/jo%20hn/p%26ss%2F1/301.mp4');
});

// ---------------------------------------------------------------- M3U
const M3U = [
    '#EXTM3U',
    '#EXTINF:-1 tvg-id="a" tvg-name="Name from tvg" tvg-logo="http://i/a.png" group-title="News",Channel A',
    'http://h/live/u/p/1.ts',
    '#EXTINF:-1 tvg-logo="http://i/b.png" group-title="Sport, live",Channel B, the second',
    'http://h/live/u/p/2.m3u8?token=x.mp4',
    '#EXTINF:-1 tvg-name="Only tvg name" group-title="News"',
    'http://h/live/u/p/3',
    '',
    '#EXTINF:0,No group',
    '#EXTVLCOPT:http-user-agent=x',
    'http://h/4.ts',
    '#EXTINF:-1 group-title="Films",A film',
    'http://h/movie/u/p/10.MKV',
    '#EXTINF:-1 group-title="Films",Film without extension',
    'http://h/movie/u/p/11',
    '#EXTINF:-1 tvg-logo="http://i/s.png" group-title="Shows",My Show S01 E02 Second',
    'http://h/series/u/p/21.mp4',
    '#EXTINF:-1 group-title="Shows",My Show S01E01',
    'http://h/series/u/p/20.mp4',
    '#EXTINF:-1 group-title="Shows",My Show S02E10 - Ten',
    'http://h/x/22.mkv',
    '#EXTINF:-1 group-title="Other shows",My Show S01E01',
    'http://h/series/u/p/30.mp4',
    '#EXTINF:-1 group-title="Shows",Special without number',
    'http://h/series/u/p/40.mp4'
].join('\r\n');

function m3u(text) {
    const QP = load(), s = QP.sources.m3u({ type: 'm3u', url: 'http://h/list.m3u' });
    QP.serve(() => text);
    return { QP, s, connect: get(cb => s.connect(cb)) };
}

test('m3u connect: number of entries, empty file refused, error passed on', () => {
    const ok = m3u(M3U);
    assert.strictEqual(ok.connect.err, null);
    assert.strictEqual(ok.connect.value, 11);
    assert.strictEqual(ok.connect.extra, null);
    assert.strictEqual(ok.s.stepKey, 'm3u');
    assert.deepStrictEqual(plain(m3u('#EXTM3U\n').connect.err), { code: 'empty' });
    assert.deepStrictEqual(plain(m3u('').connect.err), { code: 'empty' });
    const QP = load(), s = QP.sources.m3u({ type: 'm3u', url: 'http://h/list.m3u' });
    QP.serve(() => ({ err: { code: 'http', status: 404 } }));
    assert.deepStrictEqual(plain(get(cb => s.connect(cb)).err), { code: 'http', status: 404 });
});

test('m3u live: groups become categories, names and logos read', () => {
    const { s } = m3u(M3U);
    assert.deepStrictEqual(plain(get(cb => s.categories('live', cb)).value), [{ id: 'g0', name: 'News' }, { id: 'g1', name: 'Sport, live' }, { id: 'g2', name: '[pl.nogroup]' }]);
    assert.deepStrictEqual(plain(get(cb => s.streams('live', 'g0', cb)).value), [
        { id: 0, name: 'Channel A', icon: 'http://i/a.png', num: 1, cat: 'g0' },
        { id: 2, name: 'Only tvg name', icon: '', num: 3, cat: 'g0' }]);
    assert.deepStrictEqual(plain(get(cb => s.streams('live', 'g1', cb)).value), [{ id: 1, name: 'Channel B, the second', icon: 'http://i/b.png', num: 2, cat: 'g1' }]);
    assert.strictEqual(get(cb => s.streams('live', null, cb)).value.length, 4);
    assert.deepStrictEqual(plain(get(cb => s.streams('live', 'nope', cb)).value), []);
    assert.strictEqual(s.streamUrl('live', 1), 'http://h/live/u/p/2.m3u8?token=x.mp4');
    assert.strictEqual(s.streamUrl('live', 3), 'http://h/4.ts');
});

test('m3u films: by extension or by folder', () => {
    const { s } = m3u(M3U);
    assert.deepStrictEqual(plain(get(cb => s.streams('vod', null, cb)).value), [
        { id: 4, name: 'A film', icon: '', rating: 0, age: '', ext: 'mkv', cat: 'g0' },
        { id: 5, name: 'Film without extension', icon: '', rating: 0, age: '', ext: 'mp4', cat: 'g0' }]);
    assert.deepStrictEqual(plain(get(cb => s.categories('vod', cb)).value), [{ id: 'g0', name: 'Films' }]);
    assert.strictEqual(get(cb => s.vodInfo(4, cb)).value.plot, '');
    assert.strictEqual(s.streamUrl('vod', 4), 'http://h/movie/u/p/10.MKV');
});

test('m3u series: episodes grouped by show and season, in order', () => {
    const { s } = m3u(M3U);
    const shows = plain(get(cb => s.streams('series', null, cb)).value);
    assert.deepStrictEqual(shows.map(x => [x.id, x.name, x.icon, x.cat]), [['s6', 'My Show', 'http://i/s.png', 'g0'], ['s9', 'My Show', '', 'g1'], ['s10', 'Special without number', '', 'g0']]);
    assert.deepStrictEqual(plain(get(cb => s.seriesInfo('s6', cb)).value.seasons), [
        { num: 1, episodes: [{ id: 7, num: 1, title: '', ext: 'mp4', duration: 0 }, { id: 6, num: 2, title: 'Second', ext: 'mp4', duration: 0 }] },
        { num: 2, episodes: [{ id: 8, num: 10, title: 'Ten', ext: 'mkv', duration: 0 }] }]);
    assert.deepStrictEqual(plain(get(cb => s.seriesInfo('s9', cb)).value.seasons), [{ num: 1, episodes: [{ id: 9, num: 1, title: '', ext: 'mp4', duration: 0 }] }]);
    assert.deepStrictEqual(plain(get(cb => s.seriesInfo('s10', cb)).value.seasons), [{ num: 1, episodes: [{ id: 10, num: 1, title: '', ext: 'mp4', duration: 0 }] }]);
    assert.deepStrictEqual(plain(get(cb => s.seriesInfo('unknown', cb)).value.seasons), []);
    assert.strictEqual(s.streamUrl('series', 8), 'http://h/x/22.mkv');
    assert.deepStrictEqual(plain(get(cb => s.shortEpg(0, cb)).value), []);
});

test('m3u: bare addresses, #EXTGRP, groups named like object fields', () => {
    const { s } = m3u(['http://h/a.ts', '#EXTGRP:Radio', '#EXTINF:-1,Second', 'http://h/b.ts', '#EXTINF:-1 group-title="constructor",Third', 'http://h/c.ts', '#EXTINF:-1 group-title="toString",Fourth', 'http://h/d.ts'].join('\n'));
    assert.deepStrictEqual(plain(get(cb => s.categories('live', cb)).value), [{ id: 'g0', name: '[pl.nogroup]' }, { id: 'g1', name: 'Radio' }, { id: 'g2', name: 'constructor' }, { id: 'g3', name: 'toString' }]);
    assert.deepStrictEqual(plain(get(cb => s.streams('live', null, cb)).value).map(x => [x.name, x.cat]), [['a.ts', 'g0'], ['Second', 'g1'], ['Third', 'g2'], ['Fourth', 'g3']]);
});

test('m3u: a show named like an object field does not break the file', () => {
    const { s, connect } = m3u(['#EXTINF:-1 group-title="G",constructor S01E01', 'http://h/series/1.mp4', '#EXTINF:-1 group-title="G",constructor S01E02', 'http://h/series/2.mp4'].join('\n'));
    assert.strictEqual(connect.err, null);
    const shows = plain(get(cb => s.streams('series', null, cb)).value);
    assert.strictEqual(shows.length, 1);
    assert.strictEqual(get(cb => s.seriesInfo(shows[0].id, cb)).value.seasons[0].episodes.length, 2);
});

// ---------------------------------------------------------------- suggestions
// A playlist as the screens see it: categories and films, answered at once
function playlist(QP, cats, films) {
    QP.api = { source: {}, categories: (type, cb) => cb(null, cats), streams: (type, cat, cb) => cb(null, films) };
}
const CATS = [{ id: '1', name: 'Action' }, { id: '2', name: 'Comédie ' }, { id: '3', name: 'Documentaires' }];
const FILMS = [
    { id: 1, cat: '1', name: 'A1', rating: 6 }, { id: 2, cat: '1', name: 'A2', rating: 9 }, { id: 3, cat: '1', name: 'A3', rating: 0 },
    { id: 4, cat: '2', name: 'C1', rating: 7.5 }, { id: 5, cat: '2', name: 'C2', rating: 9 }, { id: 6, cat: '3', name: 'D1', rating: 9.9 },
    { id: 7, cat: '3', name: 'D2', rating: 8, genre: 'Nature / Espace' }, { id: 8, cat: '1', name: 'A4', rating: 6 }];
const ids = r => Array.from(r.value, f => f.id);

test('suggestions: nothing before the user watched anything', () => {
    const QP = load();
    playlist(QP, CATS, FILMS);
    assert.strictEqual(QP.taste.empty(), true);
    assert.deepStrictEqual(ids(get(cb => QP.taste.suggest(cb))), []);
});

test('suggestions: films of the liked category, best rated first, unrated left out', () => {
    const QP = load();
    playlist(QP, CATS, FILMS);
    QP.taste.note({ cat: '1' }, 1);
    assert.strictEqual(QP.taste.empty(), false);
    assert.deepStrictEqual(ids(get(cb => QP.taste.suggest(cb))), [2, 1, 8]);
});

test('suggestions: equal ratings, the kind watched most comes first', () => {
    const QP = load();
    playlist(QP, CATS, FILMS);
    QP.taste.note({ cat: '1' }, 1);
    QP.taste.note({ cat: '2' }, 3);
    assert.deepStrictEqual(ids(get(cb => QP.taste.suggest(cb))), [5, 2, 4, 1, 8]);
});

test('suggestions: films watched or in progress are left out', () => {
    const QP = load();
    playlist(QP, CATS, FILMS);
    QP.taste.note({ cat: '1' }, 2);
    QP.watched.add('vod', 2);
    QP.resume.set({ kind: 'vod', id: 8, t: 40, d: 100 });
    assert.deepStrictEqual(ids(get(cb => QP.taste.suggest(cb))), [1]);
});

test('suggestions: a genre given by the list counts, whatever the category', () => {
    const QP = load();
    playlist(QP, CATS, FILMS);
    QP.taste.note({ cat: 'none', genre: 'Drame, ESPACE' }, 2);
    assert.deepStrictEqual(ids(get(cb => QP.taste.suggest(cb))), [7]);
    assert.deepStrictEqual(plain(JSON.parse(QP.store.get('taste', null) ? JSON.stringify(QP.store.get('taste')) : '{}')), { c: {}, g: { drame: 2, espace: 2 } });
});

test('suggestions: a favourite removed takes its weight back', () => {
    const QP = load();
    playlist(QP, CATS, FILMS);
    QP.taste.note({ cat: '2', genre: 'Humour' }, 3);
    QP.taste.note({ cat: '2', genre: 'Humour' }, -3);
    assert.strictEqual(QP.taste.empty(), true);
    QP.taste.note({ cat: '2' }, -3); // never below nothing
    assert.strictEqual(QP.taste.empty(), true);
});

test('suggestions: one profile for every playlist, by the name of the category', () => {
    const QP = load();
    playlist(QP, CATS, FILMS);
    QP.taste.note({ cat: '2' }, 2); // "Comédie " in the first playlist
    playlist(QP, [{ id: 'x9', name: 'COMEDIE' }, { id: 'x1', name: 'Horreur' }], [{ id: 50, cat: 'x9', name: 'Other', rating: 5 }, { id: 51, cat: 'x1', name: 'No', rating: 9 }]);
    assert.deepStrictEqual(ids(get(cb => QP.taste.suggest(cb))), [50]);
});

test('suggestions: sixty films at most, and names of object fields do no harm', () => {
    const QP = load(), many = [];
    for (let i = 0; i < 200; i++) { many.push({ id: i, cat: 'k', name: 'F' + i, rating: 1 + (i % 9), genre: 'constructor' }); }
    playlist(QP, [{ id: 'k', name: 'constructor' }, { id: 'p', name: '__proto__' }], many);
    assert.deepStrictEqual(ids(get(cb => QP.taste.suggest(cb))), []);
    QP.taste.note({ cat: 'p', genre: '__proto__' }, 2);
    assert.strictEqual(QP.taste.empty(), true);
    QP.taste.note({ cat: 'k' }, 1);
    const r = get(cb => QP.taste.suggest(cb)).value;
    assert.strictEqual(r.length, 60);
    assert.strictEqual(r[0].rating, 9);
    assert(r.every((f, i) => i === 0 || f.rating <= r[i - 1].rating));
});

// ---------------------------------------------------------------- profiles
// What the device holds under a key, undefined when nothing
const raw = (QP, k) => { const v = QP.store.get(k, undefined); return v === undefined ? undefined : plain(v); };

test('profiles: the first one keeps the keys of the versions without profiles', () => {
    const QP = load();
    assert.deepStrictEqual(plain(QP.profiles.all()), [{ id: '', name: '' }]);
    assert.strictEqual(QP.profiles.current().id, '');
    QP.userdata.setScope('', 'p1');
    QP.resume.set({ kind: 'vod', id: 1, t: 40 });
    QP.favs.toggle({ kind: 'live', id: 2 });
    QP.watched.add('vod', 3);
    QP.lastChannel.set({ cat: '*', id: 2 });
    ['resume.p1', 'fav.p1', 'watched.p1', 'last.p1'].forEach(k => assert.notStrictEqual(raw(QP, k), undefined, k));
});

test('profiles: a second one starts empty, writes under its own keys, leaves the first intact', () => {
    const QP = load();
    playlist(QP, CATS, FILMS);
    QP.userdata.setScope('', 'p1');
    QP.resume.set({ kind: 'vod', id: 1, t: 40 });
    QP.taste.note({ cat: '1' }, 2);
    const p = QP.profiles.add('Kids');
    assert.strictEqual(p.id, 'u2');
    QP.profiles.use(p.id);
    assert.strictEqual(QP.profiles.current().name, 'Kids');
    assert.strictEqual(QP.resume.get('vod', 1), null);
    assert.strictEqual(QP.taste.empty(), true);
    QP.resume.set({ kind: 'vod', id: 9, t: 70 });
    QP.favs.toggle({ kind: 'vod', id: 9 });
    QP.taste.note({ cat: '2' }, 1);
    ['resume.u2.p1', 'fav.u2.p1', 'taste.u2'].forEach(k => assert.notStrictEqual(raw(QP, k), undefined, k));
    QP.profiles.use('');
    assert.strictEqual(QP.resume.get('vod', 1).t, 40);
    assert.strictEqual(QP.resume.get('vod', 9), null);
    assert.strictEqual(QP.favs.has('vod', 9), false);
    assert.strictEqual(QP.taste.empty(), false);
});

test('profiles: removing one deletes its keys only; removing a playlist deletes it for every profile', () => {
    const QP = load();
    playlist(QP, CATS, FILMS);
    QP.store.set('playlists', [{ id: 'p1', type: 'm3u', url: 'http://a/x.m3u' }, { id: 'p2', type: 'm3u', url: 'http://b/x.m3u' }]);
    const fill = (profile, pl) => { QP.userdata.setScope(profile, pl); QP.resume.set({ kind: 'vod', id: 1, t: 40 }); QP.favs.toggle({ kind: 'vod', id: 1 }); QP.watched.add('vod', 1); QP.lastChannel.set({ cat: '*', id: 1 }); };
    const a = QP.profiles.add('A'), b = QP.profiles.add('B');
    assert.deepStrictEqual([a.id, b.id], ['u2', 'u3']);
    ['', 'u2', 'u3'].forEach(pr => ['p1', 'p2'].forEach(pl => fill(pr, pl)));
    QP.profiles.use('u2');
    QP.taste.note({ cat: '1' }, 2);
    assert.strictEqual(QP.profiles.remove(''), false);
    assert.strictEqual(QP.profiles.remove('u2'), true);
    assert.strictEqual(QP.profiles.current().id, ''); // the one in use is gone: back on the first
    assert.strictEqual(raw(QP, 'profile'), undefined);
    ['resume.u2.p1', 'fav.u2.p1', 'watched.u2.p2', 'last.u2.p2', 'taste.u2'].forEach(k => assert.strictEqual(raw(QP, k), undefined, k));
    ['resume.p1', 'fav.p2', 'resume.u3.p1', 'last.u3.p2'].forEach(k => assert.notStrictEqual(raw(QP, k), undefined, k));
    assert.strictEqual(QP.profiles.add('C').id, 'u2'); // a free id is used again: nothing of the old one is left under it
    QP.playlists.remove('p2');
    ['resume.p2', 'fav.u3.p2', 'watched.u3.p2', 'last.p2'].forEach(k => assert.strictEqual(raw(QP, k), undefined, k));
    ['resume.p1', 'resume.u3.p1'].forEach(k => assert.notStrictEqual(raw(QP, k), undefined, k));
});

test('profiles: six at most, renamed in place', () => {
    const QP = load();
    for (let i = 0; i < 5; i++) { assert.notStrictEqual(QP.profiles.add('P' + i), null); }
    assert.strictEqual(QP.profiles.add('one too many'), null);
    assert.strictEqual(QP.profiles.all().length, 6);
    QP.profiles.rename('u3', 'Renamed');
    assert.strictEqual(QP.profiles.all()[2].name, 'Renamed');
    QP.profiles.rename('', 'Me');
    assert.strictEqual(QP.profiles.label(QP.profiles.all()[0]), 'Me');
});

// ---------------------------------------------------------------- helpers the sources rely on
test('helpers: address of a server, texts folded for the search, base64', () => {
    const QP = load(), U = QP.util;
    assert.strictEqual(U.b64utf8(b64('Çà et là')), 'Çà et là');
    assert.strictEqual(U.b64utf8(''), '');
    assert.strictEqual(U.fold('Éléphant ÇA'), 'elephant ca');
    assert.strictEqual(U.trim('  a b \r\n'), 'a b');
    assert.strictEqual(U.host('https://box.lan:8443/x?y'), 'box.lan:8443');
    assert.strictEqual(U.errDetail({ code: 'http', status: 404, ms: 12 }), 'http 404, 12 ms');
});

let failed = 0;
tests.forEach(t => {
    try {
        t.fn();
        console.log('PASS ' + t.name);
    } catch (e) {
        failed++;
        console.log('FAIL ' + t.name + '\n     ' + String(e.message).split('\n').slice(0, 12).join('\n     '));
    }
});
console.log(tests.length + ' unit tests, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
