// Screen: settings. The sections on the left, the lines of the current section on the right.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Api = QP.api, Prefs = QP.prefs, Resume = QP.resume, Playlists = QP.playlists, T = QP.t, K = QP.KEY, UI = QP.ui;
    var $ = U.byId;
    var Platform = QP.platforms.current();
    var screens = UI.screens, go = UI.go, back = UI.back, VGrid = UI.VGrid, confirmBox = UI.confirmBox, expiry = UI.expiry, VERSION = UI.VERSION, Row = UI.Row, Header = UI.Header;
    var Icon = QP.icon;

    var ST = { zone: 'cats', built: false, cats: null, list: null };

    function renderSection(c) { return Row({ icon: c.icon, label: c.name }); }

    function renderSetting(s) {
        // A choice in a list (a language): a check mark on the one in use
        if (s.choice) { return Row({ icon: s.icon, label: s.label, after: s.on ? '<span class="row-c">' + Icon('check', 36) + '</span>' : '<span></span>' }); }
        return Row({ icon: s.icon || s.id, label: s.label, value: s.value || '' });
    }

    function settingsZone(zone) {
        ST.zone = zone;
        ST.cats.setFocused(zone === 'cats');
        ST.list.setFocused(zone === 'items');
    }

    function deviceInfo() {
        return ['QPlayTV ' + VERSION].concat(Platform.deviceInfo()).join('<br>');
    }

    // The lines that hold a preference (QP.prefs): OK goes to its next value
    var PREF_OF = { fmt: 'liveFmt', englive: 'engLive', engvod: 'engVod', autonext: 'autoNext', decor: 'decor', startlive: 'startLive' };

    // The settings are sorted in a few sections, listed on the left like the categories of the other
    // screens: every section fits on the screen, nothing is hidden below the last line.
    function settingsSections() {
        return [
            { id: 'general', name: T('set.sec.general'), icon: 'settings' },
            { id: 'lang', name: T('set.lang'), icon: 'lang' },
            { id: 'playback', name: T('set.sec.playback'), icon: 'play' },
            { id: 'tools', name: T('set.sec.tools'), icon: 'diag' },
            { id: 'about', name: T('set.sec.about'), icon: 'terms' }
        ];
    }

    function settingsItems(section) {
        var a = Api.account, fmt = Prefs.get('liveFmt'), e = expiry(Api.info ? Api.info.exp : undefined), items;
        if (section === 'playback') {
            items = [{ id: 'fmt', label: T('set.fmt'), value: fmt === 'ts' ? 'MPEG-TS' : 'HLS (m3u8)' }];
            if (Prefs.values('engLive').length > 1) { // a choice only where the device has two players
                items.push({ id: 'englive', label: T('set.englive'), value: T('set.eng.' + Prefs.get('engLive')) },
                    { id: 'engvod', label: T('set.engvod'), value: T('set.eng.' + Prefs.get('engVod')) });
            }
            items.push({ id: 'autonext', label: T('set.autonext'), value: T(Prefs.get('autoNext') ? 'set.on' : 'set.off') });
            items.push({ id: 'startlive', icon: 'live', label: T('set.startlive'), value: T(Prefs.get('startLive') ? 'set.on' : 'set.off') });
            return items;
        }
        if (section === 'tools') {
            return [
                { id: 'diag', label: T('set.diag'), value: '' },
                { id: 'history', label: T('set.history'), value: T('set.history.count', Resume.list('vod').length + Resume.list('series').length) }
            ];
        }
        if (section === 'lang') {
            return QP.i18n.list().map(function (l) {
                return { id: 'lang', choice: true, icon: 'lang', code: l.code, label: l.name, on: l.code === QP.i18n.get() };
            });
        }
        if (section === 'about') {
            items = [{ id: 'terms', label: T('set.terms'), value: '' }];
            if (Api.info && Api.info.server) { items.push({ id: 'server', icon: 'type', label: T('set.server'), value: Api.info.server }); }
            return items;
        }
        return [
            { id: 'playlists', label: T('set.playlists'), value: Playlists.label(a) },
            { id: 'exp', label: T('set.exp'), value: e.text },
            { id: 'decor', icon: 'star', label: T('set.decor'), value: T(Prefs.get('decor') ? 'set.on' : 'set.off') },
            { id: 'profiles', icon: 'conn', label: T('set.profiles'), value: QP.profiles.label(QP.profiles.current()) },
            { id: 'exit', label: T('set.exit'), value: '' }
        ];
    }

    // first: the section has just changed, the cursor goes back to its first line
    function settingsRender(first) {
        var section;
        Header($('st-head'), { icon: 'settings', title: T('tab.settings') });
        ST.cats.setItems(settingsSections(), ST.cats.index);
        section = ST.cats.current().id;
        ST.list.setItems(settingsItems(section), first ? 0 : ST.list.index);
        // The facts about the device close the "about" section
        $('sett-info').innerHTML = section === 'about' ? deviceInfo() : '';
    }

    function settingsActivate(s) {
        if (s.id === 'playlists') {
            go('playlists', {});
        } else if (s.id === 'profiles') {
            go('profiles');
        } else if (s.id === 'lang') {
            QP.i18n.set(s.code); // kept for the next starts
            UI.clock();
            settingsRender();
        } else if (PREF_OF[s.id]) {
            Prefs.next(PREF_OF[s.id]);
            if (s.id === 'decor') { UI.applySeason(); }
            settingsRender();
        } else if (s.id === 'diag') {
            go('diag', {});
        } else if (s.id === 'terms') {
            go('terms', {});
        } else if (s.id === 'history') {
            confirmBox(T('set.history.confirm'), function () {
                Resume.clear();
                settingsRender();
            });
        } else if (s.id === 'exit') {
            UI.exitApp();
        }
    }

    screens.settings = {
        el: $('s-settings'),
        enter: function () {
            if (!ST.built) {
                ST.built = true;
                ST.cats = new VGrid($('st-cats'), { cols: 1, cw: 410, ch: 64, h: 896, render: renderSection });
                ST.list = new VGrid($('sett'), { cols: 1, cw: 1200, ch: 84, h: 672, render: renderSetting });
            }
            ST.cats.index = 0;
            settingsZone('cats');
            settingsRender(true);
        },
        resume: function () { settingsRender(); },
        onKey: function (k) {
            if (ST.zone === 'cats') {
                if (k === K.UP || k === K.DOWN) {
                    if (ST.cats.move(0, k === K.UP ? -1 : 1)) { settingsRender(true); }
                } else if (k === K.RIGHT || k === K.ENTER) {
                    settingsZone('items');
                } else if (k === K.BACK) {
                    back(); // home
                }
                return true;
            }
            if (k === K.UP) {
                ST.list.move(0, -1);
            } else if (k === K.DOWN) {
                ST.list.move(0, 1);
            } else if (k === K.ENTER) {
                if (ST.list.current()) { settingsActivate(ST.list.current()); }
            } else if (k === K.LEFT || k === K.BACK) {
                settingsZone('cats');
            }
            return true;
        }
    };
})();
