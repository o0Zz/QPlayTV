// Screen: add a playlist (Xtream Codes account, M3U link, or a ready-made one).
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Api = QP.api, T = QP.t, K = QP.KEY, UI = QP.ui, Session = QP.session;
    var $ = U.byId;
    var screens = UI.screens, back = UI.back, Bar = UI.Bar;

    var LG = { idx: 0, busy: false, type: 'xtream', rows: [], go: null, free: null };
    var LG_ROWS = { xtream: ['type', 'name', 'server', 'user', 'pass', 'go', 'free'], m3u: ['type', 'name', 'url', 'go', 'free'] };
    var LG_TYPES = ['xtream', 'm3u'];
    // The "server" row holds three fields side by side; LEFT and RIGHT go from one to the next
    var LG_SERVER = ['proto', 'host', 'port'];
    var LG_FIELDS = ['type', 'name', 'proto', 'host', 'port', 'url', 'user', 'pass'];

    // Field under the cursor: the row, or the part of the server row
    function loginField() {
        var row = LG.rows[LG.idx];
        return row === 'server' ? LG_SERVER[LG.sub] : row;
    }

    function loginTexts() {
        $('login-sub').innerHTML = U.esc(T('add.title'));
        $('fl-type').innerHTML = U.esc(T('add.type'));
        $('fl-name').innerHTML = U.esc(T('add.name'));
        $('fl-url').innerHTML = U.esc(T('add.m3u'));
        $('fl-proto').innerHTML = U.esc(T('add.proto'));
        $('fl-host').innerHTML = U.esc(T('add.server'));
        $('fl-port').innerHTML = U.esc(T('add.port'));
        $('f-proto').innerHTML = LG.proto + '://';
        $('f-host').placeholder = '192.168.1.10';
        $('f-port').placeholder = LG.proto === 'https' ? '443' : '80';
        $('fl-user').innerHTML = U.esc(T('add.user'));
        $('fl-pass').innerHTML = U.esc(T('add.pass'));
        LG.go.set([{ icon: 'add', label: T('add.go') }]);
        $('fl-free').innerHTML = U.esc(T('add.free'));
        LG.free.set([{ id: 'demo', icon: 'vod', label: T('add.demo') }, { id: 'freetv', icon: 'live', label: T('pl.freetv') }]);
        $('f-type').innerHTML = U.esc(T('pl.' + LG.type));
        $('f-url').placeholder = 'http://192.168.1.10/playlist.m3u';
    }

    function loginDraw() {
        var all = LG_FIELDS, i, row, active = document.activeElement, cur;
        LG.rows = LG_ROWS[LG.type];
        LG.idx = Math.min(LG.idx, LG.rows.length - 1);
        for (i = 0; i < LG_TYPES.length; i++) { screens.login.el.classList.remove(LG_TYPES[i]); }
        screens.login.el.classList.add(LG.type);
        cur = loginField();
        for (i = 0; i < all.length; i++) {
            row = all[i];
            $('fw-' + row).className = 'field' + (cur === row ? ' focus' : '') + (active === $('f-' + row) ? ' edit' : '');
        }
        LG.go.setFocused(LG.rows[LG.idx] === 'go');
        LG.free.setFocused(LG.rows[LG.idx] === 'free');
        row = LG.rows[LG.idx] === 'free' ? LG.free.current().id : '';
        $('login-note').innerHTML = QP.presets[row] ? U.esc(T('add.' + row + '.note')) : '';
    }

    function loginMsg(text) { $('login-msg').innerHTML = U.esc(text || ''); }

    function loginSubmit(preset) {
        var p = { type: LG.type, name: U.trim($('f-name').value), url: U.trim($('f-url').value) };
        if (LG.busy) { return; }
        if (preset) { // a ready-made playlist: nothing to type
            p = { type: 'm3u', name: T(QP.presets[preset].name), url: QP.presets[preset].url };
        } else if (p.type === 'm3u') {
            if (!p.url) { return loginMsg(T('add.missing.m3u')); }
            if (!/^https?:\/\//i.test(p.url)) { p.url = 'http://' + p.url; }
        } else {
            p.url = Api.buildUrl(LG.proto, $('f-host').value, $('f-port').value);
            p.user = U.trim($('f-user').value);
            p.pass = U.trim($('f-pass').value);
            if (!p.url || !p.user || !p.pass) { return loginMsg(T('add.missing.xtream')); }
        }
        LG.busy = true;
        loginMsg(T(p.type === 'm3u' ? 'add.loading.m3u' : 'connecting'));
        Session.open(p, true, function (message) {
            LG.busy = false;
            loginMsg(message);
        }, null, loginMsg);
    }

    screens.login = {
        el: $('s-login'),
        enter: function (arg) {
            if (!LG.go) {
                LG.go = new Bar($('f-go'));
                LG.free = new Bar($('f-free'));
            }
            LG.type = 'xtream';
            LG.idx = 0;
            LG.free.index = 0;
            LG.sub = 1; // the address: the protocol is right most of the time
            LG.proto = 'http';
            $('f-host').value = '';
            $('f-port').value = '';
            LG.busy = false;
            $('f-name').value = '';
            $('f-url').value = '';
            $('f-user').value = '';
            $('f-pass').value = '';
            loginTexts();
            loginMsg(arg && arg.message);
            loginDraw();
        },
        leave: function () {
            var active = document.activeElement;
            if (active && active.tagName === 'INPUT') { active.blur(); }
            if (LG.busy) { Session.cancel(); }
        },
        onKey: function (k) {
            var active = document.activeElement, editing = active && active.tagName === 'INPUT', row = LG.rows[LG.idx], last = LG.rows.length - 1;
            if (editing) {
                if (k === K.ENTER || k === K.IME_DONE || k === K.DOWN) {
                    active.blur();
                    LG.idx = Math.min(last, LG.idx + 1);
                } else if (k === K.UP) {
                    active.blur();
                    LG.idx = Math.max(0, LG.idx - 1);
                } else if (k === K.BACK || k === K.IME_CANCEL) {
                    active.blur();
                } else {
                    return false; // typing
                }
                loginDraw();
                return true;
            }
            if (k === K.UP) {
                LG.idx = Math.max(0, LG.idx - 1);
            } else if (k === K.DOWN) {
                LG.idx = Math.min(last, LG.idx + 1);
            } else if (row === 'type' && (k === K.ENTER || k === K.LEFT || k === K.RIGHT)) {
                if (!LG.busy) { LG.type = LG.type === 'xtream' ? 'm3u' : 'xtream'; }
                loginTexts();
            } else if (row === 'server' && (k === K.LEFT || k === K.RIGHT)) {
                LG.sub = Math.max(0, Math.min(LG_SERVER.length - 1, LG.sub + (k === K.LEFT ? -1 : 1)));
            } else if (row === 'server' && LG.sub === 0 && k === K.ENTER) {
                LG.proto = LG.proto === 'http' ? 'https' : 'http';
                loginTexts();
            } else if (row === 'free' && (k === K.LEFT || k === K.RIGHT)) {
                LG.free.key(k);
            } else if (k === K.ENTER) {
                if (row === 'go') { loginSubmit(null); } else if (row === 'free') { loginSubmit(LG.free.current().id); } else { $('f-' + loginField()).focus(); }
            } else if (k === K.BACK) {
                if (UI.depth() > 1) {
                    back();
                    return true;
                }
                UI.askExit();
            }
            loginDraw();
            return true;
        }
    };
})();
