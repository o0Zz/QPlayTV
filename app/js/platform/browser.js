// A browser on a PC: development and tests. Arrow keys, Enter, Escape or Backspace for BACK, space for play/pause,
// Page Up / Page Down for CH+ / CH-, I for INFO, F for the whole screen. The mouse: pointer.js. Players: 'qplay' (HLS read by the
// application, see engine-hls.js) and 'html' (<video> alone, so only what the browser can decode).
// Registered last: it accepts every device the platforms before it did not recognise.
(function () {
    'use strict';

    var Browser = QP.inherit(QP.Platform, {
        name: 'browser',

        // A browser on a PC decodes neither MPEG-TS nor HLS by itself: live TV is asked as HLS and read by
        // the 'qplay' player. Without Media Source Extensions, <video> alone, as before.
        liveFormat: 'm3u8',
        engines: function () { return QP.HlsEngine.supported() ? ['qplay', 'html'] : ['html']; },
        createEngine: function (id) { return id === 'qplay' ? new QP.HlsEngine() : new QP.HtmlVideoEngine(); },

        // The whole screen of the PC, without the bars of the browser: key F anywhere, double click on a picture
        init: function () {
            function toggle() {
                var d = document, el = d.documentElement;
                var leave = d.exitFullscreen || d.webkitExitFullscreen, enter = el.requestFullscreen || el.webkitRequestFullscreen;
                if (d.fullscreenElement || d.webkitFullscreenElement) {
                    if (leave) { leave.call(d); }
                } else if (enter) {
                    enter.call(el);
                }
            }
            document.addEventListener('keydown', function (e) {
                var a = document.activeElement;
                if (e.keyCode === 70 && !(a && a.tagName === 'INPUT') && !e.ctrlKey && !e.altKey && !e.metaKey) { toggle(); }
            }, false);
            document.addEventListener('dblclick', function () {
                if (/\bactive\b/.test(document.getElementById('s-player').className)) { toggle(); }
            }, false);
        },

        // No stick in a browser: a key of its storage stands in for the file, for development and tests
        usb: {
            save: function (name, text, cb) {
                try { window.localStorage.setItem('usb:' + name, text); cb(null); } catch (e) { cb(String(e)); }
            },
            load: function (name, cb) {
                var text = null;
                try { text = window.localStorage.getItem('usb:' + name); } catch (e) { /* storage disabled */ }
                if (text === null) { cb('nofile'); } else { cb(null, text); }
            }
        }
    });

    Browser.detect = function () { return true; };

    QP.platforms.register(Browser);
})();
