// Player engine on the HTML5 <video> element: browsers on a PC, LG webOS.
// It plays what the device's <video> can decode. Audio tracks: only where the device fills video.audioTracks
// (LG does, desktop Chrome does not). No subtitles here.
(function () {
    'use strict';

    QP.HtmlVideoEngine = QP.inherit(QP.PlayerEngine, {
        el: function () {
            if (!this.video) { this.video = document.getElementById('html-player'); }
            return this.video;
        },

        // The events of the <video> element, whatever feeds it (an address, or a player that pushes the stream)
        listen: function (startMs, ev) {
            var video = this.el();
            video.onloadedmetadata = function () {
                var promise;
                if (startMs > 0) { try { video.currentTime = startMs / 1000; } catch (e) { /* ignore */ } }
                promise = video.play();
                if (promise && promise['catch']) { promise['catch'](function () { ev.paused(); }); }
                ev.ready();
            };
            video.ontimeupdate = function () { ev.time(Math.floor(video.currentTime * 1000)); };
            video.onended = function () { ev.end(); };
            video.onerror = function () { ev.error(QP.t('p.badformat')); };
            video.onwaiting = function () { ev.buffer(true, 0); };
            video.onplaying = function () { ev.buffer(false, 100); };
        },

        open: function (url, startMs, rect, ev) {
            var video = this.el();
            this.setRect(rect);
            video.style.display = 'block';
            this.listen(startMs, ev);
            video.src = url;
            video.load();
        },

        stop: function () {
            var video = this.el();
            video.onloadedmetadata = video.ontimeupdate = video.onended = video.onerror = video.onwaiting = video.onplaying = null;
            try { video.pause(); } catch (e1) { /* ignore */ }
            video.removeAttribute('src');
            try { video.load(); } catch (e2) { /* ignore */ }
            video.style.display = 'none';
        },

        play: function () { this.el().play(); },
        pause: function () { this.el().pause(); },
        seekTo: function (ms) { this.el().currentTime = ms / 1000; },

        getDuration: function () {
            var d = this.el().duration;
            return isFinite(d) ? Math.floor(d * 1000) : 0;
        },

        getTracks: function () {
            var out = { audio: [], text: [] }, list = this.el().audioTracks, i;
            for (i = 0; list && i < list.length; i++) {
                out.audio.push({ index: i, lang: list[i].language || '', codec: '', channels: 0, current: !!list[i].enabled });
            }
            return out;
        },

        setAudio: function (index) {
            var list = this.el().audioTracks, i;
            if (!list || !list[index]) { return false; }
            for (i = 0; i < list.length; i++) { list[i].enabled = i === index; }
            return true;
        },

        getAspects: function () { return ['fit', 'fill', 'stretch']; },

        setAspect: function (mode) {
            this.el().style.objectFit = mode === 'fill' ? 'cover' : (mode === 'stretch' ? 'fill' : 'contain');
            return true;
        },

        setRect: function (rect) {
            var s = this.el().style;
            s.left = rect.x + 'px';
            s.top = rect.y + 'px';
            s.width = rect.w + 'px';
            s.height = rect.h + 'px';
        }
    });
})();
