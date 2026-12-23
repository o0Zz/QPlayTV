// Opening a playlist: the one place that makes a playlist the current one. Exposed as QP.session.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Api = QP.api, Store = QP.store, Resume = QP.resume, Playlists = QP.playlists, T = QP.t, UI = QP.ui;

    var opening = null; // what was active before the attempt in progress

    function cancel() {
        if (!opening) { return; }
        Api.account = opening.account;
        Api.cache = opening.cache;
        Api.m3u = opening.m3u;
        Api.info = opening.info;
        opening = null;
    }

    // Checks the playlist then shows the home screen. A failure leaves the previous playlist active.
    // onStep(text): what the connection is doing, shown while a new playlist is added. A new playlist
    // also loads its categories, so that a server which answers badly shows at once.
    function open(playlist, isNew, onError, onDone, onStep) {
        var steps;
        opening = { account: Api.account, cache: Api.cache, m3u: Api.m3u, info: Api.info };
        Api.setAccount(playlist);
        steps = Api.steps(false);
        if (!isNew) { steps = [steps[0]]; }
        Api.runSteps(steps, function () { return Api.account === playlist; }, function (i) {
            if (onStep && steps[i].state === 'run') { onStep(T('step.' + steps[i].key) + '…'); }
        }, function () {
            var err = steps[0].err;
            if (err) {
                cancel();
                return onError(T('step.' + steps[0].key) + ' : ' + U.errMsg(err) + ' (' + U.errDetail(err) + ')');
            }
            opening = null;
            if (isNew) { Playlists.add(playlist); }
            if (Api.info) { // kept with the playlist: the choice screen shows it without connecting
                playlist.exp = Api.info.exp;
                Playlists.update(playlist.id, { exp: Api.info.exp });
            }
            Resume.setScope(playlist.id);
            QP.favs.setScope(playlist.id);
            Store.set('playlist', playlist.id);
            UI.screens.browse.reset(); // what was kept of the other playlist
            UI.resetTo('home');
            if (onDone) { onDone(); }
        });
    }

    QP.session = { open: open, cancel: cancel };
})();
