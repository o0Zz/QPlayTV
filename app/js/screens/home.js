// Screen: home. The four tiles, the playlist in use, the refresh button, and what is left to watch.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Api = QP.api, Playlists = QP.playlists, T = QP.t, Icon = QP.icon, K = QP.KEY, UI = QP.ui, Session = QP.session;
    var $ = U.byId;
    var screens = UI.screens, go = UI.go, toast = UI.toast, expiry = UI.expiry, VERSION = UI.VERSION, Bar = UI.Bar, Button = UI.Button, imgTag = UI.imgTag;

    // Row 0: the four sections. Row 1: the small "refresh the catalogue" button next to the clock.
    // Row 2: the films and episodes left in progress, when there are some.
    // top: on row 1, 1 = refresh, 0 = the profile in use, right of it (shown when there are several)
    var H = { bar: null, cont: null, row: 0, top: 1, busy: false };
    var CONT_MAX = 5;
    var TILES = ['live', 'vod', 'series', 'settings'];

    function renderTile(id, i, focused) {
        return '<div class="tile t-' + id + (focused ? ' focus' : '') + ' n' + i + '">' + Icon(id, 130) +
            '<div class="tile-l">' + U.esc(T('tab.' + id)) + '</div></div>';
    }

    // The last films and episodes left in progress, newest first. Read from what the device holds: no request.
    function contItems() {
        var list = QP.resume.list('vod').concat(QP.resume.list('series')), out = [], i;
        list.sort(function (a, b) { return b.ts - a.ts; });
        for (i = 0; i < list.length && out.length < CONT_MAX; i++) { if (list[i].t > 30) { out.push(list[i]); } }
        return out;
    }

    function renderCont(r, i, focused) {
        return '<div class="cw n' + i + (focused ? ' focus' : '') + '"><div class="cw-img">' + imgTag(r.icon) + '</div>' +
            '<div class="cw-t">' + U.esc(r.name) + '</div>' +
            '<div class="cw-s">' + U.fmtTime(r.t) + (r.d ? ' / ' + U.fmtTime(r.d) : '') + '</div>' +
            '<div class="cw-bar"><div class="cw-fill w' + (r.d ? Math.max(0, Math.min(100, Math.round(r.t * 100 / r.d))) : 0) + '"></div></div></div>';
    }

    function homeDraw() {
        var a = Api.account, info = Api.info, e = expiry(info ? info.exp : undefined), cont = contItems();
        var profiles = QP.profiles.all(), many = profiles.length > 1, me = QP.profiles.current(), name = QP.profiles.label(me), n = 0, i;
        for (i = 0; i < profiles.length; i++) { if (profiles[i].id === me.id) { n = i; } }
        if (!many) { H.top = 1; }
        if (many) { $('s-home').classList.add('many'); } else { $('s-home').classList.remove('many'); }
        if (H.row === 2 && !cont.length) { H.row = 0; } // the last one was watched to its end
        H.cont.focused = H.row === 2;
        H.cont.set(cont);
        $('h-cont-t').innerHTML = cont.length ? Icon('resume', 30) + U.esc(T('cat.resume')) : '';
        H.bar.focused = H.row === 0;
        H.bar.set(TILES);
        $('h-info').innerHTML = Icon('playlists', 30) + U.esc(Playlists.label(a)) + '<span class="sep"></span>' +
            Icon('exp', 28) + '<span class="' + e.cls + '">' + U.esc(H.busy ? T('loading') : e.text) + '</span>';
        $('h-refresh').innerHTML = Button({ icon: 'refresh', cls: 'round' }, H.row === 1 && H.top === 1);
        // a round badge with the initial, one colour per profile
        $('h-profile').innerHTML = many ? Button({ label: name.charAt(0).toUpperCase(), cls: 'round av av' + n }, H.row === 1 && H.top === 0) +
            '<div class="h-pn ell">' + U.esc(name) + '</div>' : '';
        $('h-foot').innerHTML = U.esc(T('home.foot', VERSION, new Date().getFullYear()));
    }

    // Loads the playlist again: new channels and films, new end of subscription
    function homeRefresh() {
        if (H.busy) { return; }
        H.busy = true;
        homeDraw();
        Session.open(Api.account, false, function (message) {
            H.busy = false;
            homeDraw();
            toast(message);
        }, function () {
            H.row = 1;
            H.top = 1;
            homeDraw();
            toast(T('set.refreshed'));
        });
    }

    // A pointer clicked something of a row (top: which of the two round buttons): the cursor goes there, then OK
    function homePick(row, top) {
        if (H.busy) { return true; }
        H.row = row;
        if (top !== undefined) { H.top = top; }
        screens.home.onKey(K.ENTER);
        return true;
    }

    screens.home = {
        el: $('s-home'),
        enter: function () {
            if (!H.bar) {
                H.bar = new Bar($('h-tiles'), { render: renderTile, onPick: function () { homePick(0); } });
                H.cont = new Bar($('h-cont'), { render: renderCont, onPick: function () { homePick(2); } });
                UI.onClick($('h-refresh'), function () { return homePick(1, 1); });
                UI.onClick($('h-profile'), function () { return homePick(1, 0); });
            }
            H.bar.index = 0;
            H.cont.index = 0;
            H.row = 0;
            H.top = 1;
            H.busy = false;
            homeDraw();
        },
        resume: function () { // the tile or the title that was opened keeps the cursor
            if (H.row !== 2) { H.row = 0; }
            homeDraw();
        },
        leave: function () { if (H.busy) { Session.cancel(); } },
        onKey: function (k) {
            if (H.busy) {
                if (k === K.BACK) { // gives up the refresh, the catalogue already loaded stays
                    Session.cancel();
                    H.busy = false;
                    homeDraw();
                }
                return true;
            }
            var r;
            if (k === K.UP) {
                H.row = H.row === 2 ? 0 : 1;
            } else if (k === K.DOWN) {
                H.row = H.row === 1 ? 0 : (H.cont.items.length ? 2 : 0);
            } else if ((H.row === 0 && H.bar.key(k)) || (H.row === 2 && H.cont.key(k))) {
                return true;
            } else if (H.row === 1 && (k === K.LEFT || k === K.RIGHT)) {
                H.top = k === K.LEFT ? 1 : 0;
            } else if (k === K.ENTER) {
                if (H.row === 1 && H.top === 0) { return go('profiles'), true; }
                if (H.row === 1) { return homeRefresh(), true; }
                if (H.row === 2) { // straight to the picture, where it stopped
                    r = H.cont.current();
                    return go('player', { queue: [{ kind: r.kind, id: r.id, ext: r.ext, name: r.name, icon: r.icon, cat: r.cat, genre: r.genre }], index: 0, startMs: r.t * 1000 }), true;
                }
                return (H.bar.current() === 'settings' ? go('settings') : go('browse', { tab: H.bar.current() })), true;
            } else if (k === K.BACK) {
                return UI.askExit(), true;
            }
            homeDraw();
            return true;
        }
    };
})();
