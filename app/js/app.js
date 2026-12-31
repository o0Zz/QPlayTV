// Start of the application: keys of the remote, background and foreground, size of the page, first screen.
// The screens are in screens/, what they share in ui.js.
// Nothing here names a brand of TV: keys, exit, device information and playback go through QP.platforms.current().
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Playlists = QP.playlists, T = QP.t, UI = QP.ui, Session = QP.session;
    var $ = U.byId;
    var Platform = QP.platforms.current();
    var go = UI.go, back = UI.back, topScreen = UI.topScreen;

    // A picture that does not load is hidden. One listener for all of them: a Samsung TV refuses an
    // onerror="..." attribute, like every script written in the page.
    document.addEventListener('error', function (e) {
        var el = e.target;
        if (el && el.tagName === 'IMG' && !el.onerror) { el.style.visibility = 'hidden'; }
    }, true);

    // ================================================================ keys
    // One key, a QP.KEY value, to the question box when one is open, else to the screen on top.
    // True when it did something. Also the way in of a pointer (pointer.js).
    function sendKey(k) {
        var screen = topScreen();
        if (UI.overlayActive()) { return UI.overlayKey(k); }
        return screen ? screen.onKey(k) : false;
    }

    UI.sendKey = sendKey;

    document.addEventListener('keydown', function (e) {
        var typing = document.activeElement && document.activeElement.tagName === 'INPUT';
        if (sendKey(Platform.mapKey(e, typing))) { e.preventDefault(); }
    }, false);

    // The TV sends the application to the background (Home key, another source) and back: the screen on
    // top says what it does about it (onHide, onShow)
    function onVisibility() {
        var hidden = document.hidden === undefined ? document.webkitHidden : document.hidden, screen = topScreen();
        if (!screen) { return; }
        if (hidden) {
            if (screen.onHide) { screen.onHide(); }
        } else if (screen.onShow) {
            screen.onShow();
        }
    }

    // Older WebKit (2015-2016 TVs) only knows the prefixed event
    document.addEventListener(document.hidden === undefined ? 'webkitvisibilitychange' : 'visibilitychange', onVisibility, false);

    // ================================================================ boot
    // The layout is drawn for 1920x1080: HD models (1280x720) and browser windows get it scaled.
    // The on-screen keyboard of a TV makes the window shorter: the scale must not follow (the whole page
    // would shrink). The page keeps its size and moves up when the field being typed in would be hidden.
    var fullH = 0, fullW = 0;

    function fit() {
        var w = window.innerWidth, h = window.innerHeight, active = document.activeElement;
        var typing = active && active.tagName === 'INPUT', scale, t, shift = 0, y = 0, el, dx, dy;
        if (w !== fullW || h > fullH || !typing) { // not the keyboard: a real change of size
            fullW = w;
            fullH = h;
        }
        scale = Math.min(fullW / 1920, fullH / 1080);
        if (!scale || Math.abs(scale - 1) < 0.001) { scale = 1; }
        if (typing && h < fullH) {
            for (el = active; el && el.id !== 'app'; el = el.offsetParent) { y += el.offsetTop; }
            shift = Math.max(0, (y + active.offsetHeight + 60) * scale - h);
        }
        // A window that is not 16:9 (a browser on a PC): the page sits in its middle. A TV: no move.
        dx = Math.round((fullW - 1920 * scale) / 2);
        dy = Math.round((fullH - 1080 * scale) / 2) - Math.round(shift);
        // The whole window, in the units of the page: a picture in full screen fills it (engine-html.js)
        UI.view = { x: -dx / scale, y: -(dy + Math.round(shift)) / scale, w: fullW / scale, h: fullH / scale };
        t = (dx || dy ? 'translate(' + dx + 'px,' + dy + 'px) ' : '') + (scale === 1 ? '' : 'scale(' + scale + ')');
        $('app').style.webkitTransform = t;
        $('app').style.transform = t;
        window.scrollTo(0, 0); // some TVs scroll the page to the field by themselves
    }

    // First start with a stick that holds the file: the playlists come from it, nothing to type
    function fromStick() {
        if (!Platform.usb) { return; }
        Platform.usb.load(QP.backup.FILE, function (err, text) {
            var b = err ? null : QP.backup.read(text);
            if (b && !Playlists.all().length) { QP.backup.apply(b); }
        });
    }

    function boot() {
        var list = Playlists.all();
        fit();
        window.addEventListener('resize', fit, false);
        // The keyboard opens and closes with the focus of a field
        document.addEventListener('focus', function () { setTimeout(fit, 0); }, true);
        document.addEventListener('blur', function () { setTimeout(fit, 0); }, true);
        Platform.init();
        UI.clock();
        setInterval(UI.clock, 20000);

        if (!list.length) {                                   // nothing yet: add one
            fromStick();
            return go('login', {});
        }
        if (list.length > 1) { return go('playlists', {}); }  // several: which one?

        $('boot-msg').innerHTML = U.esc(T(list[0].type === 'm3u' ? 'add.loading.m3u' : 'connecting'));
        Session.open(list[0], false, function (message) { go('playlists', { message: message }); }, UI.screens.browse.startLast);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot, false);
    } else {
        boot();
    }
})();
