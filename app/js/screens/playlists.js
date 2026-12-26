// Screen: the playlists kept on the device. Open one, add one, edit one, delete one.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Api = QP.api, Store = QP.store, Playlists = QP.playlists, T = QP.t, K = QP.KEY, UI = QP.ui, Session = QP.session;
    var $ = U.byId;
    var screens = UI.screens, go = UI.go, back = UI.back, resetTo = UI.resetTo, VGrid = UI.VGrid, Legend = UI.Legend, confirmBox = UI.confirmBox, expiry = UI.expiry, Row = UI.Row, Button = UI.Button, Header = UI.Header;

    // One row per playlist, with three targets: the row opens it, then "edit", then the bin.
    var PLS = { grid: null, busy: false, col: 0 };

    function renderPlaylist(p) {
        var e;
        if (p.add) { return Row({ icon: 'add', label: T('pl.add') }); }
        e = p.type === 'xtream' && p.exp !== undefined ? expiry(p.exp) : null;
        return Row({
            icon: p.type === 'm3u' ? 'link' : 'playlists',
            label: Playlists.label(p),
            sub: U.esc(T('pl.' + p.type)) + (e ? ' · <span class="' + e.cls + '">' + U.esc(e.text) + '</span>' : ''),
            after: Button({ label: T('k.edit'), cls: 'row-b' }) + Button({ icon: 'delete', cls: 'round pl-del' })
        });
    }

    function plsMsg(text) { $('pl-msg').innerHTML = U.esc(text || ''); }

    function plsCol(col) {
        var list = $('pl-list').classList;
        PLS.col = col;
        if (col === 1) { list.add('edit'); } else { list.remove('edit'); }
        if (col === 2) { list.add('del'); } else { list.remove('del'); }
    }

    function plsFill() {
        var list = Playlists.all(), current = Store.get('playlist', null), idx = 0, i;
        for (i = 0; i < list.length; i++) { if (list[i].id === current) { idx = i; } }
        PLS.busy = false;
        plsCol(0);
        PLS.grid.setItems(list.concat([{ add: true }]), idx);
        PLS.grid.setFocused(true);
        Header($('pl-head'), { icon: 'playlists', title: T('pl.choose') });
        $('pl-hint').innerHTML = Legend([['ok', 'k.open'], ['right', 'k.edit'], ['back', 'k.back']]);
    }

    function plsDelete(p) {
        confirmBox(T('set.delete.confirm', Playlists.label(p)), function () {
            var wasActive = Api.account && Api.account.id === p.id;
            Playlists.remove(p.id);
            if (Store.get('playlist', null) === p.id) { Store.del('playlist'); }
            if (!Playlists.all().length) { return resetTo('login', {}); }
            if (wasActive) { // nothing behind this screen may still use it
                Api.setAccount(null);
                return resetTo('playlists', {});
            }
            plsFill();
        });
    }

    screens.playlists = {
        el: $('s-playlists'),
        enter: function (arg) {
            if (!PLS.grid) { PLS.grid = new VGrid($('pl-list'), { cols: 1, cw: 900, ch: 114, h: 684, render: renderPlaylist }); }
            plsFill();
            plsMsg(arg && arg.message);
        },
        resume: function () {
            plsFill();
            plsMsg('');
        },
        leave: function () { if (PLS.busy) { Session.cancel(); } },
        onKey: function (k) {
            var p = PLS.grid.current();
            if (PLS.busy) {
                if (k === K.BACK) { // gives up the connection in progress
                    Session.cancel();
                    PLS.busy = false;
                    plsMsg('');
                }
                return true;
            }
            if (k === K.UP || k === K.DOWN) {
                plsCol(0);
                PLS.grid.move(0, k === K.UP ? -1 : 1);
            } else if (k === K.RIGHT && p && !p.add) {
                plsCol(Math.min(PLS.col + 1, 2));
            } else if (k === K.LEFT) {
                plsCol(Math.max(PLS.col - 1, 0));
            } else if (k === K.ENTER && p) {
                if (p.add) {
                    go('login', {});
                } else if (PLS.col === 1) {
                    go('login', { edit: p });
                } else if (PLS.col) {
                    plsDelete(p);
                } else {
                    PLS.busy = true;
                    plsMsg(T(p.type === 'm3u' ? 'add.loading.m3u' : 'connecting'));
                    // Chosen at the start of the application: the last channel opens, if the user asked for it
                    Session.open(p, false, function (message) {
                        PLS.busy = false;
                        plsMsg(message);
                    }, UI.depth() === 1 ? screens.browse.startLast : null);
                }
            } else if (k === K.BACK) {
                if (UI.depth() > 1) { back(); } else { UI.askExit(); }
            }
            return true;
        }
    };
})();
