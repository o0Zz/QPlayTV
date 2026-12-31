// Screen: settings. The sections on the left, the lines of the current section on the right.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Api = QP.api, Prefs = QP.prefs, Resume = QP.resume, Playlists = QP.playlists, T = QP.t, K = QP.KEY, UI = QP.ui, Backup = QP.backup;
    var $ = U.byId;
    var Platform = QP.platforms.current();
    var screens = UI.screens, go = UI.go, back = UI.back, VGrid = UI.VGrid, confirmBox = UI.confirmBox, expiry = UI.expiry, VERSION = UI.VERSION, Row = UI.Row, Header = UI.Header;
    var Icon = QP.icon;

    var ST = { zone: 'cats', built: false, cats: null, list: null };
    var LIST_TOP = 150, LINE_H = 84; // #sett in app.css, height of one line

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

    // ---------------------------------------------------------------- lines
    // A line: { id, icon, label, value, act }. Its text is 'set.<id>', its icon <id> unless given. act is what
    // OK does; a line without act only shows a fact.
    function line(id, value, act, icon) { return { id: id, icon: icon, label: T('set.' + id), value: value || '', act: act }; }

    // A line that holds a preference (QP.prefs): OK goes to its next value. then: what the change needs at once.
    function pref(id, key, value, icon, then) {
        return line(id, value, function () {
            Prefs.next(key);
            if (then) { then(); }
        }, icon);
    }

    function onOff(key) { return T(Prefs.get(key) ? 'set.on' : 'set.off'); }

    // A buffer: its seconds, or "automatic" when the device decides
    function seconds(key) { return Prefs.get(key) ? Prefs.get(key) + ' s' : T('set.buf.auto'); }

    // ---------------------------------------------------------------- USB stick
    function usbError(err) {
        UI.toast(err === 'nostick' || err === 'nofile' ? T('backup.err.' + err, Backup.FILE) : T('backup.err.other', err));
    }

    function backupSave() {
        confirmBox(T('backup.confirm'), function () {
            Platform.usb.save(Backup.FILE, Backup.dump(), function (err) {
                if (err) { return usbError(err); }
                UI.toast(T('backup.done', Backup.FILE));
            });
        });
    }

    function backupLoad() {
        Platform.usb.load(Backup.FILE, function (err, text) {
            var b;
            if (err) { return usbError(err); }
            b = Backup.read(text);
            if (!b) { return UI.toast(T('backup.err.bad', Backup.FILE)); }
            confirmBox(T('backup.restore.confirm', b.playlists.length, b.profiles.length || 1), function () { Backup.apply(b); });
        });
    }

    function opens(screen) { return function () { go(screen, {}); }; }

    // The settings are sorted in a few sections, listed on the left like the categories of the other
    // screens: every section fits on the screen, nothing is hidden below the last line.
    var SECTIONS = [
        { id: 'general', name: 'set.sec.general', icon: 'settings', lines: function () {
            var items = [
                line('playlists', Playlists.label(Api.account), opens('playlists')),
                line('exp', expiry(Api.info ? Api.info.exp : undefined).text),
                pref('decor', 'decor', onOff('decor'), 'star', UI.applySeason),
                line('profiles', QP.profiles.label(QP.profiles.current()), opens('profiles'), 'conn')
            ];
            if (Prefs.values('bootStart').length > 1) { // a choice only where the device can open the application at its start
                items.push(pref('bootstart', 'bootStart', onOff('bootStart'), 'play', function () { Platform.autostart.set(Prefs.get('bootStart')); }));
            }
            items.push(line('exit', '', UI.exitApp));
            return items;
        } },
        { id: 'lang', name: 'set.lang', icon: 'lang', lines: function () {
            return QP.i18n.list().map(function (l) {
                return { id: 'lang', choice: true, icon: 'lang', label: l.name, on: l.code === QP.i18n.get(), act: function () {
                    QP.i18n.set(l.code); // kept for the next starts
                    UI.clock();
                } };
            });
        } },
        { id: 'playback', name: 'set.sec.playback', icon: 'play', lines: function () {
            var items = [pref('fmt', 'liveFmt', Prefs.get('liveFmt') === 'ts' ? 'MPEG-TS' : 'HLS (m3u8)')];
            if (Prefs.values('engLive').length > 1) { // a choice only where the device has two players
                items.push(pref('englive', 'engLive', T('set.eng.' + Prefs.get('engLive'))), pref('engvod', 'engVod', T('set.eng.' + Prefs.get('engVod'))));
            }
            if (Prefs.values('bufLive').length > 1) { // a choice only where the player lets its buffer be set
                items.push(pref('buflive', 'bufLive', seconds('bufLive'), 'time'), pref('bufvod', 'bufVod', seconds('bufVod'), 'time'));
            }
            items.push(pref('autonext', 'autoNext', onOff('autoNext')), pref('startlive', 'startLive', onOff('startLive'), 'live'));
            return items;
        } },
        // What is written over the posters of films and series: one line each
        { id: 'posters', name: 'set.sec.posters', icon: 'vod', lines: function () {
            return [pref('porating', 'poRating', onOff('poRating'), 'star'), pref('poage', 'poAge', onOff('poAge'), 'conn')];
        } },
        { id: 'tools', name: 'set.sec.tools', icon: 'diag', lines: function () {
            var items = [
                line('diag', '', opens('diag')),
                line('history', T('set.history.count', Resume.list('vod').length + Resume.list('series').length), function () {
                    confirmBox(T('set.history.confirm'), function () {
                        Resume.clear();
                        settingsRender();
                    });
                })
            ];
            if (Platform.usb) { items.push(line('backup', '', backupSave, 'folder'), line('restore', '', backupLoad, 'refresh')); }
            return items;
        } },
        { id: 'about', name: 'set.sec.about', icon: 'terms', lines: function () {
            var items = [line('terms', '', opens('terms'))];
            if (Api.info && Api.info.server) { items.push(line('server', Api.info.server, null, 'type')); }
            return items;
        } }
    ];

    function settingsSections() {
        return SECTIONS.map(function (sec) { return { id: sec.id, name: T(sec.name), icon: sec.icon, lines: sec.lines }; });
    }

    // first: the section has just changed, the cursor goes back to its first line
    function settingsRender(first) {
        Header($('st-head'), { icon: 'settings', title: T('tab.settings') });
        ST.cats.setItems(settingsSections(), ST.cats.index);
        var lines = ST.cats.current().lines();
        ST.list.setItems(lines, first ? 0 : ST.list.index);
        // The facts about the device close the "about" section, under its last line (one or two of them)
        $('sett-info').innerHTML = ST.cats.current().id === 'about' ? deviceInfo() : '';
        $('sett-info').style.top = (LIST_TOP + lines.length * LINE_H + 36) + 'px';
    }

    function settingsActivate(s) {
        if (!s.act) { return; }
        s.act();
        if (UI.topScreen() === screens.settings) { settingsRender(); } // the new value; not when the line opened a screen
    }

    // The wheel over a list: the cursor goes to that list, then up or down
    function wheel(zone) {
        return function (direction) {
            settingsZone(zone);
            screens.settings.onKey(UI.wheelKey(direction));
        };
    }

    screens.settings = {
        el: $('s-settings'),
        enter: function () {
            if (!ST.built) {
                ST.built = true;
                // A pointer: a click on a section shows its lines, a click on a line does what OK does
                ST.cats = new VGrid($('st-cats'), { cols: 1, cw: 410, ch: 64, h: 896, render: renderSection, onWheel: wheel('cats'),
                    onPick: function (i, was) {
                        settingsZone('cats');
                        if (!was) { settingsRender(true); }
                    } });
                ST.list = new VGrid($('sett'), { cols: 1, cw: 1200, ch: LINE_H, h: 672, render: renderSetting, onWheel: wheel('items'),
                    onPick: function () {
                        settingsZone('items');
                        settingsActivate(ST.list.current());
                    } });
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
