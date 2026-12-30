// Screen: add a playlist (Xtream Codes account, M3U link, or a ready-made one), or edit one that is kept.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Api = QP.api, T = QP.t, K = QP.KEY, UI = QP.ui, Session = QP.session;
    var $ = U.byId;
    var screens = UI.screens, back = UI.back, Bar = UI.Bar, Field = UI.Field, Playlists = QP.playlists;

    // edit: the playlist being edited, null when one is added
    var LG = { idx: 0, busy: false, type: 'xtream', rows: [], go: null, free: null, f: null, edit: null };
    // Editing: the type stays what it is, and no ready-made playlist is offered
    var LG_EDIT_ROWS = { xtream: ['name', 'server', 'user', 'pass', 'go'], m3u: ['name', 'url', 'go'] };
    var LG_ROWS = { xtream: ['type', 'name', 'server', 'user', 'pass', 'go', 'free'], m3u: ['type', 'name', 'url', 'go', 'free'] };
    var LG_TYPES = ['xtream', 'm3u'];
    // The "server" row holds three fields side by side; LEFT and RIGHT go from one to the next
    var LG_SERVER = ['proto', 'host', 'port'];
    var LG_FIELDS = ['type', 'name', 'proto', 'host', 'port', 'url', 'user', 'pass'];
    var LG_CHOICES = { type: true, proto: true }; // OK changes them, nothing to type
    var LG_LABELS = { type: 'add.type', name: 'add.name', proto: 'add.proto', host: 'add.server', port: 'add.port', url: 'add.m3u', user: 'add.user', pass: 'add.pass' };

    // A pointer clicked a row (sub: which field of the server row): the cursor goes there, then OK
    function loginPick(row, sub) {
        var active = document.activeElement, i = LG.rows.indexOf(row);
        if (i < 0) { return; }
        LG.idx = i;
        if (sub >= 0) { LG.sub = sub; }
        // a text being typed in another field is done
        if (active && active.tagName === 'INPUT' && (!LG.f[loginField()] || LG.f[loginField()].box !== active)) { active.blur(); }
        loginOk();
        loginDraw();
    }

    function picks(row, sub) { return function () { loginPick(row, sub); }; }

    function loginBuild() {
        var i, id, sub;
        if (LG.f) { return; }
        LG.f = {};
        for (i = 0; i < LG_FIELDS.length; i++) {
            id = LG_FIELDS[i];
            sub = LG_SERVER.indexOf(id);
            LG.f[id] = new Field($('fw-' + id), { id: 'f-' + id, choice: LG_CHOICES[id], onPick: picks(sub < 0 ? id : 'server', sub) });
        }
        LG.go = new Bar($('f-go'), { onPick: picks('go') });
        LG.free = new Bar($('f-free'), { onPick: picks('free') });
    }

    // OK on the row under the cursor: a choice changes, a text field opens, a button runs
    function loginOk() {
        var row = LG.rows[LG.idx];
        if (row === 'type') {
            if (!LG.busy) { LG.type = LG.type === 'xtream' ? 'm3u' : 'xtream'; }
            loginTexts();
        } else if (row === 'server' && LG.sub === 0) {
            LG.proto = LG.proto === 'http' ? 'https' : 'http';
            loginTexts();
        } else if (row === 'go') {
            loginSubmit(null);
        } else if (row === 'free') {
            loginSubmit(LG.free.current().id);
        } else {
            LG.f[loginField()].edit();
        }
    }

    // Field under the cursor: the row, or the part of the server row
    function loginField() {
        var row = LG.rows[LG.idx];
        return row === 'server' ? LG_SERVER[LG.sub] : row;
    }

    function loginTexts() {
        var i;
        $('login-sub').innerHTML = U.esc(T(LG.edit ? 'edit.title' : 'add.title'));
        for (i = 0; i < LG_FIELDS.length; i++) { LG.f[LG_FIELDS[i]].setLabel(T(LG_LABELS[LG_FIELDS[i]])); }
        LG.f.type.set(T('pl.' + LG.type));
        LG.f.proto.set(LG.proto + '://');
        LG.f.host.setHint('192.168.1.10');
        LG.f.port.setHint(LG.proto === 'https' ? '443' : '80');
        LG.f.url.setHint('http://192.168.1.10/playlist.m3u');
        LG.go.set([LG.edit ? { icon: 'check', label: T('edit.go') } : { icon: 'add', label: T('add.go') }]);
        $('fl-free').innerHTML = U.esc(T('add.free'));
        LG.free.set([{ id: 'demo', icon: 'vod', label: T('add.demo') }, { id: 'freetv', icon: 'live', label: T('pl.freetv') }]);
    }

    function loginDraw() {
        var i, row, cur;
        LG.rows = (LG.edit ? LG_EDIT_ROWS : LG_ROWS)[LG.type];
        LG.idx = Math.min(LG.idx, LG.rows.length - 1);
        for (i = 0; i < LG_TYPES.length; i++) { screens.login.el.classList.remove(LG_TYPES[i]); }
        screens.login.el.classList.add(LG.type);
        if (LG.edit) { screens.login.el.classList.add('edit'); } else { screens.login.el.classList.remove('edit'); }
        cur = loginField();
        for (i = 0; i < LG_FIELDS.length; i++) { LG.f[LG_FIELDS[i]].setFocused(cur === LG_FIELDS[i]); }
        LG.go.setFocused(LG.rows[LG.idx] === 'go');
        LG.free.setFocused(LG.rows[LG.idx] === 'free');
        row = LG.rows[LG.idx] === 'free' ? LG.free.current().id : '';
        $('login-note').innerHTML = QP.presets[row] ? U.esc(T('add.' + row + '.note')) : '';
    }

    function loginMsg(text) { $('login-msg').innerHTML = U.esc(text || ''); }

    function loginSubmit(preset) {
        var p = { type: LG.type, name: LG.f.name.get(), url: LG.f.url.get() };
        if (LG.busy) { return; }
        if (preset) { // a ready-made playlist: nothing to type
            p = { type: 'm3u', name: T(QP.presets[preset].name), url: QP.presets[preset].url };
        } else if (p.type === 'm3u') {
            if (!p.url) { return loginMsg(T('add.missing.m3u')); }
            if (!/^https?:\/\//i.test(p.url)) { p.url = 'http://' + p.url; }
        } else {
            p.url = Api.buildUrl(LG.proto, LG.f.host.get(), LG.f.port.get());
            p.user = LG.f.user.get();
            p.pass = LG.f.pass.get();
            if (!p.url || !p.user || !p.pass) { return loginMsg(T('add.missing.xtream')); }
        }
        LG.busy = true;
        loginMsg(T(p.type === 'm3u' ? 'add.loading.m3u' : 'connecting'));
        if (LG.edit) { p.id = LG.edit.id; } // same playlist: what the profiles kept for it stays
        // An edited playlist is kept only once it answers: a wrong address never replaces a good one
        Session.open(p, !LG.edit, function (message) {
            LG.busy = false;
            loginMsg(message);
        }, LG.edit ? function () {
            Playlists.update(p.id, { name: p.name, url: p.url, user: p.user, pass: p.pass });
        } : null, loginMsg);
    }

    screens.login = {
        el: $('s-login'),
        enter: function (arg) {
            var i, p, m;
            loginBuild();
            LG.type = 'xtream';
            LG.idx = 0;
            LG.free.index = 0;
            LG.sub = 1; // the address: the protocol is right most of the time
            LG.proto = 'http';
            LG.busy = false;
            for (i = 0; i < LG_FIELDS.length; i++) { LG.f[LG_FIELDS[i]].set(''); }
            LG.edit = (arg && arg.edit) || null;
            if (LG.edit) { // the fields start with what is kept
                p = LG.edit;
                LG.type = p.type;
                LG.f.name.set(p.name || '');
                LG.f.url.set(p.url);
                m = /^(https?):\/\/([^\/:]+)(?::(\d+))?/i.exec(p.url);
                if (m) {
                    LG.proto = m[1].toLowerCase();
                    LG.f.host.set(m[2]);
                    LG.f.port.set(m[3] || '');
                }
                LG.f.user.set(p.user || '');
                LG.f.pass.set(p.pass || '');
            }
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
            } else if (row === 'type' && (k === K.LEFT || k === K.RIGHT)) {
                loginOk();
            } else if (row === 'server' && (k === K.LEFT || k === K.RIGHT)) {
                LG.sub = Math.max(0, Math.min(LG_SERVER.length - 1, LG.sub + (k === K.LEFT ? -1 : 1)));
            } else if (row === 'free' && (k === K.LEFT || k === K.RIGHT)) {
                LG.free.key(k);
            } else if (k === K.ENTER) {
                loginOk();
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
