// LG TV (webOS). NEVER RUN ON A TV: written from LG's documentation. Package: app/appinfo.json + "npm run build:lg".
// webOS plays through <video>, so the engine is the HTML5 one: audio tracks when the TV lists them, no subtitles yet.
(function () {
    'use strict';

    var WebOs = OZ.inherit(OZ.Platform, {
        name: 'webos',

        keys: {
            461: 'BACK', 415: 'PLAY', 19: 'PAUSE', 413: 'STOP', 412: 'RW', 417: 'FF',
            33: 'CHUP', 34: 'CHDOWN', 403: 'RED', 404: 'GREEN', 405: 'YELLOW', 406: 'BLUE', 457: 'INFO'
        },

        // LG documents HLS for web applications; a raw MPEG-TS stream given to <video> is not promised
        liveFormat: 'm3u8',

        exit: function () {
            try {
                window.close();
                return true;
            } catch (e) {
                return false;
            }
        },

        deviceInfo: function () { return ['webOS']; }
    });

    WebOs.detect = function () {
        return !!(window.webOS || window.PalmSystem) || /Web0S|webOS/i.test(String(window.navigator.userAgent || ''));
    };

    OZ.platforms.register(WebOs);
})();
