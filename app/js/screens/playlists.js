// Screen: the playlists kept on the device. Open one, add one, edit one, delete one.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Api = QP.api, Store = QP.store, Playlists = QP.playlists, T = QP.t, K = QP.KEY, UI = QP.ui, Session = QP.session;
    var $ = U.byId;
    var screens = UI.screens, go = UI.go, back = UI.back, resetTo = UI.resetTo, Legend = UI.Legend, confirmBox = UI.confirmBox, expiry = UI.expiry, Header = UI.Header;

    var PLS = { list: null, busy: false };

    function plsRow(p) {
        var e;
        if (p.add) { return { icon: 'add', label: T('pl.add') }; }
        e = p.type === 'xtream' && p.exp !== undefined ? expiry(p.exp) : null;
        return {
            icon: p.type === 'm3u' ? 'link' : 'playlists',
            label: Playlists.label(p),
            sub: U.esc(T('pl.' + p.type)) + (e ? ' · <span class="' + e.cls + '">' + U.esc(e.text) + '</span>' : '')
        };
    }

    function plsMsg(text) { $('pl-msg').innerHTML = U.esc(text || ''); }

    function plsFill() {
        var list = Playlists.all(), current = Store.get('playlist', null), idx = 0, i;
        for (i = 0; i < list.length; i++) { if (list[i].id === current) { idx = i; } }
        PLS.busy = false;
        PLS.list.set(list.concat([{ add: true }]), idx);
        Header($('pl-head'), { icon: 'playlists', title: T('pl.choose') });
        $('pl-hint').innerHTML = Legend([['ok', 'k.open'], ['right', 'k.edit'], ['back', 'k.back']]);
    }

    function plsEdit(p) { go('login', { edit: p }); }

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

    function plsOpen(p) {
        if (p.add) { return go('login', {}); }
        PLS.busy = true;
        plsMsg(T(p.type === 'm3u' ? 'add.loading.m3u' : 'connecting'));
        // Chosen at the start of the application: the last channel opens, if the user asked for it
        Session.open(p, false, function (message) {
            PLS.busy = false;
            plsMsg(message);
        }, UI.depth() === 1 ? screens.browse.startLast : null);
    }

    screens.playlists = {
        el: $('s-playlists'),
        enter: function (arg) {
            if (!PLS.list) {
                PLS.list = new UI.ActionList($('pl-list'), {
                    cw: 900, ch: 114, h: 684, row: plsRow, open: plsOpen, busy: function () { return PLS.busy; },
                    actions: function (p) { return p.add ? [] : [{ label: T('k.edit'), run: plsEdit }, { icon: 'delete', danger: true, run: plsDelete }]; }
                });
            }
            plsFill();
            plsMsg(arg && arg.message);
        },
        resume: function () {
            plsFill();
            plsMsg('');
        },
        leave: function () { if (PLS.busy) { Session.cancel(); } },
        onKey: function (k) {
            if (PLS.busy) {
                if (k === K.BACK) { // gives up the connection in progress
                    Session.cancel();
                    PLS.busy = false;
                    plsMsg('');
                }
            } else if (!PLS.list.key(k) && k === K.BACK) {
                if (UI.depth() > 1) { back(); } else { UI.askExit(); }
            }
            return true;
        }
    };
})();
