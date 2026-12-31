// The choices of the user that are kept between two starts: one table gives the key, the possible values
// and the default of each. Settings, player and catalogue read and write them here, never with a key and
// a default of their own. Exposed as QP.prefs.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var Store = QP.store;

    function platform() { return QP.platforms.current(); }

    // values: the list a value must belong to, in the order "next" follows (a function when the device
    // decides). def: the default (a function when the device decides); without it, the first value.
    // No values: anything is kept, and the reader checks it (the shapes of the picture depend on the player).
    var DEFS = {
        liveFmt: { values: ['ts', 'm3u8'], def: function () { return platform().liveFormat; } }, // container asked for live TV
        engLive: { values: function () { return platform().engines(); } },                      // player for live TV
        engVod: { values: function () { return platform().engines(); } },                       // player for movies and series
        // Seconds of stream held before the picture; 0: the device decides, the only value where it cannot be set
        bufLive: { values: function () { return platform().canBuffer() ? [0, 1, 2, 5, 10] : [0]; } },       // live TV
        bufVod: { values: function () { return platform().canBuffer() ? [0, 2, 5, 10, 15, 30, 60] : [0]; } },        // movies and series
        poRating: { values: [true, false] },                                                    // mark of a film written on its poster
        poAge: { values: [true, false] },                                                       // minimum age written on its poster
        autoNext: { values: [true, false] },                                                    // next episode by itself
        startLive: { values: [false, true] },                                                   // open on the last channel at start
        bootStart: { values: function () { return platform().autostart ? [false, true] : [false]; } }, // the application opens when the device starts
        decor: { values: [true, false] },                                                       // decorated background of the season
        aspect: { def: 'fit' },                                                                 // shape of the picture
        subSize: { values: ['s', 'm', 'l', 'xl'], def: 'm' },                                   // size of the subtitles
        'sort.vod': { values: ['', 'rating', 'az', 'za', 'year', 'age'] },                       // order of the movies
        'sort.series': { values: ['', 'rating', 'az', 'za', 'year', 'age'] }                     // order of the series
    };

    var Prefs = QP.prefs = {};

    function def(key) {
        var d = DEFS[key];
        if (!d) { throw new Error('unknown preference: ' + key); }
        return d;
    }

    Prefs.keys = function () { return Object.keys(DEFS); };

    Prefs.values = function (key) {
        var v = def(key).values;
        return typeof v === 'function' ? v() : (v || null);
    };

    Prefs.get = function (key) {
        var d = def(key), list = Prefs.values(key), fallback = typeof d.def === 'function' ? d.def() : d.def, value;
        if (fallback === undefined && list) { fallback = list[0]; }
        value = Store.get(key, fallback);
        return list && list.indexOf(value) < 0 ? fallback : value; // a value this device does not offer
    };

    Prefs.set = function (key, value) {
        def(key);
        Store.set(key, value);
    };

    // Goes to the next value of the list and returns it
    Prefs.next = function (key) {
        var list = Prefs.values(key), value = list[(list.indexOf(Prefs.get(key)) + 1) % list.length];
        Prefs.set(key, value);
        return value;
    };
})();
