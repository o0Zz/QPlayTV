// Screen: a series. Seasons on the left, episodes of the current season on the right.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Api = QP.api, Resume = QP.resume, T = QP.t, K = QP.KEY, UI = QP.ui;
    var $ = U.byId;
    var screens = UI.screens, go = UI.go, back = UI.back, topScreen = UI.topScreen, VGrid = UI.VGrid, setImg = UI.setImg, resumeBar = UI.resumeBar;

    var S = { item: null, info: null, zone: 'seasons', built: false, seasons: null, episodes: null, timer: null };

    function renderSeason(s) { return '<div class="sea">' + U.esc(T('series.season', s.num)) + '</div>'; }

    function renderEpisode(e) {
        return '<div class="ep"><span class="ep-n">E' + U.pad2(e.num) + '</span><span class="ep-t">' + U.esc(e.title || T('series.episode', e.num)) + '</span>' +
            '<span class="ep-d">' + (e.duration ? Math.round(e.duration / 60) + ' min' : '') + '</span>' + resumeBar('series', e.id, 'ep-bar') + '</div>';
    }

    function seriesZone(zone) {
        S.zone = zone;
        S.seasons.setFocused(zone === 'seasons');
        S.episodes.setFocused(zone === 'episodes');
    }

    function seriesShowEpisodes() {
        var season = S.seasons.current();
        S.episodes.setItems(season ? season.episodes : [], 0);
    }

    function seriesPlay() {
        var season = S.seasons.current(), queue, r, episode = S.episodes.current();
        if (!season || !episode) { return; }
        queue = season.episodes.map(function (e) {
            return { kind: 'series', id: e.id, ext: e.ext, name: S.item.name, sub: 'S' + season.num + ' E' + U.pad2(e.num) + (e.title ? ' · ' + e.title : ''), icon: S.item.icon };
        });
        r = Resume.get('series', episode.id);
        go('player', { queue: queue, index: S.episodes.index, startMs: r && r.t > 30 ? r.t * 1000 : 0 });
    }

    screens.series = {
        el: $('s-series'),
        enter: function (item) {
            if (!S.built) {
                S.built = true;
                S.seasons = new VGrid($('se-seasons'), { cols: 1, cw: 290, ch: 74, h: 888, render: renderSeason });
                S.episodes = new VGrid($('se-episodes'), { cols: 1, cw: 1060, ch: 90, h: 900, render: renderEpisode });
            }
            S.item = item;
            S.info = null;
            S.seasons.setItems([]);
            S.episodes.setItems([]);
            seriesZone('seasons');
            $('se-title').innerHTML = U.esc(item.name);
            $('se-meta').innerHTML = U.esc([item.rating > 0 ? '★ ' + item.rating.toFixed(1) : '', item.year && item.year !== '1970' ? item.year : '', item.genre].filter(function (x) { return !!x; }).join('  ·  '));
            $('se-plot').innerHTML = U.esc(item.plot);
            $('se-msg').innerHTML = U.esc(T('loading'));
            setImg('se-poster', item.icon);
            Api.seriesInfo(item.id, function (err, info) {
                if (S.item !== item || topScreen() !== screens.series) { return; }
                if (err) {
                    $('se-msg').innerHTML = U.esc(U.errMsg(err));
                    return;
                }
                S.info = info;
                $('se-msg').innerHTML = info.seasons.length ? '' : U.esc(T('series.none'));
                if (info.plot) { $('se-plot').innerHTML = U.esc(info.plot); }
                S.seasons.setItems(info.seasons, 0);
                seriesShowEpisodes();
                if (info.seasons.length === 1) { seriesZone('episodes'); }
            });
        },
        resume: function () { S.episodes.redraw(); },
        leave: function () { clearTimeout(S.timer); },
        onKey: function (k) {
            if (k === K.BACK) {
                back();
                return true;
            }
            if (S.zone === 'seasons') {
                if (k === K.UP || k === K.DOWN) {
                    if (S.seasons.move(0, k === K.UP ? -1 : 1)) { seriesShowEpisodes(); }
                } else if ((k === K.RIGHT || k === K.ENTER) && S.episodes.items.length) {
                    seriesZone('episodes');
                }
                return true;
            }
            if (k === K.UP) { S.episodes.move(0, -1); } else if (k === K.DOWN) { S.episodes.move(0, 1); } else if (k === K.CHUP || k === K.CHDOWN) {
                S.episodes.page(k === K.CHUP ? -1 : 1);
            } else if (k === K.LEFT) {
                seriesZone('seasons');
            } else if (k === K.ENTER || k === K.PLAY || k === K.PLAYPAUSE) {
                seriesPlay();
            }
            return true;
        }
    };
})();
