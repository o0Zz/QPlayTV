// Samsung TV (Tizen 2.3 and later): remote control keys, AVPlay player (mkv, HEVC, AC3, DTS, TS...).
(function () {
    'use strict';

    function av() { return window.webapis && window.webapis.avplay; }

    function errText(e) { return (e && (e.name || e.message)) || String(e || 'error'); }

    // ---------------------------------------------------------------- AVPlay
    var AvPlayEngine = QP.inherit(QP.PlayerEngine, {
        open: function (url, startMs, rect, ev, buffer) {
            var a = av(), platform = QP.platforms.current();
            try {
                a.open(url);
                // Seconds of stream AVPlay wants before it starts and before it goes on after a stall. Only
                // between open and prepare. 0: nothing is asked, the TV decides. NEVER RUN ON A TV.
                if (buffer > 0) {
                    try {
                        a.setBufferingParam('PLAYER_BUFFER_FOR_PLAY', 'PLAYER_BUFFER_SIZE_IN_SECOND', buffer);
                        a.setBufferingParam('PLAYER_BUFFER_FOR_RESUME', 'PLAYER_BUFFER_SIZE_IN_SECOND', buffer);
                    } catch (e0) { /* a model that refuses it plays with its own buffer */ }
                }
                a.setDisplayRect(rect.x, rect.y, rect.w, rect.h);
                try { a.setDisplayMethod('PLAYER_DISPLAY_MODE_LETTER_BOX'); } catch (e1) { /* older models */ }
                a.setListener({
                    onbufferingstart: function () { ev.buffer(true, 0); },
                    onbufferingprogress: function (percent) { ev.buffer(true, percent); },
                    onbufferingcomplete: function () { ev.buffer(false, 100); },
                    oncurrentplaytime: function (ms) { ev.time(ms); },
                    onstreamcompleted: function () { ev.end(); },
                    onerror: function (type) { ev.error(String(type)); },
                    onevent: function () { },
                    onsubtitlechange: function (duration, text) { ev.subtitle(text, parseInt(duration, 10) || 3000); },
                    ondrmevent: function () { }
                });
                try { a.setSilentSubtitle(true); } catch (e2) { /* older models */ }

                a.prepareAsync(function () {
                    var start = function () {
                        if (!ev.live()) { return; } // stopped or replaced while it was preparing
                        try {
                            a.play();
                            platform.setScreenSaver(false);
                            ev.ready();
                        } catch (e) {
                            ev.error(errText(e));
                        }
                    };
                    if (!ev.live()) { return; }
                    if (startMs > 0) {
                        try { a.seekTo(startMs, start, start); } catch (e3) { start(); }
                    } else {
                        start();
                    }
                }, function (e) {
                    ev.error(errText(e));
                });
            } catch (e) {
                ev.error(errText(e));
            }
        },

        stop: function () {
            try { av().stop(); } catch (e1) { /* ignore */ }
            try { av().close(); } catch (e2) { /* ignore */ }
            QP.platforms.current().setScreenSaver(true);
        },

        play: function () { av().play(); },
        pause: function () { av().pause(); },
        seekTo: function (ms) { av().seekTo(ms, function () { }, function () { }); },
        getDuration: function () { return av().getDuration() || 0; },
        setRect: function (rect) { av().setDisplayRect(rect.x, rect.y, rect.w, rect.h); },

        // AVPlay has no mode that cuts the edges
        getAspects: function () { return ['fit', 'stretch']; },

        setAspect: function (mode) {
            av().setDisplayMethod(mode === 'stretch' ? 'PLAYER_DISPLAY_MODE_FULL_SCREEN' : 'PLAYER_DISPLAY_MODE_LETTER_BOX');
            return true;
        },

        getTracks: function () {
            var out = { audio: [], text: [] }, list = av().getTotalTrackInfo() || [], current, cur = {}, i, t, info, track;
            try {
                current = av().getCurrentStreamInfo() || [];
                for (i = 0; i < current.length; i++) { cur[current[i].type] = current[i].index; }
            } catch (e1) { /* ignore */ }
            for (i = 0; i < list.length; i++) {
                t = list[i];
                info = {};
                try { info = JSON.parse(t.extra_info) || {}; } catch (e2) { /* ignore */ }
                track = { index: t.index, lang: info.language || info.track_lang || '', codec: info.fourCC || '', channels: info.channels || 0 };
                if (t.type === 'AUDIO') {
                    track.current = cur.AUDIO === t.index;
                    out.audio.push(track);
                } else if (t.type === 'TEXT') {
                    out.text.push(track);
                }
            }
            return out;
        },

        setAudio: function (index) {
            av().setSelectTrack('AUDIO', index);
            return true;
        },

        setSubtitle: function (index) {
            if (index < 0) {
                av().setSilentSubtitle(true);
            } else {
                av().setSelectTrack('TEXT', index);
                av().setSilentSubtitle(false);
            }
            return true;
        },

        suspend: function () { av().suspend(); },
        restore: function () { av().restore(); }
    });

    // ---------------------------------------------------------------- USB stick
    // NEVER RUN ON A TV: written from Tizen's documentation (filesystem API of Tizen 2.3, kept by later versions).
    // The first stick that is plugged in, as a directory. mode: 'r' or 'rw'.
    function usbRoot(mode, cb) {
        var fs = window.tizen && window.tizen.filesystem;
        if (!fs) { return cb('nostick'); }
        try {
            fs.listStorages(function (list) {
                var i;
                for (i = 0; i < list.length; i++) {
                    if (list[i].type === 'EXTERNAL' && list[i].state === 'MOUNTED') {
                        return fs.resolve(list[i].label, function (dir) { cb(null, dir); }, function (e) { cb(errText(e)); }, mode);
                    }
                }
                cb('nostick');
            }, function (e) { cb(errText(e)); });
        } catch (e) {
            cb(errText(e));
        }
    }

    var Usb = {
        save: function (name, text, cb) {
            usbRoot('rw', function (err, dir) {
                var old;
                function write() {
                    try {
                        dir.createFile(name).openStream('w', function (stream) {
                            try {
                                stream.write(text);
                                stream.close();
                                cb(null);
                            } catch (e) {
                                cb(errText(e));
                            }
                        }, function (e) { cb(errText(e)); }, 'UTF-8');
                    } catch (e) {
                        cb(errText(e));
                    }
                }
                if (err) { return cb(err); }
                try { old = dir.resolve(name); } catch (e1) { return write(); } // no such file yet
                try { dir.deleteFile(old.fullPath, write, function (e) { cb(errText(e)); }); } catch (e2) { cb(errText(e2)); }
            });
        },

        load: function (name, cb) {
            usbRoot('r', function (err, dir) {
                var file;
                if (err) { return cb(err); }
                try { file = dir.resolve(name); } catch (e1) { return cb('nofile'); }
                try {
                    file.readAsText(function (text) { cb(null, text); }, function (e) { cb(errText(e)); }, 'UTF-8');
                } catch (e2) {
                    cb(errText(e2));
                }
            });
        }
    };

    // ---------------------------------------------------------------- platform
    // Keys the TV only sends to an application that asked for them
    var REGISTERED = ['MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop', 'MediaRewind', 'MediaFastForward',
        'MediaTrackPrevious', 'MediaTrackNext', 'ChannelUp', 'ChannelDown', 'ColorF0Red', 'ColorF1Green', 'ColorF2Yellow',
        'ColorF3Blue', 'Info', 'Tools', 'PreviousChannel', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

    var Tizen = QP.inherit(QP.Platform, {
        name: 'tizen',
        usb: Usb,

        keys: {
            10009: 'BACK', 10252: 'PLAYPAUSE', 415: 'PLAY', 19: 'PAUSE', 413: 'STOP', 412: 'RW', 417: 'FF',
            427: 'CHUP', 428: 'CHDOWN', 10232: 'PREV', 10233: 'NEXT',
            403: 'RED', 404: 'GREEN', 405: 'YELLOW', 406: 'BLUE', 457: 'INFO', 10135: 'TOOLS',
            10190: 'LAST', 65376: 'IME_DONE', 65385: 'IME_CANCEL'
        },

        init: function () {
            var i;
            document.documentElement.className += ' tizen';
            // Tizen 2.x (2015-2016) plays through the <object> element of the page; later versions do not use it
            if (/Tizen 2\./.test(String(window.navigator.userAgent || ''))) { document.documentElement.className += ' tizen-old'; }
            for (i = 0; i < REGISTERED.length; i++) {
                try { window.tizen.tvinputdevice.registerKey(REGISTERED[i]); } catch (e) { /* key absent from this remote */ }
            }
        },

        exit: function () {
            try {
                window.tizen.application.getCurrentApplication().exit();
                return true;
            } catch (e) {
                return false;
            }
        },

        deviceInfo: function () {
            var parts = [];
            try { parts.push(QP.t('info.model') + ' ' + window.webapis.productinfo.getRealModel()); } catch (e1) { /* ignore */ }
            try { parts.push('Firmware ' + window.webapis.productinfo.getFirmware()); } catch (e2) { /* ignore */ }
            try { parts.push('Tizen ' + window.tizen.systeminfo.getCapability('http://tizen.org/feature/platform.version')); } catch (e3) { /* ignore */ }
            try { parts.push('DUID ' + window.webapis.productinfo.getDuid()); } catch (e4) { /* ignore */ }
            return parts;
        },

        setScreenSaver: function (on) {
            try {
                var state = window.webapis.appcommon.AppCommonScreenSaverState;
                window.webapis.appcommon.setScreenSaver(on ? state.SCREEN_SAVER_ON : state.SCREEN_SAVER_OFF);
            } catch (e) { /* older models */ }
        },

        // No AVPlay (a Tizen emulator without it): <video>. 'qplay' comes last: one more way to try, never
        // the one a TV starts with (it reads the stream in JavaScript, AVPlay zaps faster).
        engines: function () {
            var list = av() ? ['native', 'html'] : ['html'];
            if (QP.HlsEngine.supported()) { list.push('qplay'); }
            return list;
        },

        // AVPlay only: the HTML5 player of the TV keeps its own buffer
        canBuffer: function () { return !!av(); },

        createEngine: function (id) {
            if (id === 'qplay') { return new QP.HlsEngine(); }
            return av() && id !== 'html' ? new AvPlayEngine() : new QP.HtmlVideoEngine();
        }
    });

    Tizen.detect = function () { return !!window.tizen; };

    QP.platforms.register(Tizen);
})();
