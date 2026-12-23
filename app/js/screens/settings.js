// Screen: settings. The sections on the left, the lines of the current section on the right.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Api = QP.api, Store = QP.store, Resume = QP.resume, Playlists = QP.playlists, T = QP.t, Icon = QP.icon, K = QP.KEY, UI = QP.ui;
    var $ = U.byId;
    var Platform = QP.platforms.current();
    var screens = UI.screens, go = UI.go, back = UI.back, VGrid = UI.VGrid, confirmBox = UI.confirmBox, expiry = UI.expiry, VERSION = UI.VERSION;

    var ST = { zone: 'cats', built: false, cats: null, list: null };

    function renderSection(c) { return '<div class="cat">' + Icon(c.icon, 32) + U.esc(c.name) + '</div>'; }

    function renderSetting(s) {
        return '<div class="set">' + Icon(s.id, 40) + '<span class="set-l">' + U.esc(s.label) + '</span><span class="set-v">' + U.esc(s.value || '') + '</span></div>';
    }

    function settingsZone(zone) {
        ST.zone = zone;
        ST.cats.setFocused(zone === 'cats');
        ST.list.setFocused(zone === 'items');
    }

    function deviceInfo() {
        return ['QPlayTV ' + VERSION].concat(Platform.deviceInfo()).join('<br>');
    }

    // Name of the player chosen for live TV ('engLive') or for films and series ('engVod')
    function engineName(key) {
        var list = Platform.engines(), id = Store.get(key, '');
        return T('set.eng.' + (list.indexOf(id) < 0 ? list[0] : id));
    }

    function engineNext(key) {
        var list = Platform.engines(), i = list.indexOf(Store.get(key, ''));
        Store.set(key, list[((i < 0 ? 0 : i) + 1) % list.length]);
    }

    // The settings are sorted in a few sections, listed on the left like the categories of the other
    // screens: every section fits on the screen, nothing is hidden below the last line.
    function settingsSections() {
        return [
            { id: 'general', name: T('set.sec.general'), icon: 'settings' },
            { id: 'playback', name: T('set.sec.playback'), icon: 'play' },
            { id: 'tools', name: T('set.sec.tools'), icon: 'diag' },
            { id: 'about', name: T('set.sec.about'), icon: 'terms' }
        ];
    }

    function settingsItems(section) {
        var a = Api.account, fmt = Store.get('liveFmt', Platform.liveFormat), e = expiry(Api.info ? Api.info.exp : undefined), items;
        if (section === 'playback') {
            items = [{ id: 'fmt', label: T('set.fmt'), value: fmt === 'ts' ? 'MPEG-TS' : 'HLS (m3u8)' }];
            if (Platform.engines().length > 1) { // a choice only where the device has two players
                items.push({ id: 'englive', label: T('set.englive'), value: engineName('engLive') },
                    { id: 'engvod', label: T('set.engvod'), value: engineName('engVod') });
            }
            items.push({ id: 'autonext', label: T('set.autonext'), value: T(Store.get('autoNext', true) ? 'set.on' : 'set.off') });
            return items;
        }
        if (section === 'tools') {
            return [
                { id: 'diag', label: T('set.diag'), value: '' },
                { id: 'history', label: T('set.history'), value: T('set.history.count', Resume.list('vod').length + Resume.list('series').length) }
            ];
        }
        if (section === 'about') { return [{ id: 'terms', label: T('set.terms'), value: '' }]; }
        return [
            { id: 'playlists', label: T('set.playlists'), value: Playlists.label(a) },
            { id: 'exp', label: T('set.exp'), value: e.text },
            { id: 'lang', label: T('set.lang'), value: T('lang.name') },
            { id: 'exit', label: T('set.exit'), value: '' }
        ];
    }

    // first: the section has just changed, the cursor goes back to its first line
    function settingsRender(first) {
        var section;
        $('st-title').className = 'ell t-settings';
        $('st-title').innerHTML = Icon('settings', 44) + U.esc(T('tab.settings'));
        ST.cats.setItems(settingsSections(), ST.cats.index);
        section = ST.cats.current().id;
        ST.list.setItems(settingsItems(section), first ? 0 : ST.list.index);
        // The facts about the device close the "about" section
        $('sett-info').innerHTML = section === 'about' ? deviceInfo() : '';
    }

    function settingsActivate(s) {
        if (s.id === 'playlists') {
            go('playlists', {});
        } else if (s.id === 'lang') {
            QP.i18n.next(); // kept for the next starts
            UI.clock();
            settingsRender();
        } else if (s.id === 'fmt') {
            Store.set('liveFmt', Store.get('liveFmt', Platform.liveFormat) === 'ts' ? 'm3u8' : 'ts');
            settingsRender();
        } else if (s.id === 'englive' || s.id === 'engvod') {
            engineNext(s.id === 'englive' ? 'engLive' : 'engVod');
            settingsRender();
        } else if (s.id === 'autonext') {
            Store.set('autoNext', !Store.get('autoNext', true));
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
