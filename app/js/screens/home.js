// Screen: home. The four tiles, the playlist in use, the refresh button.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Api = QP.api, Playlists = QP.playlists, T = QP.t, Icon = QP.icon, K = QP.KEY, UI = QP.ui, Session = QP.session;
    var $ = U.byId;
    var screens = UI.screens, go = UI.go, toast = UI.toast, expiry = UI.expiry, VERSION = UI.VERSION, Bar = UI.Bar, Button = UI.Button;

    // Row 0: the four sections. Row 1: the small "refresh the catalogue" button next to the clock.
    var H = { bar: null, row: 0, busy: false };
    var TILES = ['live', 'vod', 'series', 'settings'];

    function renderTile(id, i, focused) {
        return '<div class="tile t-' + id + (focused ? ' focus' : '') + ' n' + i + '">' + Icon(id, 130) +
            '<div class="tile-l">' + U.esc(T('tab.' + id)) + '</div></div>';
    }

    function homeDraw() {
        var a = Api.account, info = Api.info, e = expiry(info ? info.exp : undefined);
        H.bar.focused = H.row === 0;
        H.bar.set(TILES);
        $('h-info').innerHTML = Icon('playlists', 30) + U.esc(Playlists.label(a)) + '<span class="sep"></span>' +
            Icon('exp', 28) + '<span class="' + e.cls + '">' + U.esc(H.busy ? T('loading') : e.text) + '</span>' +
            (info && info.server ? '<span class="sep"></span>' + Icon('type', 28) + U.esc(T('set.server') + ' ' + info.server) : '');
        $('h-refresh').innerHTML = Button({ icon: 'refresh', cls: 'round' }, H.row === 1);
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
            homeDraw();
            toast(T('set.refreshed'));
        });
    }

    screens.home = {
        el: $('s-home'),
        enter: function () {
            if (!H.bar) { H.bar = new Bar($('h-tiles'), { render: renderTile }); }
            H.bar.index = 0;
            H.row = 0;
            H.busy = false;
            homeDraw();
        },
        resume: function () { // the tile that was opened keeps the cursor
            H.row = 0;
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
            if (k === K.UP) {
                H.row = 1;
            } else if (k === K.DOWN) {
                H.row = 0;
            } else if (H.row === 0 && H.bar.key(k)) {
                return true;
            } else if (k === K.ENTER) {
                if (H.row === 1) { return homeRefresh(), true; }
                return (H.bar.current() === 'settings' ? go('settings') : go('browse', { tab: H.bar.current() })), true;
            } else if (k === K.BACK) {
                return UI.askExit(), true;
            }
            homeDraw();
            return true;
        }
    };
})();
