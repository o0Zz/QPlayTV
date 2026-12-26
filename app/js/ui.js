// What the screens share and that is not a component (app/js/components/): the stack of screens, the
// version, a few pieces of display. Exposed as QP.ui, next to the components.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Resume = QP.resume, T = QP.t, UI = QP.ui;
    var $ = U.byId;
    var Platform = QP.platforms.current();

    // "1.0.0+21": the version, then the revision written at build time (tools/stamp.js)
    var VERSION = QP.version + (QP.revision ? '+' + QP.revision : '');

    // ================================================================ screens
    var screens = {};
    var stack = [];

    function topScreen() { return stack.length ? screens[stack[stack.length - 1]] : null; }

    function activate(name) {
        var k;
        for (k in screens) {
            if (screens.hasOwnProperty(k)) {
                if (k === name) { screens[k].el.classList.add('active'); } else { screens[k].el.classList.remove('active'); }
            }
        }
        $('s-boot').classList.remove('active');
    }

    function go(name, arg) {
        stack.push(name);
        activate(name);
        if (screens[name].enter) { screens[name].enter(arg); }
    }

    function back() {
        var old, name;
        if (stack.length < 2) { return; }
        old = stack.pop();
        if (screens[old].leave) { screens[old].leave(); }
        name = stack[stack.length - 1];
        activate(name);
        if (screens[name].resume) { screens[name].resume(); }
    }

    function resetTo(name, arg) {
        var old;
        while (stack.length) {
            old = stack.pop();
            if (screens[old].leave) { screens[old].leave(); }
        }
        go(name, arg);
    }

    function exitApp() {
        if (!Platform.exit()) { UI.toast(T('exit.tvonly')); }
    }

    // BACK on a first screen: leaving the application is asked first
    function askExit() { UI.confirmBox(T('exit.confirm'), exitApp); }

    // ================================================================ shared pieces
    // End of subscription as text and colour class. exp: seconds since 1970, 0 = none given, undefined = not known
    function expiry(exp) {
        var days, date;
        if (exp === undefined || exp === null) { return { text: T('exp.unknown'), cls: '' }; }
        if (!exp) { return { text: T('exp.none'), cls: '' }; }
        date = U.fmtDate(new Date(exp * 1000));
        days = Math.ceil((exp * 1000 - new Date().getTime()) / 86400000);
        if (days <= 0) { return { text: T('exp.expired', date), cls: 'bad' }; }
        if (days <= 30) { return { text: T('exp.days', date, days), cls: 'warn' }; }
        return { text: T('exp.on', date), cls: '' };
    }

    function imgTag(url) {
        return url ? '<img src="' + U.esc(url) + '" alt="">' : '';
    }

    function resumeBar(kind, id, cls) {
        var r = Resume.get(kind, id);
        if (!r || !r.d) { return ''; }
        return '<div class="' + cls + ' w' + Math.max(0, Math.min(100, Math.round(r.t * 100 / r.d))) + '"></div>';
    }

    function setImg(id, url) {
        var el = $(id);
        el.style.visibility = 'hidden';
        el.onload = function () { el.style.visibility = 'visible'; };
        el.onerror = function () { el.style.visibility = 'hidden'; };
        if (url) { el.src = url; } else { el.removeAttribute('src'); }
    }

    function clock() {
        var now = new Date();
        var list = document.querySelectorAll('.clk'), i; // one clock per screen that shows the time
        for (i = 0; i < list.length; i++) { list[i].innerHTML = U.fmtClock(now); }
        $('h-date').innerHTML = U.esc(U.fmtDay(now));
        if (now.getDate() !== clock.day) { // once a day, not once a minute
            clock.day = now.getDate();
            season(U.season(now));
        }
    }

    // The background of the season is a class on <html>: the home screen follows, no picture is loaded for nothing
    function season(name) {
        var root = document.documentElement;
        if (!QP.prefs.get('decor')) { name = ''; } // switched off in the settings
        root.className = root.className.replace(/ ?season-\w+/g, '') + (name ? ' season-' + name : '');
    }

    // The setting changed: the background follows at once
    UI.applySeason = function () { season(U.season(new Date())); };

    UI.VERSION = VERSION;
    UI.screens = screens;
    UI.go = go;
    UI.back = back;
    UI.resetTo = resetTo;
    UI.topScreen = topScreen;
    UI.depth = function () { return stack.length; };
    UI.exitApp = exitApp;
    UI.askExit = askExit;
    UI.expiry = expiry;
    UI.imgTag = imgTag;
    UI.setImg = setImg;
    UI.resumeBar = resumeBar;
    UI.clock = clock;
})();
