// Android TV, Google TV and Amazon Fire TV. NEVER RUN ON A DEVICE: written from Android's documentation.
// The page runs in a WebView of the Android package (android/). The video is not played by the page: the
// package holds a native player (ExoPlayer) that draws under the page, like AVPlay on a Samsung TV.
//   page -> Android: the window.QPNative object (MainActivity.java, class Bridge)
//   Android -> page: QP.android.event() for the player, QP.android.key() for the keys of the remote
(function () {
    'use strict';

    function nat() { return window.QPNative; }

    var streamId = 0;   // one number per stream opened: Android sends it back with every event
    var events = null;  // events of the stream that is open

    var AndroidEngine = QP.inherit(QP.PlayerEngine, {
        open: function (url, startMs, rect, ev) {
            streamId++;
            events = ev;
            nat().open(streamId, url, startMs || 0, rect.x, rect.y, rect.w, rect.h);
        },

        stop: function () {
            events = null;
            nat().stop();
        },

        play: function () { nat().play(); },
        pause: function () { nat().pause(); },
        seekTo: function (ms) { nat().seekTo(ms); },
        getDuration: function () { return nat().getDuration() || 0; },
        setRect: function (rect) { nat().setRect(rect.x, rect.y, rect.w, rect.h); },

        getAspects: function () { return ['fit', 'fill', 'stretch']; },

        setAspect: function (mode) {
            nat().setAspect(mode);
            return true;
        },

        getTracks: function () {
            try { return JSON.parse(nat().getTracks()); } catch (e) { return { audio: [], text: [] }; }
        },

        setAudio: function (index) {
            nat().setAudio(index);
            return true;
        },

        setSubtitle: function (index) {
            nat().setSubtitle(index);
            return true;
        },

        // Android pauses and resumes the player itself when the application leaves the screen and comes back
        suspend: function () { },
        restore: function () { }
    });

    QP.android = {
        // name: ready, time, buffer, end, error, subtitle (the events of QP.PlayerEngine)
        event: function (id, name, a, b) {
            if (id !== streamId || !events || !events[name]) { return; }
            events[name](a, b);
        },

        // name: a QP.KEY value. Sent as a key event so that it follows the same path as every other key.
        key: function (name) {
            var e = document.createEvent('Event');
            e.initEvent('keydown', true, true);
            e.keyCode = 0;
            e.qpKey = name;
            (document.activeElement || document).dispatchEvent(e);
        }
    };

    var Android = QP.inherit(QP.Platform, {
        name: 'android',

        // The centre key of some remotes reaches the page with its Android code
        keys: { 23: 'ENTER', 66: 'ENTER' },

        mapKey: function (e, typing) {
            if (e.qpKey) { return e.qpKey; }
            return QP.Platform.prototype.mapKey.call(this, e, typing);
        },

        exit: function () {
            try {
                nat().exit();
                return true;
            } catch (e) {
                return false;
            }
        },

        deviceInfo: function () {
            try { return String(nat().deviceInfo()).split('\n'); } catch (e) { return ['Android']; }
        },

        // The package is told when the device starts (BootReceiver.java) and opens the application if asked to
        autostart: {
            set: function (on) {
                try { nat().setAutostart(!!on); } catch (e) { /* a package older than this page */ }
            }
        },

        engines: function () { return ['native', 'html']; },

        createEngine: function (id) { return id === 'html' ? new QP.HtmlVideoEngine() : new AndroidEngine(); }
    });

    Android.detect = function () { return !!window.QPNative; };

    QP.platforms.register(Android);
})();
