// Screen: home. The four tiles, the playlist in use, the refresh button.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Api = QP.api, Playlists = QP.playlists, T = QP.t, Icon = QP.icon, K = QP.KEY, UI = QP.ui, Session = QP.session;
    var $ = U.byId;
    var screens = UI.screens, go = UI.go, toast = UI.toast, expiry = UI.expiry, VERSION = UI.VERSION;

    // Row 0: the four sections. Row 1: the small "refresh the catalogue" button next to the clock.
    var H = { idx: 0, row: 0, busy: false };
    var TILES = ['live', 'vod', 'series', 'settings'];

    function homeDraw() {
        var html = '', i, a = Api.account, info = Api.info, e = expiry(info ? info.exp : undefined);
        for (i = 0; i < TILES.length; i++) {
            html += '<div class="tile t-' + TILES[i] + (H.row === 0 && i === H.idx ? ' focus' : '') + ' n' + i + '">' + Icon(TILES[i], 130) +
                '<div class="tile-l">' + U.esc(T('tab.' + TILES[i])) + '</div></div>';
        }
        $('h-tiles').innerHTML = html;
        $('h-info').innerHTML = Icon('playlists', 30) + U.esc(Playlists.label(a)) + '<span class="sep"></span>' +
            Icon('exp', 28) + '<span class="' + e.cls + '">' + U.esc(H.busy ? T('loading') : e.text) + '</span>';
        $('h-refresh').innerHTML = Icon('refresh', 36);
        $('h-refresh').className = H.row === 1 ? 'focus' : '';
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
            H.idx = 0;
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
            } else if (k === K.LEFT && H.row === 0) {
                H.idx = Math.max(0, H.idx - 1);
            } else if (k === K.RIGHT && H.row === 0) {
                H.idx = Math.min(TILES.length - 1, H.idx + 1);
            } else if (k === K.ENTER) {
                if (H.row === 1) { return homeRefresh(), true; }
                return (TILES[H.idx] === 'settings' ? go('settings') : go('browse', { tab: TILES[H.idx] })), true;
            } else if (k === K.BACK) {
                return UI.askExit(), true;
            }
            homeDraw();
            return true;
        }
    };
})();
