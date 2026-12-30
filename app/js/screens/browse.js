// Screen: the catalogue of a section (live TV, movies, series). Categories on the left, their content on the
// right; for live TV, the preview window and the programme guide.
// Fast zapping lives here: nothing may block between a key and the picture.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Api = QP.api, Resume = QP.resume, Player = QP.player, Prefs = QP.prefs, T = QP.t, Icon = QP.icon, K = QP.KEY, UI = QP.ui;
    var $ = U.byId;
    var screens = UI.screens, go = UI.go, back = UI.back, topScreen = UI.topScreen, VGrid = UI.VGrid, promptBox = UI.promptBox, imgTag = UI.imgTag, resumeBar = UI.resumeBar, Row = UI.Row, Header = UI.Header;

    var B = { tab: 'live', zone: 'cats', mem: {}, token: 0, catTimer: null, epgTimer: null, built: false, cats: null, grid: null, list: null,
        num: null, pending: null }; // pending: { cat, id }, the channel to open as soon as the lists are there

    // Number of titles of a category: its own count for one the application adds, else the count of the
    // server once known (see loadCounts).
    function catCount(c) {
        var counts = tabMem().counts;
        if (c.spec && c.spec.count) { return c.spec.count(B.tab); }
        return counts ? String(counts[c.id] || 0) : '';
    }

    function renderCat(c) {
        return Row({ icon: c.icon || 'folder', label: c.name, count: catCount(c), dim: c.pseudo });
    }

    // The numbers come after the categories are on screen: they need the whole list of the section
    function loadCounts() {
        var tab = B.tab, mem = tabMem();
        Api.counts(tab, function (err, counts) {
            if (err || B.tab !== tab || tabMem() !== mem) { return; }
            mem.counts = counts;
            B.cats.redraw();
        });
    }

    function renderChannel(c, i) {
        return '<div class="ch"><span class="ch-num">' + (i + 1) + '</span>' +
            (c.icon ? '<img class="ch-ico" src="' + U.esc(c.icon) + '" alt="">' : '') +
            '<span class="ch-name">' + U.esc(c.name) + '</span>' + (QP.favs.has('live', c.id) ? '<span class="ch-fav">' + Icon('fav', 28) + '</span>' : '') + '</div>';
    }

    // What is written over a poster: the mark top left, the minimum age top right (left of the check of a
    // film already watched). Each piece is a choice of the settings ('po...' in QP.prefs): a new one is one
    // line here and one line there.
    function posterBadges(m, watched) {
        var html = '';
        if (m.rating > 0 && Prefs.get('poRating')) { html += '<div class="po-r">★ ' + m.rating.toFixed(1) + '</div>'; }
        if (m.age && Prefs.get('poAge')) { html += '<div class="po-a' + (watched ? ' w' : '') + '">' + U.esc(m.age) + '+</div>'; }
        return html;
    }

    function renderPoster(m) {
        var kind = m.kind || (B.tab === 'vod' ? 'vod' : 'none'); // a series is not played, its episodes are
        var watched = QP.watched.has(kind, m.id);
        return '<div class="po"><div class="po-img"><div class="po-ph">' + U.esc(m.name) + '</div>' + imgTag(m.icon) +
            resumeBar(kind, m.id, 'po-bar') + (watched ? '<div class="po-w">' + Icon('check', 26) + '</div>' : '') + '</div>' +
            posterBadges(m, watched) +
            '<div class="po-t">' + U.esc(m.name) + '</div></div>';
    }

    function browseBuild() {
        if (B.built) { return; }
        B.built = true;
        // A pointer. A category: its content at once, and what OK does on a line of the application (search,
        // sort). A poster: it opens. A channel: the first click brings the cursor and the preview, a click on
        // the channel under the cursor goes full screen, as OK does.
        B.cats = new VGrid($('cats'), { cols: 1, cw: 410, ch: 64, h: 896, render: renderCat, onWheel: wheel('cats'),
            onPick: function (i, was) {
                var cat = B.cats.current();
                B.pending = null;
                setZone('cats');
                if (!was) {
                    clearTimeout(B.catTimer);
                    loadItems(0);
                }
                if (cat.spec && cat.spec.ok) { cat.spec.ok(); }
            } });
        B.grid = new VGrid($('grid'), { cols: 6, cw: 235, ch: 400, h: 930, render: renderPoster, onWheel: wheel('items'),
            onPick: function () {
                B.pending = null;
                setZone('items');
                itemActivate(B.grid.current());
            } });
        B.list = new VGrid($('list'), { cols: 1, cw: 790, ch: 78, h: 936, render: renderChannel, onWheel: wheel('items'),
            onPick: function (i, was) {
                var under = was && B.zone === 'items';
                B.pending = null;
                setZone('items');
                if (under) { itemActivate(B.list.current()); }
            } });
        // A number typed on the remote: the cursor goes to that channel of the list
        B.num = new UI.NumEntry({
            max: function () { return B.list.items.length; },
            label: function (n) { return B.list.items[n - 1].name; },
            onDone: function (n) {
                B.list.index = n - 1;
                B.list.update();
                setZone('items');
            }
        });
    }

    // The wheel over a list: the cursor goes to that list, then up or down
    function wheel(zone) {
        return function (direction) {
            if (B.zone !== zone) { setZone(zone); }
            screens.browse.onKey(UI.wheelKey(direction));
        };
    }

    function tabMem() {
        if (!B.mem[B.tab]) { B.mem[B.tab] = { cat: -1, item: 0, search: null, query: '' }; }
        return B.mem[B.tab];
    }

    function itemsGrid() { return B.tab === 'live' ? B.list : B.grid; }

    function browseMsg(text) { $('b-msg').innerHTML = U.esc(text || ''); }

    function browseDrawZone() {
        // The section is chosen on the home screen: here its name is only a title
        Header($('b-head'), { icon: B.tab, title: T('tab.' + B.tab), tone: B.tab });
        B.cats.setFocused(B.zone === 'cats');
        B.grid.setFocused(B.zone === 'items');
        B.list.setFocused(B.zone === 'items');
    }

    function setZone(zone) {
        B.zone = zone;
        browseDrawZone();
        if (zone === 'items' && B.tab === 'live') { scheduleEpg(); }
    }

    function selectTab(id) {
        pvStop();
        B.tab = id;
        B.token++;
        clearTimeout(B.catTimer);
        screens.browse.el.className = 'screen active tab-' + id;
        browseMsg('');
        $('epg').innerHTML = '';
        browseDrawZone();
        loadCats();
    }

    function loadCats() {
        var token = ++B.token, tab = B.tab, mem = tabMem();
        B.cats.setItems([]);
        itemsGrid().setItems([]);
        browseMsg(T('loading'));
        Api.categories(tab, function (err, cats) {
            var list, i;
            if (token !== B.token) { return; }
            if (err) { return browseMsg(U.errMsg(err)); }
            list = pseudoCats(tab);
            mem.firstReal = list.length;
            list = list.concat(cats);
            if (mem.cat < 0 || mem.cat >= list.length) { mem.cat = cats.length ? mem.firstReal : mem.firstReal - 1; }
            if (B.pending) { // the category of the channel to open; gone since: every channel
                for (i = 0, mem.cat = mem.firstReal - 1; i < list.length; i++) { if (list[i].id === B.pending.cat) { mem.cat = i; } }
                mem.item = 0;
            }
            B.cats.setItems(list, mem.cat);
            loadItems(mem.item);
            loadCounts();
        });
    }

    // ---------------------------------------------------------------- categories of the application
    // The categories added before those of the server. Each one says:
    //   when(tab)             it exists (always, when absent)
    //   name(tab)             its text
    //   count(tab)            the number on its line; absent: the count of the server
    //   load(tab, mem, done)  its content, done(err, items, text when empty); absent: asked to the server
    //   ok()                  what OK does on its line; absent: OK goes to its content
    //   fresh                 its content may change while another screen is open: listed again on the way back
    function none() { return ''; }

    function countOf(kept) { return function (tab) { return String(kept.list(tab).length); }; }

    var SPECIAL = [
        { id: '@search', icon: 'search', name: function () { return T('cat.search'); }, count: none, ok: search,
            load: function (tab, mem, done) { done(null, U.sortItems(mem.search || [], sortMode(tab)), mem.search ? T('search.none', mem.query) : T('search.press')); } },
        { id: '@sort', icon: 'sort', name: sortLabel, count: none, ok: sortNext,
            when: function (tab) { return tab !== 'live'; },
            load: function (tab, mem, done) { done(null, [], T('sort.press')); } },
        // "Reprendre" and "Favoris" exist only while they hold something
        { id: '@resume', icon: 'resume', name: function () { return T('cat.resume'); }, count: countOf(Resume), fresh: true,
            when: function (tab) { return tab !== 'live' && Resume.list(tab).length > 0; },
            load: function (tab, mem, done) { done(null, Resume.list(tab), T('resume.none')); } },
        { id: '@fav', icon: 'fav', name: function () { return T('cat.fav'); }, count: countOf(QP.favs), fresh: true,
            when: function (tab) { return QP.favs.list(tab).length > 0; },
            load: function (tab, mem, done) { done(null, QP.favs.list(tab), T('cat.empty')); } },
        // Films of the kind the user watches, best rated first: once a film was watched or kept, and worked out
        // when the user enters, not for a number on the line
        { id: '@suggest', icon: 'star', name: function () { return T('cat.suggest'); }, count: none, fresh: true,
            when: function (tab) { return tab === 'vod' && !QP.taste.empty(); },
            load: function (tab, mem, done) { QP.taste.suggest(function (err, list) { done(err, list, T('suggest.none')); }); } },
        { id: '*', icon: 'all', name: function () { return T('cat.all'); } }
    ];

    function pseudoCats(tab) {
        var list = [], i, spec;
        for (i = 0; i < SPECIAL.length; i++) {
            spec = SPECIAL[i];
            if (!spec.when || spec.when(tab)) { list.push({ id: spec.id, name: spec.name(tab), pseudo: true, icon: spec.icon, spec: spec }); }
        }
        return list;
    }

    // A category of the server, and "Tout": the whole section
    function loadFromServer(cat) {
        return function (tab, mem, done) {
            Api.streams(tab, cat.id === '*' ? null : cat.id, function (err, items) { done(err, err ? null : U.sortItems(items, sortMode(tab)), T('cat.empty')); });
        };
    }

    // Order of the films and of the series: one choice per section, kept. OK on its line goes to the next one.
    function sortMode(tab) { return tab === 'live' ? '' : Prefs.get('sort.' + tab); } // channels keep the order of the server

    function sortLabel(tab) { return T('sort.label', T('sort.' + (sortMode(tab) || 'none'))); }

    function sortNext() {
        var tab = B.tab, cat = B.cats.current();
        Prefs.next('sort.' + tab);
        tabMem().item = 0;
        cat.name = sortLabel(tab);
        B.cats.redraw();
    }

    function showItems(items, index, emptyText) {
        var p = B.pending, i;
        itemsGrid().setItems(items, index || 0);
        browseMsg(items.length ? '' : emptyText);
        if (!items.length && B.zone === 'items') { setZone('cats'); }
        if (B.tab === 'live') { scheduleEpg(); }
        B.pending = null;
        for (i = 0; p && B.tab === 'live' && i < items.length; i++) { // start on the last channel: straight to full screen
            if (items[i].id === p.id) {
                B.list.index = i;
                B.list.update();
                setZone('items');
                return itemActivate(items[i]);
            }
        }
    }

    function loadItems(index) {
        var token = ++B.token, tab = B.tab, mem = tabMem(), cat = B.cats.current();
        if (!cat) { return showItems([], 0, T('cat.none')); }
        mem.cat = B.cats.index;

        itemsGrid().setItems([]);
        browseMsg(T('loading'));
        ((cat.spec && cat.spec.load) || loadFromServer(cat))(tab, mem, function (err, items, emptyText) {
            if (token !== B.token) { return; }
            if (err) { return browseMsg(U.errMsg(err)); }
            showItems(items, index, emptyText);
        });
    }

    function search() {
        var tab = B.tab, mem = tabMem();
        promptBox(T('search.in.' + tab), mem.query, function (query) {
            var token = ++B.token, needle = U.fold(query).replace(/^\s+|\s+$/g, '');
            if (!needle) { return; }
            mem.query = query;
            itemsGrid().setItems([]);
            browseMsg(T('search.busy'));
            Api.streams(tab, null, function (err, items) {
                var out = [], i;
                if (token !== B.token) { return; }
                if (err) { return browseMsg(U.errMsg(err)); }
                for (i = 0; i < items.length; i++) {
                    if (U.fold(items[i].name).indexOf(needle) >= 0) { out.push(items[i]); }
                }
                mem.search = out;
                showItems(U.sortItems(out, sortMode(tab)), 0, T('search.none', query));
                if (out.length) { setZone('items'); }
            });
        });
    }

    // "Reprendre" appears with the first saved position and goes with the last one; "Favoris" likewise.
    // Returns true when the category that was displayed has just been removed.
    function syncResumeCat() {
        var items = B.cats.items, cur = B.cats.current(), mem = tabMem(), want, i, same, idx, real;
        if (!items.length) { return false; }
        want = pseudoCats(B.tab);
        real = items.slice(mem.firstReal);
        same = want.length === mem.firstReal;
        for (i = 0; same && i < want.length; i++) { same = items[i].id === want[i].id; }
        if (same) { return false; }
        for (i = 0; i < want.length; i++) { if (cur && want[i].id === cur.id) { cur = want[i]; } }
        items = want.concat(real);
        idx = items.indexOf(cur);
        mem.firstReal = want.length;
        B.cats.setItems(items, idx < 0 ? want.length - 1 : idx); // removed: falls back on "Tout"
        mem.cat = B.cats.index;
        return idx < 0;
    }

    // Place of a channel in the favourites as they are now; its old place when it is no longer one
    function favIndex(channel) {
        var list = QP.favs.list('live'), i;
        for (i = 0; channel && i < list.length; i++) { if (list[i].id === channel.id) { return i; } }
        return Math.max(0, Math.min(B.list.index, list.length - 1));
    }

    function scheduleCatLoad() {
        clearTimeout(B.catTimer);
        B.token++;
        B.catTimer = setTimeout(function () { loadItems(0); }, 300);
    }

    // ---------------------------------------------------------------- channel preview
    // The focused channel plays in a window next to the list. OK sends that same stream to full screen without
    // reopening it, BACK brings it back to the window: going from one channel to another never leaves the list.
    var PV_RECT = { x: 1280, y: 136, w: 600, h: 338 }; // same numbers as the .pvm pieces in app.css
    var PV_DELAY = 300; // ms without a key before the stream is opened: scrolling the list opens one connection, not twenty
    var PV = { id: null, timer: null, ready: false, failed: false };

    function pvMsg(text) { $('pv-msg').innerHTML = U.esc(text || ''); }

    function pvCallbacks() {
        var fail = function () {
            PV.failed = true;
            Player.stop();
            document.documentElement.classList.remove('playing');
            pvMsg(T('pv.none'));
        };
        return {
            rect: PV_RECT,
            buffer: Prefs.get('bufLive'),
            onReady: function () {
                PV.ready = true;
                pvMsg('');
            },
            onEnd: fail,
            onError: fail
        };
    }

    function pvOpen(channel) {
        PV.id = channel.id;
        PV.ready = false;
        PV.failed = false;
        pvMsg(T('loading'));
        document.documentElement.classList.add('playing');
        Player.open(Api.streamUrl('live', channel.id, Prefs.get('liveFmt')), pvCallbacks(), Prefs.get('engLive'));
    }

    function pvStop() {
        clearTimeout(PV.timer);
        if (PV.id !== null) { Player.stop(); }
        PV.id = null;
        pvMsg('');
        document.documentElement.classList.remove('playing');
    }

    function pvSchedule() {
        var channel = B.list.current();
        clearTimeout(PV.timer);
        if (B.tab !== 'live' || B.zone !== 'items' || !channel) { return; }
        if (PV.id === channel.id && !PV.failed) { return; }
        PV.timer = setTimeout(function () {
            if (B.tab === 'live' && B.list.current() === channel && topScreen() === screens.browse) { pvOpen(channel); }
        }, PV_DELAY);
    }

    // ---------------------------------------------------------------- EPG panel
    function epgRender(channel, programmes) {
        var html = '<div class="epg-ch ell">' + U.esc(channel.name) + '</div>', now = new Date().getTime() / 1000, i, p, first = true;
        for (i = 0; i < programmes.length; i++) {
            p = programmes[i];
            if (p.stop && p.stop < now) { continue; }
            if (first) {
                first = false;
                html += '<div class="epg-now"><div class="epg-time">' + U.fmtClock(new Date(p.start * 1000)) + ' – ' + U.fmtClock(new Date(p.stop * 1000)) + '</div>' +
                    '<div class="epg-title">' + U.esc(p.title) + '</div>' +
                    (p.stop > p.start && p.start <= now ? '<div class="epg-pbar"><div class="epg-pfill w' + Math.max(0, Math.min(100, Math.round((now - p.start) * 100 / (p.stop - p.start)))) + '"></div></div>' : '') +
                    '<div class="epg-desc">' + U.esc(p.desc) + '</div></div>';
            } else {
                html += '<div class="epg-next"><span>' + U.fmtClock(new Date(p.start * 1000)) + '</span>' + U.esc(p.title) + '</div>';
            }
        }
        if (first) { html += '<div class="epg-none">' + U.esc(T('epg.none')) + '</div>'; }
        $('epg').innerHTML = html;
    }

    function scheduleEpg() {
        clearTimeout(B.epgTimer);
        var channel = B.list.current();
        pvSchedule();
        if (B.tab !== 'live' || !channel) {
            $('epg').innerHTML = '';
            return;
        }
        B.epgTimer = setTimeout(function () {
            Api.epg(channel.id, function (list) {
                if (B.tab === 'live' && B.list.current() === channel) { epgRender(channel, list); }
            });
        }, 400);
    }

    // ---------------------------------------------------------------- activation
    // The arrows in the content: columns and lines to move by
    var STEPS = {};
    STEPS[K.LEFT] = [-1, 0];
    STEPS[K.RIGHT] = [1, 0];
    STEPS[K.UP] = [0, -1];
    STEPS[K.DOWN] = [0, 1];

    function itemActivate(item) {
        var mem = tabMem(), cat;
        mem.item = itemsGrid().index;
        if (B.tab === 'live') {
            cat = B.cats.current();
            return go('player', { queue: B.list.items.map(function (c) { return { kind: 'live', id: c.id, name: c.name, icon: c.icon }; }), index: B.list.index, host: HOST,
                cat: cat && cat.id !== '@search' ? cat.id : '*' }); // the category the channel is found in again at the next start
        }
        if (item.kind === 'series') { // an episode from "Reprendre"
            return go('player', { queue: [{ kind: 'series', id: item.id, ext: item.ext, name: item.name, icon: item.icon }], index: 0, startMs: item.t * 1000 });
        }
        if (B.tab === 'vod') { return go('detail', item); }
        go('series', item);
    }

    screens.browse = {
        el: $('s-browse'),
        enter: function (arg) {
            var tab = (arg && arg.tab) || 'live';
            browseBuild();
            B.pending = (arg && arg.last) || null;
            B.zone = 'cats';
            selectTab(tab);
        },
        resume: function () {
            var cat, removed;
            screens.browse.el.className = 'screen active tab-' + B.tab;
            removed = syncResumeCat();
            cat = B.cats.current();
            if (B.tab === 'live') { // back from full screen: the list follows the channel that was reached there
                if (removed) {
                    loadItems(0);
                } else if (cat && cat.id === '@fav') { // a favourite may have been removed from the full screen
                    showItems(QP.favs.list('live'), favIndex(B.list.current()), T('cat.empty'));
                } else {
                    B.list.update();
                    if (B.favSeen !== QP.favs.changes) { B.list.redraw(); } // hearts: only when one changed, Back stays light
                }
                if (B.favSeen !== QP.favs.changes) { B.cats.redraw(); } // number of favourites
                B.favSeen = QP.favs.changes;
                return scheduleEpg();
            }
            if (removed) {
                loadItems(0);
            } else if (cat && cat.spec && cat.spec.fresh) { // a film just watched leaves the positions and the suggestions
                loadItems(itemsGrid().index);
            } else {
                itemsGrid().redraw();
            }
        },
        leave: function () {
            B.num.cancel();
            pvStop();
        },
        onKey: function (k) {
            var grid = itemsGrid(), cat, step;
            B.pending = null; // the user took over
            if (B.tab === 'live' && B.num.key(k)) { return true; }
            if (B.zone === 'cats') {
                cat = B.cats.current();
                if (k === K.UP || k === K.DOWN) {
                    if (B.cats.move(0, k === K.UP ? -1 : 1)) { scheduleCatLoad(); }
                } else if (k === K.CHUP || k === K.CHDOWN) {
                    B.cats.page(k === K.CHUP ? -1 : 1);
                    scheduleCatLoad();
                } else if (k === K.ENTER && cat && cat.spec && cat.spec.ok) {
                    cat.spec.ok();
                } else if (k === K.RIGHT || k === K.ENTER) {
                    if (grid.items.length) { setZone('items'); }
                } else if (k === K.BACK) {
                    back(); // home
                }
                return true;
            }

            // items
            step = STEPS[k];
            if (step) {
                if (!grid.move(step[0], step[1]) && k === K.LEFT) { setZone('cats'); } // left of the first column: the categories
            } else if (k === K.CHUP || k === K.CHDOWN) {
                grid.page(k === K.CHUP ? -1 : 1);
            } else if (k === K.ENTER) {
                if (grid.current()) { itemActivate(grid.current()); }
                return true;
            } else if (k === K.BACK) {
                setZone('cats');
                return true;
            } else {
                return true;
            }
            if (B.tab === 'live') { scheduleEpg(); }
            return true;
        }
    };


    // ---------------------------------------------------------------- for the other screens
    // Another playlist was opened: nothing kept of the previous one
    screens.browse.reset = function () {
        B.mem = {};
    };

    // At the start of the application: opens the channel watched last, when the user asked for it in the
    // settings and there is one. Otherwise the home screen stays.
    screens.browse.startLast = function () {
        var last = QP.lastChannel.get();
        if (Prefs.get('startLive') && last) { go('browse', { tab: 'live', last: last }); }
    };

    // What the full screen gets with the channel list (see itemActivate): the stream of the preview window is
    // handed to it and back, never reopened, and the list follows the channel it reaches.
    var HOST = {
        follow: function (index) { B.list.index = index; },
        // The full screen asks for the stream of this channel: { ready } when the window plays it, else null
        take: function (id) {
            var playing = id !== null && PV.id === id && !PV.failed;
            clearTimeout(PV.timer);
            PV.id = null;
            return playing ? { ready: PV.ready } : null;
        },
        // The full screen gives its stream back to the window
        give: function (id, ready) {
            PV.id = id;
            PV.ready = ready;
            PV.failed = false;
            Player.setCallbacks(pvCallbacks());
            Player.setAspect('fit');
            Player.setRect(PV_RECT);
            pvMsg(ready ? '' : T('loading'));
        }
    };

    // The preview does not keep a connection open while the application is in the background
    screens.browse.onHide = pvStop;
    screens.browse.onShow = pvSchedule;
})();
