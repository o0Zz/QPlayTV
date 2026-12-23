// Screen: full-screen playback, for a channel, a movie or an episode. The bar, the options panel, zapping.
// Playback itself is in ../player.js; a channel coming from the preview window keeps its stream.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Api = QP.api, Store = QP.store, Resume = QP.resume, Player = QP.player, T = QP.t, Icon = QP.icon, K = QP.KEY, UI = QP.ui;
    var $ = U.byId;
    var Platform = QP.platforms.current();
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
        $('p-cur').innerHTML = U.fmtTime(shown / 1000);
        $('p-dur').innerHTML = PL.dur ? U.fmtTime(PL.dur / 1000) : '';
        $('p-fill').style.width = (PL.dur ? Math.min(100, shown * 100 / PL.dur) : 0) + '%';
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
        if (PL.live) {
            screens.browse.epgGet({ id: it.id }, function (list) {
                var now = new Date().getTime() / 1000, i;
                if (plItem() !== it) { return; }
                for (i = 0; i < list.length; i++) {
                    if (list[i].start <= now && list[i].stop > now) {
                        $('p-sub').innerHTML = U.esc(U.fmtClock(new Date(list[i].start * 1000)) + ' – ' + U.fmtClock(new Date(list[i].stop * 1000)) + '  ' + list[i].title);
                        return;
                    }
                }
            });
        }
    }

    function plSubtitle(text, durationMs) {
        var el = $('p-subs');
        clearTimeout(PL.subTimer);
        text = String(text || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '');
        el.innerHTML = U.esc(text).replace(/\n/g, '<br>');
        if (text) { PL.subTimer = setTimeout(function () { el.innerHTML = ''; }, durationMs || 3000); }
    }

    function plSave() {
        var it = plItem();
        if (!it || PL.live || !PL.ready) { return; }
        PL.lastSave = PL.pos;
        if (PL.pos < 30000) { return; }
        if (PL.dur && PL.pos > PL.dur * 0.95) { return Resume.remove(it.kind, it.id); }
        Resume.set({ kind: it.kind, id: it.id, ext: it.ext, name: it.sub ? it.name + ' — ' + it.sub : it.name, icon: it.icon || '', t: Math.floor(PL.pos / 1000), d: Math.floor(PL.dur / 1000) });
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
        Player.open(Api.streamUrl(it.kind, it.id, PL.live ? Store.get('liveFmt', Platform.liveFormat) : it.ext), plCallbacks(startMs), Store.get(PL.live ? 'engLive' : 'engVod', ''));
    }

    // The channel already plays in the preview window: same stream, full screen, nothing reopened
    function plAdopt(ready) {
        plReset(0, ready);
        Player.setCallbacks(plCallbacks(0));
        Player.setRect(null);
        plApplyAspect();
    }

    function plCallbacks(startMs) {
        return {
            startMs: startMs || 0,
            onReady: function () {
                PL.ready = true;
                PL.retries = 0;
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
        if (it.kind === 'series' && PL.i < PL.q.length - 1 && Store.get('autoNext', true)) {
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

    function plZap(d) {
        var n = PL.q.length;
        if (n < 2) { return; }
        PL.i = (PL.i + d + n) % n;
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
    var SUB_SIZES = ['s', 'm', 'l', 'xl'];
    var MENU_ICONS = { audio: 'audio', text: 'subs', aspect: 'aspect', subsize: 'subsize' };

    function plAspect() {
        var list = Player.getAspects(), mode = Store.get('aspect', 'fit');
        return list.indexOf(mode) < 0 ? 'fit' : mode;
    }

    // The preview window always shows the whole picture: the chosen shape is for the full screen
    function plApplyAspect() { if (PL.ready) { Player.setAspect(plAspect()); } }

    function plApplySubSize() { $('p-subs').className = 'sub-' + Store.get('subSize', 'm'); }

    function plMenuOpen() {
        var tracks = Player.getTracks(), entries = [], i, aspects = Player.getAspects();
        for (i = 0; i < tracks.audio.length; i++) {
            entries.push({ head: i === 0 ? T('p.audio') : '', label: tracks.audio[i].label, on: tracks.audio[i].current, type: 'audio', index: tracks.audio[i].index });
        }
        if (tracks.text.length) {
            entries.push({ head: T('p.subs'), label: T('p.subs.off'), on: PL.subIndex < 0, type: 'text', index: -1 });
            for (i = 0; i < tracks.text.length; i++) {
                entries.push({ head: '', label: tracks.text[i].label, on: PL.subIndex === tracks.text[i].index, type: 'text', index: tracks.text[i].index });
            }
        }
        for (i = 0; aspects.length > 1 && i < aspects.length; i++) {
            entries.push({ head: i === 0 ? T('p.aspect') : '', label: T('p.aspect.' + aspects[i]), on: plAspect() === aspects[i], type: 'aspect', index: aspects[i] });
        }
        for (i = 0; i < SUB_SIZES.length; i++) {
            entries.push({ head: i === 0 ? T('p.subsize') : '', label: T('p.subsize.' + SUB_SIZES[i]), on: Store.get('subSize', 'm') === SUB_SIZES[i], type: 'subsize', index: SUB_SIZES[i] });
        }
        PL.menu = entries;
        PL.menuIdx = 0;
        plMenuDraw();
        $('p-menu').classList.add('on');
    }

    function plMenuDraw() {
        var html = '<div class="pm-t">' + U.esc(T('p.options')) + '</div>', i, e;
        for (i = 0; i < PL.menu.length; i++) {
            e = PL.menu[i];
            if (e.head) { html += '<div class="pm-h">' + Icon(MENU_ICONS[e.type], 30) + U.esc(e.head) + '</div>'; }
            html += '<div class="pm-i' + (e.on ? ' on' : '') + (i === PL.menuIdx ? ' focus' : '') + '">' + U.esc(e.label) + Icon('check', 30) + '</div>';
        }
        $('p-menu').innerHTML = html;
        // A long menu follows the cursor
        e = $('p-menu').querySelector('.focus');
        $('p-menu').scrollTop = e ? Math.max(0, e.offsetTop - 480) : 0;
    }

    function plMenuClose() {
        PL.menu = null;
        $('p-menu').classList.remove('on');
    }

    function plMenuKey(k) {
        var e, i, ok;
        if (k === K.UP) {
            PL.menuIdx = Math.max(0, PL.menuIdx - 1);
            plMenuDraw();
        } else if (k === K.DOWN) {
            PL.menuIdx = Math.min(PL.menu.length - 1, PL.menuIdx + 1);
            plMenuDraw();
        } else if (k === K.ENTER) {
            e = PL.menu[PL.menuIdx];
            if (e.type === 'aspect') {
                Store.set('aspect', e.index);
                ok = Player.setAspect(e.index);
            } else if (e.type === 'subsize') {
                Store.set('subSize', e.index);
                plApplySubSize();
                ok = true;
            } else {
                ok = e.type === 'audio' ? Player.setAudio(e.index) : Player.setSubtitle(e.index);
            }
            if (!ok) { return toast(T('p.track.refused')); }
            if (e.type === 'text') {
                PL.subIndex = e.index;
                if (e.index < 0) { plSubtitle(''); }
            }
            for (i = 0; i < PL.menu.length; i++) {
                if (PL.menu[i].type === e.type) { PL.menu[i].on = PL.menu[i] === e; }
            }
            plMenuDraw();
        } else if (k === K.BACK || k === K.LEFT) {
            plMenuClose();
        }
    }

    screens.player = {
        el: $('s-player'),
        enter: function (arg) {
            var kept;
            PL.q = arg.queue;
            PL.i = arg.index || 0;
            PL.live = plItem().kind === 'live';
            PL.retries = 0;
            PL.seekCount = 0;
            document.documentElement.classList.add('playing');
            plApplySubSize();
            screens.player.el.className = 'screen active' + (PL.live ? ' live' : '');
            kept = screens.browse.preview.take(PL.live ? plItem().id : null);
            if (kept) { plAdopt(kept.ready); } else { plStart(arg.startMs || 0); }
        },
        leave: function () {
            clearTimeout(PL.osdTimer);
            clearTimeout(PL.seekTimer);
            clearTimeout(PL.retryTimer);
            clearTimeout(PL.zapTimer);
            clearTimeout(PL.subTimer);
            plMenuClose();
            plMsg('');
            $('p-subs').innerHTML = '';
            $('p-osd').classList.remove('on');
            if (PL.live) { screens.browse.follow(PL.i); } // the queue is the channel list
            if (PL.live && PL.streaming) {
                // Back to the list: the stream goes on in the preview window
                screens.browse.preview.give(plItem().id, PL.ready);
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
            if (PL.menu) {
                plMenuKey(k);
                return true;
            }
            if (k === K.BACK || k === K.STOP) {
                plExit();
                return true;
            }
            if (k === K.INFO || k === K.TOOLS || k === K.YELLOW) {
                plMenuOpen();
                return true;
            }

            if (PL.live) {
                if (k === K.UP || k === K.CHDOWN) { plZap(-1); } else if (k === K.DOWN || k === K.CHUP) { plZap(1); } else if (k === K.ENTER) {
                    if (PL.failed) {
                        PL.retries = 0;
                        plStart(0);
                    } else if (plOsdVisible() && PL.ready) {
                        plMenuOpen();
                    } else {
                        plShowOsd();
                    }
                }
                return true;
            }

            if (k === K.ENTER || k === K.PLAYPAUSE) {
                if (PL.failed) {
                    plStart(PL.pos);
                } else if (PL.ready) {
                    Player.toggle();
                    plShowOsd();
                }
            } else if (k === K.PLAY) {
                Player.play();
                plShowOsd();
            } else if (k === K.PAUSE) {
                Player.pause();
                plShowOsd();
            } else if (k === K.LEFT) {
                plSeek(-10000);
            } else if (k === K.RIGHT) {
                plSeek(10000);
            } else if (k === K.RW) {
                plSeek(-60000);
            } else if (k === K.FF) {
                plSeek(60000);
            } else if (k === K.UP) {
                plMenuOpen();
            } else if (k === K.DOWN) {
                plShowOsd();
            } else if (k === K.NEXT) {
                plQueueMove(1);
            } else if (k === K.PREV) {
                plQueueMove(-1);
            }
            return true;
        }
    };
})();
