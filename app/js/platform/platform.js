// What changes from one device to the next sits behind two small classes:
//   OZ.Platform      one per kind of device: remote control keys, exit, device information, which player engine
//   OZ.PlayerEngine  one per way of playing a stream: Samsung AVPlay, <video>...
// The screens (app.js) and the player (player.js) only talk to these two interfaces.
//
// Adding a device: one file in this folder that calls OZ.platforms.register(OZ.inherit(OZ.Platform, {...})),
// plus its <script> line in index.html, before browser.js (the first platform whose detect() says yes wins).
var OZ = window.OZ || {};

(function () {
    'use strict';

    // ES5 inheritance: a constructor whose prototype extends the parent's with the given members
    OZ.inherit = function (Parent, members) {
        var k;
        function Child() { Parent.apply(this, arguments); }
        function Link() { }
        Link.prototype = Parent.prototype;
        Child.prototype = new Link();
        Child.prototype.constructor = Child;
        for (k in members) {
            if (members.hasOwnProperty(k)) { Child.prototype[k] = members[k]; }
        }
        Child.parent = Parent.prototype;
        return Child;
    };

    // Logical keys: the only key values the screens know
    var NAMES = ['LEFT', 'UP', 'RIGHT', 'DOWN', 'ENTER', 'BACK', 'PLAYPAUSE', 'PLAY', 'PAUSE', 'STOP', 'RW', 'FF',
        'CHUP', 'CHDOWN', 'PREV', 'NEXT', 'RED', 'GREEN', 'YELLOW', 'BLUE', 'INFO', 'TOOLS', 'IME_DONE', 'IME_CANCEL'];
    var i;
    OZ.KEY = {};
    for (i = 0; i < NAMES.length; i++) { OZ.KEY[NAMES[i]] = NAMES[i]; }

    // Same codes on every device
    var COMMON = { 37: 'LEFT', 38: 'UP', 39: 'RIGHT', 40: 'DOWN', 13: 'ENTER', 27: 'BACK' };
    // A keyboard standing in for the remote (browser, USB keyboard). Ignored while typing in a field.
    var KEYBOARD = { 8: 'BACK', 32: 'PLAYPAUSE', 33: 'CHUP', 34: 'CHDOWN', 73: 'INFO' };

    // ---------------------------------------------------------------- OZ.Platform
    function Platform() { }

    Platform.prototype = {
        constructor: Platform,
        name: 'generic',

        // keyCode -> logical key name, for the keys of this device's remote control
        keys: {},

        // Called once at start-up
        init: function () { },

        // Key event -> OZ.KEY value, or null when the key means nothing here
        mapKey: function (e, typing) {
            var k = e.keyCode;
            if (this.keys.hasOwnProperty(k)) { return this.keys[k]; }
            if (COMMON.hasOwnProperty(k)) { return COMMON[k]; }
            if (!typing && KEYBOARD.hasOwnProperty(k)) { return KEYBOARD[k]; }
            return null;
        },

        // Format asked for live channels until the user chooses one in the settings: 'ts' or 'm3u8'
        liveFormat: 'ts',

        // Leaves the application. false: this device cannot.
        exit: function () { return false; },

        // Lines for the settings screen (model, firmware...). Never an identifier of the user.
        deviceInfo: function () { return []; },

        // The screen saver must not start during playback
        setScreenSaver: function () { },

        createEngine: function () { return new OZ.HtmlVideoEngine(); }
    };

    OZ.Platform = Platform;

    // ---------------------------------------------------------------- OZ.PlayerEngine
    // ev, given to open(): ready(), time(ms), buffer(active, percent), end(), error(text), subtitle(text, durationMs),
    // paused() when the device refused to start by itself. An engine never calls ev after stop().
    // Rectangles are {x, y, w, h} in the 1920x1080 layout.
    function PlayerEngine() { }

    PlayerEngine.prototype = {
        constructor: PlayerEngine,
        open: function (url, startMs, rect, ev) { ev.error('no player'); },
        stop: function () { },
        play: function () { },
        pause: function () { },
        seekTo: function () { },
        getDuration: function () { return 0; },
        // Moves the picture without reopening the stream: the preview and the full screen share one stream
        setRect: function () { },
        // { audio: [{index, lang, codec, channels, current}], text: [{index, lang}] }
        getTracks: function () { return { audio: [], text: [] }; },
        setAudio: function () { return false; },
        // index -1: subtitles off
        setSubtitle: function () { return false; },
        // The device sends the application to the background and back
        suspend: function () { this.pause(); },
        restore: function () { }
    };

    OZ.PlayerEngine = PlayerEngine;

    // ---------------------------------------------------------------- registry
    var classes = [], current = null;

    OZ.platforms = {
        // Cls.detect() -> true when the application runs on that device
        register: function (Cls) { classes.push(Cls); },

        current: function () {
            var j;
            if (!current) {
                for (j = 0; j < classes.length && !current; j++) {
                    if (classes[j].detect()) { current = new classes[j](); }
                }
                if (!current) { current = new Platform(); }
            }
            return current;
        }
    };
})();
