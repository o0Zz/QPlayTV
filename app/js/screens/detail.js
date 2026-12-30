// Screen: a movie. Poster, facts, plot, and the buttons to play it or keep it as a favourite.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Api = QP.api, Resume = QP.resume, T = QP.t, Icon = QP.icon, K = QP.KEY, UI = QP.ui;
    var $ = U.byId;
    var screens = UI.screens, go = UI.go, back = UI.back, topScreen = UI.topScreen, setImg = UI.setImg, Bar = UI.Bar;

    var D = { item: null, bar: null, ext: '', genre: '' };

    // Buttons: play (or resume and start again), then the favourite heart
    function detailButtons() {
        var r = Resume.get('vod', D.item.id), fav = QP.favs.has('vod', D.item.id), btns;
        btns = r && r.t > 30 ? [{ label: T('detail.resume', U.fmtTime(r.t)), start: r.t * 1000, icon: 'play', cls: 'main' }, { label: T('detail.start'), start: 0, icon: 'replay' }] : [{ label: T('detail.play'), start: 0, icon: 'play', cls: 'main' }];
        btns.push({ fav: true, label: T(fav ? 'detail.fav.on' : 'detail.fav.off'), icon: fav ? 'fav' : 'favoff', cls: 'heart' + (fav ? ' on' : '') });
        D.bar.set(btns);
        // How far the film was watched
        $('d-prog').className = r && r.t > 30 && r.d > 0 ? 'on' : '';
        $('d-progfill').className = 'w' + (r && r.d > 0 ? Math.max(0, Math.min(100, Math.round(r.t * 100 / r.d))) : 0);
    }

    // Five stars for a mark out of ten, the mark itself, then minimum age, year, duration and genre
    function detailMeta(info) {
        var html = '', half = Math.round(info.rating), i, min;
        if (info.rating > 0) {
            html += '<span class="d-stars">';
            for (i = 1; i <= 5; i++) { html += Icon(half >= i * 2 ? 'star' : (half >= i * 2 - 1 ? 'starhalf' : 'staroff'), 36); }
            html += '</span><span class="d-rate">' + info.rating.toFixed(1) + '</span>';
        }
        if (info.age) { html += '<span class="d-age">' + U.esc(info.age) + '+</span>'; }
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
            if (!D.bar) { D.bar = new Bar($('d-btns'), { onPick: function () { screens.detail.onKey(K.ENTER); } }); }
            D.item = item;
            D.bar.index = 0;
            D.ext = item.ext || 'mp4';
            D.genre = item.genre || '';
            $('d-title').innerHTML = U.esc(item.name);
            $('d-meta').innerHTML = detailMeta({ rating: item.rating || 0, age: item.age || '' });
            $('d-plot').innerHTML = '';
            $('d-cast').innerHTML = '';
            setImg('d-poster', item.icon);
            setImg('d-bg', '');
            detailButtons();
            Api.vodInfo(item.id, function (err, info) {
                if (err || D.item !== item || topScreen() !== screens.detail) { return; }
                if (info.ext) { D.ext = info.ext; }
                if (!D.genre) { D.genre = info.genre || ''; }
                if (!info.rating) { info.rating = item.rating || 0; }
                if (!info.age) { info.age = item.age || ''; }
                $('d-meta').innerHTML = detailMeta(info);
                $('d-plot').innerHTML = U.esc(info.plot);
                $('d-cast').innerHTML = U.esc((info.director ? T('detail.by', info.director) : '') + (info.cast ? T('detail.with', info.cast) : ''));
                if (info.poster && info.poster !== item.icon) { setImg('d-poster', info.poster); }
                setImg('d-bg', info.backdrop);
            });
        },
        resume: function () { detailButtons(); },
        onKey: function (k) {
            var item = D.item, btn = D.bar.current(), on;
            if (D.bar.key(k)) { return true; }
            if (k === K.ENTER && btn.fav) {
                on = QP.favs.toggle({ kind: 'vod', id: item.id, name: item.name, icon: item.icon, rating: item.rating || 0, age: item.age || '', ext: D.ext, cat: item.cat, genre: D.genre });
                QP.taste.note({ cat: item.cat, genre: D.genre }, on ? 3 : -3);
                detailButtons();
            } else if (k === K.ENTER || k === K.PLAY || k === K.PLAYPAUSE) {
                go('player', { queue: [{ kind: 'vod', id: item.id, ext: D.ext, name: item.name, icon: item.icon, cat: item.cat, genre: D.genre }], index: 0, startMs: (btn.fav ? D.bar.items[0] : btn).start });
            } else if (k === K.BACK) {
                back();
            }
            return true;
        }
    };
})();
