// Screen: the profiles, one per person who watches. Choose one, add one, rename one, delete one.
// A profile owns what its user leaves behind (positions, favourites, watched marks, last channel, taste):
// see app/js/userdata.js. Playlists and settings are shared.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Profiles = QP.profiles, T = QP.t, K = QP.KEY, UI = QP.ui;
    var $ = U.byId;
    var screens = UI.screens, back = UI.back, resetTo = UI.resetTo, Legend = UI.Legend, confirmBox = UI.confirmBox, promptBox = UI.promptBox, Header = UI.Header;

    // changed: the profile in use is not the one the screens behind were drawn for
    var PF = { list: null, changed: false };

    function pfFill(index) {
        var list = Profiles.all(), cur = Profiles.current().id, idx = 0, i;
        for (i = 0; i < list.length; i++) { if (list[i].id === cur) { idx = i; } }
        PF.list.set(list.length < Profiles.MAX ? list.concat([{ add: true }]) : list, index === undefined ? idx : index);
        Header($('pf-head'), { icon: 'conn', title: T('set.profiles') });
        $('pf-hint').innerHTML = Legend([['ok', 'k.open'], ['right', 'profile.rename'], ['back', 'k.back']]);
    }

    // The profile becomes the one in use: every screen starts again from the home screen
    function pfUse(id) {
        Profiles.use(id);
        screens.browse.reset(); // the place kept in lists that belong to a profile
        resetTo('home');
    }

    // p: the profile to rename, nothing to add one
    function pfName(p) {
        promptBox(T('profile.name'), p ? Profiles.label(p) : '', function (value) {
            var name = U.trim(value).slice(0, 24), made;
            if (!name) { return; }
            if (p) {
                Profiles.rename(p.id, name);
                return pfFill(PF.list.grid.index);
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

    function pfOpen(p) {
        if (p.add) { return pfName(null); }
        if (p.id === Profiles.current().id && !PF.changed) { return back(); }
        pfUse(p.id);
    }

    screens.profiles = {
        el: $('s-profiles'),
        enter: function () {
            if (!PF.list) {
                PF.list = new UI.ActionList($('pf-list'), {
                    cw: 900, ch: 100, h: 700, open: pfOpen,
                    row: function (p) {
                        return p.add ? { icon: 'add', label: T('profile.add') } : { icon: p.id === Profiles.current().id ? 'check' : 'conn', label: Profiles.label(p) };
                    },
                    // the first profile has no bin: it holds what was kept before there were profiles
                    actions: function (p) {
                        return p.add ? [] : [{ label: T('profile.rename'), run: pfName }].concat(p.id ? [{ icon: 'delete', danger: true, run: pfDelete }] : []);
                    }
                });
            }
            PF.changed = false;
            pfFill();
        },
        onKey: function (k) {
            if (!PF.list.key(k) && k === K.BACK) {
                if (PF.changed) { resetTo('home'); } else { back(); }
            }
            return true;
        }
    };
})();
