// Screen: the profiles, one per person who watches. Choose one, add one, rename one, delete one.
// A profile owns what its user leaves behind (positions, favourites, watched marks, last channel, taste):
// see app/js/userdata.js. Playlists and settings are shared.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Profiles = QP.profiles, T = QP.t, K = QP.KEY, UI = QP.ui;
    var $ = U.byId;
    var screens = UI.screens, back = UI.back, resetTo = UI.resetTo, VGrid = UI.VGrid, Legend = UI.Legend, confirmBox = UI.confirmBox, promptBox = UI.promptBox, Row = UI.Row, Button = UI.Button, Header = UI.Header;

    // One row per profile, with up to three targets: the row uses it, then "rename", then the bin.
    // changed: the profile in use is not the one the screens behind were drawn for
    var PF = { grid: null, col: 0, changed: false };

    function renderProfile(p) {
        if (p.add) { return Row({ icon: 'add', label: T('profile.add') }); }
        return Row({
            icon: p.id === Profiles.current().id ? 'check' : 'conn',
            label: Profiles.label(p),
            after: Button({ label: T('profile.rename'), cls: 'pf-ren' }) + (p.id ? Button({ icon: 'delete', cls: 'round pl-del' }) : '')
        });
    }

    function pfCol(col) {
        PF.col = col;
        $('pf-list').className = $('pf-list').className.replace(/ ?\bc[12]\b/g, '') + (col ? ' c' + col : '');
    }

    function pfFill(index) {
        var list = Profiles.all(), cur = Profiles.current().id, idx = 0, i;
        for (i = 0; i < list.length; i++) { if (list[i].id === cur) { idx = i; } }
        pfCol(0);
        PF.grid.setItems(list.length < Profiles.MAX ? list.concat([{ add: true }]) : list, index === undefined ? idx : index);
        PF.grid.redraw();
        PF.grid.setFocused(true);
        Header($('pf-head'), { icon: 'conn', title: T('set.profiles') });
        $('pf-hint').innerHTML = Legend([['ok', 'k.open'], ['right', 'profile.rename'], ['back', 'k.back']]);
    }

    // The profile becomes the one in use: every screen starts again from the home screen
    function pfUse(id) {
        Profiles.use(id);
        screens.browse.reset(); // the place kept in lists that belong to a profile
        resetTo('home');
    }

    function pfName(p) {
        promptBox(T('profile.name'), p ? Profiles.label(p) : '', function (value) {
            var name = U.trim(value).slice(0, 24), made;
            if (!name) { return; }
            if (p) {
                Profiles.rename(p.id, name);
                return pfFill(PF.grid.index);
            }
            made = Profiles.add(name);
            if (made) { pfUse(made.id); } // a profile is added to be used
        });
    }

    function pfDelete(p) {
        confirmBox(T('profile.delete.confirm', Profiles.label(p)), function () {
            if (Profiles.current().id === p.id) { PF.changed = true; } // back on the first profile
            Profiles.remove(p.id);
            pfFill();
        });
    }

    screens.profiles = {
        el: $('s-profiles'),
        enter: function () {
            if (!PF.grid) { PF.grid = new VGrid($('pf-list'), { cols: 1, cw: 900, ch: 100, h: 700, render: renderProfile }); }
            PF.changed = false;
            pfFill();
        },
        onKey: function (k) {
            var p = PF.grid.current();
            if (k === K.UP || k === K.DOWN) {
                pfCol(0);
                PF.grid.move(0, k === K.UP ? -1 : 1);
            } else if (k === K.RIGHT && p && !p.add) {
                pfCol(Math.min(PF.col + 1, p.id ? 2 : 1));
            } else if (k === K.LEFT) {
                pfCol(Math.max(PF.col - 1, 0));
            } else if (k === K.ENTER && p) {
                if (p.add) {
                    pfName(null);
                } else if (PF.col === 1) {
                    pfName(p);
                } else if (PF.col === 2) {
                    pfDelete(p);
                } else if (p.id === Profiles.current().id && !PF.changed) {
                    back();
                } else {
                    pfUse(p.id);
                }
            } else if (k === K.BACK) {
                if (PF.changed) { resetTo('home'); } else { back(); }
            }
            return true;
        }
    };
})();
