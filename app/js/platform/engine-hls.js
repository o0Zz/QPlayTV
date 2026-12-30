// Player engine "QPlay": the <video> element, fed by this application instead of the device for HLS streams
// (.m3u8). It reads the stream itself and pushes it to the element through Media Source Extensions, with the
// hls.js library (app/lib/). Where a browser on a PC has no HLS of its own, this is what plays live TV; on a
// TV it is one more way to try when the players of the device fail on a stream.
// Anything that is not HLS, or a device without Media Source Extensions: the <video> element alone, as
// engine-html.js does.
// The library is the only file of the application that is not its own code. It is loaded the first time a
// stream needs it: a device that never uses this player never pays for it.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models. NEVER RUN ON A TV.
(function () {
    'use strict';

    var Html = QP.HtmlVideoEngine.prototype;
    var LIB = 'lib/hls.light.min.js';
    var waiting = null; // callbacks of the streams that wait for the library; null: not asked yet, or answered

    // cb(true) once window.Hls is there, cb(false) when the device could not load or run the library
    function library(cb) {
        var script;
        if (window.Hls) { return cb(true); }
        if (waiting) { waiting.push(cb); return; }
        waiting = [cb];
        script = document.createElement('script');
        script.onload = script.onerror = function () {
            var list = waiting, i;
            waiting = null;
            for (i = 0; i < list.length; i++) { list[i](!!window.Hls); }
        };
        script.src = LIB;
        document.body.appendChild(script);
    }

    function isHls(url) { return /\.m3u8(\?|#|$)/i.test(url); }

    QP.HlsEngine = QP.inherit(QP.HtmlVideoEngine, {
        open: function (url, startMs, rect, ev) {
            var self = this, video = this.el(), turn;
            if (!isHls(url) || !QP.HlsEngine.supported()) { return Html.open.call(this, url, startMs, rect, ev); }
            turn = this.turn = (this.turn || 0) + 1;
            this.setRect(rect);
            video.style.display = 'block';
            ev.buffer(true, 0);
            library(function (ok) {
                var hls, recovered = false;
                if (turn !== self.turn || !ev.live()) { return; } // another stream was asked meanwhile
                if (!ok || !window.Hls.isSupported()) { return Html.open.call(self, url, startMs, rect, ev); }
                hls = self.hls = new window.Hls();
                self.listen(startMs, ev);
                hls.on(window.Hls.Events.ERROR, function (name, data) {
                    if (!data || !data.fatal || hls !== self.hls) { return; }
                    if (data.type === window.Hls.ErrorTypes.MEDIA_ERROR && !recovered) { // one try: a broken piece of stream
                        recovered = true;
                        return hls.recoverMediaError();
                    }
                    ev.error(data.type === window.Hls.ErrorTypes.MEDIA_ERROR ? QP.t('p.badformat') : String(data.details || data.type));
                });
                hls.loadSource(url);
                hls.attachMedia(video);
            });
        },

        stop: function () {
            this.turn = (this.turn || 0) + 1;
            if (this.hls) {
                try { this.hls.destroy(); } catch (e) { /* ignore */ }
                this.hls = null;
            }
            Html.stop.call(this);
        }
    });

    // Media Source Extensions: without them the library has nowhere to push the stream
    QP.HlsEngine.supported = function () { return !!(window.MediaSource || window.WebKitMediaSource || window.ManagedMediaSource); };
})();
