// A browser on a PC: development and tests. Arrow keys, Enter, Escape or Backspace for BACK, space for play/pause,
// Page Up / Page Down for CH+ / CH-, I for INFO. Player: <video>, so only what the browser can decode.
// Registered last: it accepts every device the platforms before it did not recognise.
(function () {
    'use strict';

    var Browser = QP.inherit(QP.Platform, {
        name: 'browser',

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
