// Playback, as the screens see it. The decoding itself is done by the platform's engine
// (platform/tizen.js: Samsung AVPlay, platform/engine-html.js: <video>). This file holds what is the same
// everywhere: one stream at a time, callbacks of a replaced stream ignored, pause state, track names.
var OZ = window.OZ || {};

OZ.player = (function () {
    'use strict';

    var P = {};
    var cb = {};
    var gen = 0;          // incremented at every open / stop: events of a previous stream are ignored
    var engine = null;
    var active = false;   // a stream is open
    var paused = false;
    var FULL = { x: 0, y: 0, w: 1920, h: 1080 };

    // Track language code -> key of its name in i18n.js
    var LANG = { fr: 'fr', fra: 'fr', fre: 'fr', en: 'en', eng: 'en', es: 'es', spa: 'es', de: 'de', deu: 'de', ger: 'de', it: 'it', ita: 'it', pt: 'pt', por: 'pt', ja: 'ja', jpn: 'ja', ar: 'ar', ara: 'ar', nl: 'nl', nld: 'nl', dut: 'nl' };

    function eng() {
        if (!engine) { engine = OZ.platforms.current().createEngine(); }
        return engine;
    }

    // The events of one stream: they reach the screen only while that stream is the current one
    function events(g) {
        function fire(name, a, b) {
            if (g === gen && cb[name]) { cb[name](a, b); }
        }
        return {
            live: function () { return g === gen; },
            ready: function () { fire('onReady'); },
            time: function (ms) { fire('onTime', ms); },
            buffer: function (on, percent) { fire('onBuffer', on, percent); },
            end: function () { fire('onEnd'); },
            error: function (text) { fire('onError', text); },
            subtitle: function (text, ms) { fire('onSubtitle', text, ms); },
            paused: function () { if (g === gen) { paused = true; } }
        };
    }

    // Runs one engine call. A device that throws must not break the screen.
    function call(name, a, fallback) {
        if (!active) { return fallback; }
        try { return eng()[name](a); } catch (e) { return fallback; }
    }

    // o: startMs, rect {x, y, w, h} (full screen when absent),
    //    onReady(), onTime(ms), onBuffer(active, percent), onEnd(), onError(text), onSubtitle(text, durationMs)
    P.open = function (url, o) {
        var ev;
        P.stop();
        cb = o || {};
        paused = false;
        gen++;
        active = true;
        ev = events(gen);
        try {
            eng().open(url, cb.startMs || 0, cb.rect || FULL, ev);
        } catch (e) {
            ev.error((e && (e.name || e.message)) || String(e));
        }
    };

    P.stop = function () {
        gen++;
        cb = {};
        call('stop');
        active = false;
        paused = false;
    };

    // Moves the picture of the stream that is playing (preview window <-> full screen) without reopening it
    P.setRect = function (r) { call('setRect', r || FULL); };

    // Hands the stream that is playing to another screen: same stream, new callbacks
    P.setCallbacks = function (o) { cb = o || {}; };

    P.isPaused = function () { return paused; };

    P.play = function () {
        call('play');
        paused = false;
    };

    P.pause = function () {
        call('pause');
        paused = true;
    };

    P.toggle = function () {
        if (paused) { P.play(); } else { P.pause(); }
    };

    P.seekTo = function (ms) { call('seekTo', ms); };

    P.getDuration = function () { return call('getDuration', undefined, 0) || 0; };

    function trackLabel(track, fallback) {
        var lang = String(track.lang || '').toLowerCase();
        var label = LANG.hasOwnProperty(lang) ? OZ.t('l.' + LANG[lang]) : (lang === 'und' ? '' : lang.toUpperCase());
        var extra = [];
        if (track.codec) { extra.push(String(track.codec).toUpperCase()); }
        if (track.channels) { extra.push(OZ.t('p.channels', track.channels)); }
        if (!label) { label = fallback; }
        return extra.length ? label + ' (' + extra.join(', ') + ')' : label;
    }

    // { audio: [{index, label, current}], text: [{index, label}] }
    P.getTracks = function () {
        var raw = call('getTracks', undefined, null) || { audio: [], text: [] }, out = { audio: [], text: [] }, i;
        for (i = 0; i < raw.audio.length; i++) {
            out.audio.push({ index: raw.audio[i].index, label: trackLabel(raw.audio[i], OZ.t('p.track', i + 1)), current: !!raw.audio[i].current });
        }
        for (i = 0; i < raw.text.length; i++) {
            out.text.push({ index: raw.text[i].index, label: trackLabel(raw.text[i], OZ.t('p.track', i + 1)) });
        }
        return out;
    };

    P.setAudio = function (index) { return !!call('setAudio', index, false); };

    // index -1: subtitles off
    P.setSubtitle = function (index) { return !!call('setSubtitle', index, false); };

    // The TV sends the application to the background (Home key, source change...) and back
    P.suspend = function () { call('suspend'); };

    P.restore = function () { call('restore'); };

    return P;
})();
