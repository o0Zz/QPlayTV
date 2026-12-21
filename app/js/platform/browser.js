// A browser on a PC: development and tests. Arrow keys, Enter, Escape or Backspace for BACK, space for play/pause,
// Page Up / Page Down for CH+ / CH-, I for INFO. Player: <video>, so only what the browser can decode.
// Registered last: it accepts every device the platforms before it did not recognise.
(function () {
    'use strict';

    var Browser = OZ.inherit(OZ.Platform, { name: 'browser' });

    Browser.detect = function () { return true; };

    OZ.platforms.register(Browser);
})();
