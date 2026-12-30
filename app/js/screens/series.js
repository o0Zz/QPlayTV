// Screen: a series. One button to go on where the user stopped, then the seasons on the left and the
// episodes of the current season on the right.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Api = QP.api, Resume = QP.resume, T = QP.t, Icon = QP.icon, K = QP.KEY, UI = QP.ui;
    var $ = U.byId;
    var screens = UI.screens, go = UI.go, back = UI.back, topScreen = UI.topScreen, VGrid = UI.VGrid, setImg = UI.setImg, resumeBar = UI.resumeBar, Row = UI.Row, Bar = UI.Bar;

    var S = { item: null, info: null, zone: 'seasons', built: false, seasons: null, episodes: null, bar: null, timer: null };

    function renderSeason(s) { return Row({ label: T('series.season', s.num) }); }

    function renderEpisode(e) {
        return '<div class="ep"><span class="ep-n">E' + U.pad2(e.num) + '</span><span class="ep-t">' + U.esc(e.title || T('series.episode', e.num)) + '</span>' +
            '<span class="ep-d">' + (e.duration ? Math.round(e.duration / 60) + ' min' : '') + '</span>' +
            (QP.watched.has('series', e.id) ? '<span class="ep-w">' + Icon('check', 30) + '</span>' : '') + resumeBar('series', e.id, 'ep-bar') + '</div>';
    }

    function seriesZone(zone) {
        S.zone = zone;
        S.bar.setFocused(zone === 'btn');
        S.seasons.setFocused(zone === 'seasons');
        S.episodes.setFocused(zone === 'episodes');
    }

    function seriesShowEpisodes(index) {
        var season = S.seasons.current();
        S.episodes.setItems(season ? season.episodes : [], index || 0);
    }

    function epName(si, ei) {
        var season = S.info.seasons[si];
        return 'S' + season.num + ' E' + U.pad2(season.episodes[ei].num);
    }

    // The episode to go on with: the one left in progress last; else the one after the last watched; else
    // the first. Reads what the device already holds: no request.
    function seriesNext() {
        var seasons = S.info ? S.info.seasons : [], si, ei, e, r, first = null, resume = null, after = null, pending = false;
        for (si = 0; si < seasons.length; si++) {
            for (ei = 0; ei < seasons[si].episodes.length; ei++) {
                e = seasons[si].episodes[ei];
                if (!first) { first = { s: si, e: ei, key: 'series.play' }; }
                r = Resume.get('series', e.id);
                if (r && r.t > 30 && (!resume || r.ts > resume.ts)) { resume = { s: si, e: ei, key: 'series.resume', ts: r.ts }; }
                if (QP.watched.has('series', e.id)) {
                    pending = true;
                    after = null;
                } else if (pending) {
                    pending = false;
                    after = { s: si, e: ei, key: 'series.next' };
                }
            }
        }
        return resume || after || first;
    }

    function seriesButton() {
        var next = seriesNext();
        S.bar.set(next ? [{ label: T(next.key, epName(next.s, next.e)), icon: 'play', cls: 'main', next: next }] : []);
        return next;
    }

    // The lists go to an episode: the cursor is on it when the user comes back from the player
    function seriesGoTo(si, ei) {
        S.seasons.index = si;
        S.seasons.update();
        seriesShowEpisodes(ei);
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

    // The wheel over a list: the cursor goes to that list, then up or down
    function wheel(zone) {
        return function (direction) {
            seriesZone(zone);
            screens.series.onKey(UI.wheelKey(direction));
        };
    }

    screens.series = {
        el: $('s-series'),
        enter: function (item) {
            if (!S.built) {
                S.built = true;
                // A pointer: a click on a season shows its episodes, a click on an episode plays it
                S.seasons = new VGrid($('se-seasons'), { cols: 1, cw: 290, ch: 74, h: 814, render: renderSeason, onWheel: wheel('seasons'),
                    onPick: function (i, was) {
                        seriesZone('seasons');
                        if (!was) { seriesShowEpisodes(); }
                    } });
                S.episodes = new VGrid($('se-episodes'), { cols: 1, cw: 1060, ch: 90, h: 810, render: renderEpisode, onWheel: wheel('episodes'),
                    onPick: function () {
                        seriesZone('episodes');
                        seriesPlay();
                    } });
                S.bar = new Bar($('se-btns'), { onPick: function () {
                    seriesZone('btn');
                    screens.series.onKey(K.ENTER);
                } });
            }
            S.item = item;
            S.info = null;
            S.seasons.setItems([]);
            S.episodes.setItems([]);
            S.bar.set([]);
            seriesZone('seasons');
            $('se-title').innerHTML = U.esc(item.name);
            $('se-meta').innerHTML = U.esc([item.rating > 0 ? '★ ' + item.rating.toFixed(1) : '', item.age ? item.age + '+' : '', item.year && item.year !== '1970' ? item.year : '', item.genre].filter(function (x) { return !!x; }).join('  ·  '));
            $('se-plot').innerHTML = U.esc(item.plot);
            $('se-msg').innerHTML = U.esc(T('loading'));
            setImg('se-poster', item.icon);
            Api.seriesInfo(item.id, function (err, info) {
                var next;
                if (S.item !== item || topScreen() !== screens.series) { return; }
                if (err) {
                    $('se-msg').innerHTML = U.esc(U.errMsg(err));
                    return;
                }
                S.info = info;
                $('se-msg').innerHTML = info.seasons.length ? '' : U.esc(T('series.none'));
                if (info.plot) { $('se-plot').innerHTML = U.esc(info.plot); }
                next = seriesButton();
                S.seasons.setItems(info.seasons, next ? next.s : 0);
                seriesShowEpisodes(next ? next.e : 0);
                if (next) { seriesZone('btn'); }
            });
        },
        resume: function () { // back from the player: marks, positions and the button follow what was watched
            S.episodes.redraw();
            if (S.info) { seriesButton(); }
        },
        leave: function () { clearTimeout(S.timer); },
        onKey: function (k) {
            var btn;
            if (k === K.BACK) {
                back();
                return true;
            }
            if (S.zone === 'btn') {
                btn = S.bar.current();
                if (k === K.DOWN) {
                    seriesZone(S.seasons.items.length > 1 ? 'seasons' : 'episodes');
                } else if (btn && (k === K.ENTER || k === K.PLAY || k === K.PLAYPAUSE)) {
                    seriesGoTo(btn.next.s, btn.next.e);
                    seriesPlay();
                }
                return true;
            }
            if (S.zone === 'seasons') {
                if (k === K.UP || k === K.DOWN) {
                    if (S.seasons.move(0, k === K.UP ? -1 : 1)) { seriesShowEpisodes(); } else if (k === K.UP && S.bar.items.length) { seriesZone('btn'); }
                } else if ((k === K.RIGHT || k === K.ENTER) && S.episodes.items.length) {
                    seriesZone('episodes');
                }
                return true;
            }
            if (k === K.UP) {
                if (!S.episodes.move(0, -1) && S.bar.items.length) { seriesZone('btn'); }
            } else if (k === K.DOWN) { S.episodes.move(0, 1); } else if (k === K.CHUP || k === K.CHDOWN) {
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
