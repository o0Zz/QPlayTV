// Screen: full-screen playback, for a channel, a movie or an episode. The bar, the options panel, zapping.
// Playback itself is in ../player.js; a channel coming from the preview window keeps its stream. This screen
// knows no other screen: the one that opens it gives the list, and what to do with the stream on the way back.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Api = QP.api, Prefs = QP.prefs, Resume = QP.resume, Player = QP.player, T = QP.t, Icon = QP.icon, K = QP.KEY, UI = QP.ui;
    var $ = U.byId;
    var screens = UI.screens, back = UI.back, Legend = UI.Legend, toast = UI.toast;

    var PL = { q: [], i: 0, live: false, pos: 0, dur: 0, ready: false, osdTimer: null, seekTarget: null, seekTimer: null, seekCount: 0, lastSave: 0,
        retries: 0, retryTimer: null, zapTimer: null, subTimer: null, menu: null, menuIdx: 0, subIndex: -1, failed: false };

    var MAX_RETRIES = 3;

    function plItem() { return PL.q[PL.i]; }

    function plMsg(text) { $('p-msg').innerHTML = U.esc(text || ''); }

    function plDrawOsd() {
        var shown = PL.seekTarget !== null ? PL.seekTarget : PL.pos;
        if (PL.shownPaused !== Player.isPaused()) { // redrawn only when it changes
            PL.shownPaused = Player.isPaused();
            $('p-state').className = PL.shownPaused ? 'paused' : '';
            $('p-state').innerHTML = Icon(PL.shownPaused ? 'pause' : 'play', 44);
        }
        if (PL.live) { return plDrawEpg(); }
        $('p-cur').innerHTML = U.fmtTime(shown / 1000);
        $('p-dur').innerHTML = PL.dur ? U.fmtTime(PL.dur / 1000) : '';
        $('p-fill').style.width = (PL.dur ? Math.min(100, shown * 100 / PL.dur) : 0) + '%';
    }

    // Live: the bar shows the programme on air (title, start, end, how far it is) and the one after.
    // Texts are rewritten only when the programme changes; the line moves at each call.
    function plDrawEpg() {
        var list = PL.epg || [], now = new Date().getTime() / 1000, cur = null, next = null, i;
        for (i = 0; i < list.length; i++) {
            if (!cur && list[i].start <= now && list[i].stop > now) { cur = list[i]; } else if (!next && list[i].start > now) { next = list[i]; }
        }
        if (PL.shownProg !== cur || PL.shownNext !== next) {
            PL.shownProg = cur;
            PL.shownNext = next;
            screens.player.el.className = 'screen active live' + (cur ? ' epg' : '');
            $('p-now').innerHTML = cur ? '<span class="p-badge">' + U.esc(T('p.live')) + '</span>' + U.esc(cur.title) : '';
            $('p-cur').innerHTML = cur ? U.fmtClock(new Date(cur.start * 1000)) : '';
            $('p-dur').innerHTML = cur ? U.fmtClock(new Date(cur.stop * 1000)) : '';
            $('p-sub').innerHTML = next ? U.esc(T('p.next', U.fmtClock(new Date(next.start * 1000)), next.title)) : '';
        }
        if (cur) { $('p-fill').style.width = Math.max(0, Math.min(100, (now - cur.start) * 100 / (cur.stop - cur.start))) + '%'; }
    }

    function plShowOsd(sticky) {
        $('p-osd').classList.add('on');
        plDrawOsd();
        clearTimeout(PL.osdTimer);
        if (!sticky) { PL.osdTimer = setTimeout(plHideOsd, 5000); }
    }

    function plHideOsd() {
        clearTimeout(PL.osdTimer);
        if (Player.isPaused()) { return; } // keep it while paused
        $('p-osd').classList.remove('on');
    }

    function plOsdVisible() { return $('p-osd').classList.contains('on'); }

    function plTitles() {
        var it = plItem();
        $('p-title').innerHTML = U.esc(it.name);
        $('p-sub').innerHTML = U.esc(it.sub || '');
        $('p-hint').innerHTML = Legend(PL.live ?
            [[['up', 'down'], 'p.k.zap'], ['ok', 'p.k.options'], ['back', 'p.k.list']] :
            [[['left', 'right'], 'p.k.seek'], ['ok', 'p.k.pause'], ['up', 'p.k.options'], ['back', 'p.k.exit']]);
        $('p-live').innerHTML = U.esc(T('p.live'));
        PL.shownPaused = null;
        clearTimeout(PL.epgTimer);
        if (PL.live) {
            PL.epg = null;
            PL.shownProg = false; // forces a redraw
            // After the zapping pause: ten channels crossed do not ask for ten programme guides
            PL.epgTimer = setTimeout(function () {
                Api.epg(it.id, function (list) {
                    if (plItem() !== it || !PL.live) { return; }
                    PL.epg = list;
                    if (plOsdVisible()) { plDrawEpg(); }
                });
            }, 300);
        }
    }

    function plSubtitle(text, durationMs) {
        var el = $('p-subs');
        clearTimeout(PL.subTimer);
        text = String(text || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '');
        el.innerHTML = U.esc(text).replace(/\n/g, '<br>');
        if (text) { PL.subTimer = setTimeout(function () { el.innerHTML = ''; }, durationMs || 3000); }
    }

    // A film counts once for the suggestions when it is started, and once more when it is watched to its end
    function plTaste(it, weight) {
        if (it.kind === 'vod' && !QP.watched.has('vod', it.id)) { QP.taste.note(it, weight); }
    }

    function plSave() {
        var it = plItem();
        if (!it || PL.live || !PL.ready) { return; }
        PL.lastSave = PL.pos;
        if (PL.pos < 30000) { return; }
        if (PL.dur && PL.pos > PL.dur * 0.95) { // the credits: watched, nothing to resume
            plTaste(it, 2);
            QP.watched.add(it.kind, it.id);
            return Resume.remove(it.kind, it.id);
        }
        if (!Resume.get(it.kind, it.id)) { plTaste(it, 1); }
        Resume.set({ kind: it.kind, id: it.id, ext: it.ext, name: it.sub ? it.name + ' — ' + it.sub : it.name, icon: it.icon || '', t: Math.floor(PL.pos / 1000), d: Math.floor(PL.dur / 1000),
            cat: it.cat, genre: it.genre }); // kind of the film, for the suggestions when it is resumed from another screen
    }

    function plReset(startMs, ready) {
        clearTimeout(PL.retryTimer);
        clearTimeout(PL.seekTimer);
        PL.pos = startMs || 0;
        PL.dur = 0;
        PL.ready = ready;
        PL.failed = false;
        PL.streaming = true;
        PL.seekTarget = null;
        PL.lastSave = PL.pos;
        PL.subIndex = -1;
        plSubtitle('');
        plMenuClose();
        plTitles();
        plMsg(ready ? '' : T('loading'));
        plShowOsd(!ready);
    }

    function plStart(startMs) {
        var it = plItem();
        plReset(startMs, false);
        Player.open(Api.streamUrl(it.kind, it.id, PL.live ? Prefs.get('liveFmt') : it.ext), plCallbacks(startMs), Prefs.get(PL.live ? 'engLive' : 'engVod'));
    }

    // The channel already plays in the preview window: same stream, full screen, nothing reopened
    function plAdopt(ready) {
        plReset(0, ready);
        Player.setCallbacks(plCallbacks(0));
        Player.setRect(null);
        plApplyAspect();
        plRemember();
    }

    function plCallbacks(startMs) {
        return {
            startMs: startMs || 0,
            buffer: Prefs.get(PL.live ? 'bufLive' : 'bufVod'),
            onReady: function () {
                PL.ready = true;
                PL.retries = 0;
                plRemember();
                PL.dur = Player.getDuration();
                plApplyAspect();
                plMsg('');
                plShowOsd();
            },
            onTime: function (ms) {
                PL.pos = ms;
                if (!PL.dur) { PL.dur = Player.getDuration(); }
                if (plOsdVisible()) { plDrawOsd(); }
                if (Math.abs(PL.pos - PL.lastSave) >= 10000) { plSave(); }
            },
            onBuffer: function (active, percent) {
                if (PL.ready) { plMsg(active ? T('p.buffering') + (percent ? ' ' + percent + ' %' : '') : ''); }
            },
            onEnd: plEnded,
            onError: plError,
            onSubtitle: plSubtitle
        };
    }

    function plRetry(reason) {
        PL.streaming = false;
        if (PL.retries >= MAX_RETRIES) {
            PL.failed = true;
            plMsg(T('p.failed', reason));
            plShowOsd(true);
            return;
        }
        PL.retries++;
        plMsg(T('p.reconnect', PL.retries, MAX_RETRIES));
        Player.stop();
        clearTimeout(PL.retryTimer);
        PL.retryTimer = setTimeout(function () { plStart(PL.live ? 0 : PL.pos); }, 1500);
    }

    function plError(text) {
        if (PL.live) { return plRetry(text); }
        PL.failed = true;
        plMsg(T('p.failed', text));
        plShowOsd(true);
    }

    function plEnded() {
        var it = plItem();
        if (PL.live) { return plRetry(T('p.ended')); }
        Resume.remove(it.kind, it.id);
        plTaste(it, 2);
        QP.watched.add(it.kind, it.id);
        if (it.kind === 'series' && PL.i < PL.q.length - 1 && Prefs.get('autoNext')) {
            PL.i++;
            return plStart(0);
        }
        PL.ready = false; // nothing to save
        back();
    }

    function plExit() {
        plSave();
        back();
    }

    function plSeek(deltaMs) {
        var base, max;
        if (PL.live || !PL.ready) { return; }
        PL.seekCount++;
        if (PL.seekCount > 12) { deltaMs *= 6; } else if (PL.seekCount > 5) { deltaMs *= 3; }
        base = PL.seekTarget !== null ? PL.seekTarget : PL.pos;
        max = PL.dur ? Math.max(0, PL.dur - 5000) : base + deltaMs;
        PL.seekTarget = Math.max(0, Math.min(max, base + deltaMs));
        plShowOsd();
        clearTimeout(PL.seekTimer);
        PL.seekTimer = setTimeout(function () {
            var target = PL.seekTarget;
            PL.seekTarget = null;
            PL.seekCount = 0;
            PL.pos = target;
            Player.seekTo(target);
            plDrawOsd();
        }, 700);
    }

    // The channel on screen and the one before it, kept between two visits of the full screen
    function plTrack() {
        var id = plItem().id;
        if (PL.curId !== undefined && PL.curId !== id) { PL.lastId = PL.curId; }
        PL.curId = id;
    }

    // Place in the list of the channel watched before this one, -1 when it is not in this list
    function plLastIndex() {
        var i;
        for (i = 0; PL.lastId !== undefined && i < PL.q.length; i++) { if (PL.q[i].id === PL.lastId) { return i; } }
        return -1;
    }

    function plLast() { plGoto(plLastIndex()); }

    // Kept for "start on the last channel". Called once the picture is there: nothing is written between a
    // key and the picture.
    function plRemember() {
        var it = plItem();
        if (!PL.live || PL.cat === undefined || PL.kept === it.id) { return; }
        PL.kept = it.id;
        QP.lastChannel.set({ cat: PL.cat, id: it.id });
    }

    function plZap(d) {
        var n = PL.q.length;
        if (n > 1) { plGoto((PL.i + d + n) % n); }
    }

    // Another channel of the list, by its place: zapping, a number typed, the channel before
    function plGoto(index) {
        if (index < 0 || index >= PL.q.length || index === PL.i) { return; }
        PL.i = index;
        plTrack();
        PL.retries = 0;
        PL.streaming = false;
        Player.stop();
        plTitles();
        plMsg('');
        plShowOsd(true);
        clearTimeout(PL.zapTimer);
        PL.zapTimer = setTimeout(function () { plStart(0); }, 400); // fast zapping opens one connection, not ten
    }

    function plQueueMove(d) {
        if (plItem().kind !== 'series' || PL.i + d < 0 || PL.i + d >= PL.q.length) { return; }
        plSave();
        PL.i += d;
        plStart(0);
    }

    // ---------------------------------------------------------------- tracks menu
    // Shape of the picture and size of the subtitles: choices of the user, kept between two starts

    function plAspect() {
        var list = Player.getAspects(), mode = Prefs.get('aspect');
        return list.indexOf(mode) < 0 ? 'fit' : mode;
    }

    // The preview window always shows the whole picture: the chosen shape is for the full screen
    function plApplyAspect() { if (PL.ready) { Player.setAspect(plAspect()); } }

    function plApplySubSize() { $('p-subs').className = 'sub-' + Prefs.get('subSize'); }

    // A line of the options: { icon, head, label, on, group, pick }. pick is what OK does; it returns false when
    // the device refuses. Lines of one group are one choice: the line picked gets the mark, the others lose it.
    function plFavEntry() {
        var it = plItem(), e = { head: T('cat.fav') };
        function show(on) {
            e.on = on;
            e.icon = on ? 'fav' : 'favoff';
            e.label = T(on ? 'detail.fav.on' : 'detail.fav.off');
        }
        show(QP.favs.has('live', it.id));
        e.pick = function () { show(QP.favs.toggle({ kind: 'live', id: it.id, name: it.name, icon: it.icon || '' })); };
        return e;
    }

    function plSubEntry(label, index, head) {
        return { icon: head ? 'subs' : '', head: head || '', label: label, on: PL.subIndex === index, group: 'text', pick: function () {
            if (!Player.setSubtitle(index)) { return false; }
            PL.subIndex = index;
            if (index < 0) { plSubtitle(''); }
        } };
    }

    function plMenuEntries() {
        var tracks = Player.getTracks(), aspects = Player.getAspects(), sizes = Prefs.values('subSize'), entries = [], last = plLastIndex();
        if (PL.live) { // first line: one more OK keeps the channel as a favourite
            entries.push(plFavEntry());
            if (last >= 0) {
                entries.push({ icon: 'replay', head: T('p.last'), label: PL.q[last].name, pick: function () {
                    plMenuClose();
                    plLast();
                } });
            }
        }
        tracks.audio.forEach(function (a, i) {
            entries.push({ icon: 'audio', head: i === 0 ? T('p.audio') : '', label: a.label, on: a.current, group: 'audio', pick: function () { return Player.setAudio(a.index); } });
        });
        if (tracks.text.length) { entries.push(plSubEntry(T('p.subs.off'), -1, T('p.subs'))); }
        tracks.text.forEach(function (t) { entries.push(plSubEntry(t.label, t.index)); });
        (aspects.length > 1 ? aspects : []).forEach(function (mode, i) {
            entries.push({ icon: 'aspect', head: i === 0 ? T('p.aspect') : '', label: T('p.aspect.' + mode), on: plAspect() === mode, group: 'aspect', pick: function () {
                Prefs.set('aspect', mode);
                return Player.setAspect(mode);
            } });
        });
        sizes.forEach(function (size, i) {
            entries.push({ icon: 'subsize', head: i === 0 ? T('p.subsize') : '', label: T('p.subsize.' + size), on: Prefs.get('subSize') === size, group: 'subsize', pick: function () {
                Prefs.set('subSize', size);
                plApplySubSize();
            } });
        });
        return entries;
    }

    function plMenuOpen() {
        if (!PL.menuUi) { PL.menuUi = new UI.Menu($('p-menu'), { onPick: plMenuPick }); }
        PL.menu = plMenuEntries();
        PL.menuUi.set(T('p.options'), PL.menu, 0);
        $('p-menu').classList.add('on');
    }

    function plMenuClose() {
        PL.menu = null;
        $('p-menu').classList.remove('on');
    }

    function plMenuKey(k) {
        if (PL.menuUi.key(k)) { return; }
        if (k === K.BACK || k === K.LEFT) { return plMenuClose(); }
        if (k === K.ENTER) { plMenuPick(); }
    }

    // OK on the line of the options under the cursor
    function plMenuPick() {
        var e = PL.menuUi.current(), i;
        if (e.pick() === false) { return toast(T('p.track.refused')); }
        if (!PL.menu) { return; } // the line closed the options
        for (i = 0; e.group && i < PL.menu.length; i++) {
            if (PL.menu[i].group === e.group) { PL.menu[i].on = PL.menu[i] === e; }
        }
        PL.menuUi.draw();
    }

    // ---------------------------------------------------------------- pointer
    // A click on the line of a film: the picture goes there. A click elsewhere closes the options when they
    // are open, else does what OK does (pause, bar, options).
    function plClick(e) {
        var r = $('p-bar').getBoundingClientRect(), near = (r.bottom - r.top) * 3, target;
        if (PL.menu) { return plMenuClose(), true; }
        if (!PL.live && PL.ready && PL.dur && plOsdVisible() && r.width > 0 &&
                e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top - near && e.clientY <= r.bottom + near) {
            target = Math.max(0, Math.min(PL.dur - 5000, Math.round((e.clientX - r.left) / r.width * PL.dur)));
            clearTimeout(PL.seekTimer);
            PL.seekTarget = null;
            PL.seekCount = 0;
            PL.pos = target;
            Player.seekTo(target);
            return plShowOsd(), true;
        }
        if (UI.hit.up(e.target, screens.player.el, function (el) { return el.hasAttribute('data-k'); })) { return false; } // a key of the legend
        screens.player.onKey(K.ENTER);
        return true;
    }

    // ---------------------------------------------------------------- keys
    // What a key does: one table for every content, one for live TV, one for films and episodes.
    function keys(table) {
        var map = {}, i, j;
        for (i = 0; i < table.length; i++) {
            for (j = 0; j < table[i][0].length; j++) { map[table[i][0][j]] = table[i][1]; }
        }
        return map;
    }

    function plShow() { plShowOsd(); }

    var KEYS_ALL = keys([
        [[K.BACK, K.STOP], plExit],
        [[K.INFO, K.TOOLS, K.YELLOW], plMenuOpen]
    ]);

    var KEYS_LIVE = keys([
        // Up is channel +, as the CH key of a remote control: the next channel of the list
        [[K.UP, K.CHUP], function () { plZap(1); }],
        [[K.DOWN, K.CHDOWN], function () { plZap(-1); }],
        [[K.LAST], plLast],
        [[K.ENTER], function () {
            if (PL.failed) {
                PL.retries = 0;
                plStart(0);
            } else if (plOsdVisible() && PL.ready) {
                plMenuOpen();
            } else {
                plShowOsd();
            }
        }]
    ]);

    var KEYS_VOD = keys([
        [[K.ENTER, K.PLAYPAUSE], function () {
            if (PL.failed) {
                plStart(PL.pos);
            } else if (PL.ready) {
                Player.toggle();
                plShowOsd();
            }
        }],
        [[K.PLAY], function () {
            Player.play();
            plShowOsd();
        }],
        [[K.PAUSE], function () {
            Player.pause();
            plShowOsd();
        }],
        [[K.LEFT], function () { plSeek(-10000); }],
        [[K.RIGHT], function () { plSeek(10000); }],
        [[K.RW], function () { plSeek(-60000); }],
        [[K.FF], function () { plSeek(60000); }],
        [[K.UP], plMenuOpen],
        [[K.DOWN], plShow],
        [[K.NEXT], function () { plQueueMove(1); }],
        [[K.PREV], function () { plQueueMove(-1); }]
    ]);

    screens.player = {
        el: $('s-player'),
        enter: function (arg) {
            var kept;
            PL.q = arg.queue;
            PL.i = arg.index || 0;
            PL.live = plItem().kind === 'live';
            PL.cat = arg.cat;
            if (PL.live) { plTrack(); }
            if (!PL.num) { UI.onClick(screens.player.el, plClick); }
            if (!PL.num) { // a number typed on the remote: that channel of the list; 0 alone: the channel before
                PL.num = new UI.NumEntry({
                    max: function () { return PL.q.length; },
                    label: function (n) { return PL.q[n - 1].name; },
                    onDone: function (n) { plGoto(n - 1); },
                    onZero: plLast
                });
            }
            PL.retries = 0;
            PL.seekCount = 0;
            document.documentElement.classList.add('playing');
            plApplySubSize();
            screens.player.el.className = 'screen active' + (PL.live ? ' live' : '');
            // host: the screen the channel list comes from, when it has a preview window ({ take, give, follow })
            PL.host = arg.host || null;
            kept = PL.host && PL.host.take(plItem().id);
            if (kept) { plAdopt(kept.ready); } else { plStart(arg.startMs || 0); }
        },
        leave: function () {
            clearTimeout(PL.osdTimer);
            clearTimeout(PL.seekTimer);
            clearTimeout(PL.retryTimer);
            clearTimeout(PL.zapTimer);
            clearTimeout(PL.subTimer);
            clearTimeout(PL.epgTimer);
            PL.num.cancel();
            plMenuClose();
            plMsg('');
            $('p-subs').innerHTML = '';
            $('p-osd').classList.remove('on');
            if (PL.host) { PL.host.follow(PL.i); } // the queue is its channel list
            if (PL.host && PL.streaming) {
                // Back to the list: the stream goes on in the preview window
                PL.host.give(plItem().id, PL.ready);
            } else {
                Player.stop();
                document.documentElement.classList.remove('playing');
            }
        },
        // The TV sends the application to the background (Home key, another source) and back
        onHide: function () {
            plSave();
            Player.suspend();
        },
        onShow: function () { Player.restore(); },
        onKey: function (k) {
            var act;
            if (PL.menu) {
                plMenuKey(k);
                return true;
            }
            if (PL.live && PL.num.key(k)) { return true; }
            act = KEYS_ALL[k] || (PL.live ? KEYS_LIVE : KEYS_VOD)[k];
            if (act) { act(); }
            return true;
        }
    };
})();
