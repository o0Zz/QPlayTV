// LG TV (webOS). NEVER RUN ON A TV: written from LG's documentation to show where a second brand plugs in.
// Missing before it can be installed: appinfo.json, an .ipk built with LG's ares-package, and a test on a real TV.
// webOS plays through <video>, so the engine is the HTML5 one: no choice of audio track or subtitles yet.
(function () {
    'use strict';

    var WebOs = OZ.inherit(OZ.Platform, {
        name: 'webos',

        keys: {
            461: 'BACK', 415: 'PLAY', 19: 'PAUSE', 413: 'STOP', 412: 'RW', 417: 'FF',
            33: 'CHUP', 34: 'CHDOWN', 403: 'RED', 404: 'GREEN', 405: 'YELLOW', 406: 'BLUE', 457: 'INFO'
        },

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
