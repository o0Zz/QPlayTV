// Screen: a movie. Poster, facts, plot, and the buttons to play it or keep it as a favourite.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Api = QP.api, Resume = QP.resume, T = QP.t, Icon = QP.icon, K = QP.KEY, UI = QP.ui;
    var $ = U.byId;
    var screens = UI.screens, go = UI.go, back = UI.back, topScreen = UI.topScreen, setImg = UI.setImg;

    var D = { item: null, btns: [], idx: 0, ext: '' };

    // Buttons: play (or resume and start again), then the favourite heart
    function detailButtons() {
        var r = Resume.get('vod', D.item.id), html = '', i, b, fav = QP.favs.has('vod', D.item.id);
        D.btns = r && r.t > 30 ? [{ label: T('detail.resume', U.fmtTime(r.t)), start: r.t * 1000, icon: 'play' }, { label: T('detail.start'), start: 0, icon: 'replay' }] : [{ label: T('detail.play'), start: 0, icon: 'play' }];
        D.btns.push({ fav: true, label: T(fav ? 'detail.fav.on' : 'detail.fav.off'), icon: fav ? 'fav' : 'favoff' });
        D.idx = Math.min(D.idx, D.btns.length - 1);
        for (i = 0; i < D.btns.length; i++) {
            b = D.btns[i];
            html += '<span class="btn' + (i === 0 ? ' main' : '') + (b.fav ? ' heart' + (fav ? ' on' : '') : '') + (i === D.idx ? ' focus' : '') + '">' + Icon(b.icon, 34) + U.esc(b.label) + '</span>';
        }
        $('d-btns').innerHTML = html;
        // How far the film was watched
        $('d-prog').className = r && r.t > 30 && r.d > 0 ? 'on' : '';
        $('d-progfill').className = 'w' + (r && r.d > 0 ? Math.max(0, Math.min(100, Math.round(r.t * 100 / r.d))) : 0);
    }

    // Five stars for a mark out of ten, the mark itself, then year, duration and genre
    function detailMeta(info) {
        var html = '', half = Math.round(info.rating), i, min;
        if (info.rating > 0) {
            html += '<span class="d-stars">';
            for (i = 1; i <= 5; i++) { html += Icon(half >= i * 2 ? 'star' : (half >= i * 2 - 1 ? 'starhalf' : 'staroff'), 36); }
            html += '</span><span class="d-rate">' + info.rating.toFixed(1) + '</span>';
        }
        if (info.year) { html += '<span class="d-year">' + U.esc(info.year) + '</span>'; }
        if (info.duration > 0) {
            min = Math.round(info.duration / 60);
            html += '<span class="d-time">' + Icon('time', 30) + (min >= 60 ? Math.floor(min / 60) + ' h ' + U.pad2(min % 60) : min + ' min') + '</span>';
        }
        if (info.genre) { html += '<span class="d-genre">' + U.esc(info.genre) + '</span>'; }
        return html;
    }

    screens.detail = {
        el: $('s-detail'),
        enter: function (item) {
            D.item = item;
            D.idx = 0;
            D.ext = item.ext || 'mp4';
            $('d-title').innerHTML = U.esc(item.name);
            $('d-meta').innerHTML = detailMeta({ rating: item.rating || 0 });
            $('d-plot').innerHTML = '';
            $('d-cast').innerHTML = '';
            setImg('d-poster', item.icon);
            setImg('d-bg', '');
            detailButtons();
            Api.vodInfo(item.id, function (err, info) {
                if (err || D.item !== item || topScreen() !== screens.detail) { return; }
                if (info.ext) { D.ext = info.ext; }
                if (!info.rating) { info.rating = item.rating || 0; }
                $('d-meta').innerHTML = detailMeta(info);
                $('d-plot').innerHTML = U.esc(info.plot);
                $('d-cast').innerHTML = U.esc((info.director ? T('detail.by', info.director) : '') + (info.cast ? T('detail.with', info.cast) : ''));
                if (info.poster && info.poster !== item.icon) { setImg('d-poster', info.poster); }
                setImg('d-bg', info.backdrop);
            });
        },
        resume: function () { detailButtons(); },
        onKey: function (k) {
            var item = D.item;
            if (k === K.LEFT) {
                D.idx = Math.max(0, D.idx - 1);
                detailButtons();
            } else if (k === K.RIGHT) {
                D.idx = Math.min(D.btns.length - 1, D.idx + 1);
                detailButtons();
            } else if (k === K.ENTER && D.btns[D.idx].fav) {
                QP.favs.toggle({ kind: 'vod', id: item.id, name: item.name, icon: item.icon, rating: item.rating || 0, ext: D.ext });
                detailButtons();
            } else if (k === K.ENTER || k === K.PLAY || k === K.PLAYPAUSE) {
                go('player', { queue: [{ kind: 'vod', id: item.id, ext: D.ext, name: item.name, icon: item.icon }], index: 0, startMs: D.btns[D.btns[D.idx].fav ? 0 : D.idx].start });
            } else if (k === K.BACK) {
                back();
            }
            return true;
        }
    };
})();
