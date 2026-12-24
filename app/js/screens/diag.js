// Screen: connection test. Every step of a connection with its result, and the journal of the requests.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Api = QP.api, Playlists = QP.playlists, T = QP.t, K = QP.KEY, UI = QP.ui;
    var $ = U.byId;
    var screens = UI.screens, back = UI.back, Legend = UI.Legend, Header = UI.Header;

    // Every step of a connection, one line each, with its result, and the journal of the requests under it.
    var DG = { run: 0, steps: [], busy: false };

    function diagLine(step) {
        var res = '', cls = '';
        if (step.state === 'run') {
            res = T('diag.run');
        } else if (step.state === 'ok') {
            cls = 'ok';
            res = 'OK' + (step.count === null || step.count === undefined ? '' : ' · ' + T('diag.count', step.count)) + ' · ' + step.ms + ' ms';
        } else if (step.state === 'fail') {
            cls = 'bad';
            res = U.errMsg(step.err) + ' (' + U.errDetail(step.err) + ')';
        }
        return '<div class="dg-row ' + cls + '"><span class="dg-l">' + U.esc(T('step.' + step.key)) + '</span><span class="dg-r">' + U.esc(res) + '</span></div>';
    }

    function diagDraw() {
        var html = '', i, logs = QP.logs.slice(-9);
        for (i = 0; i < DG.steps.length; i++) { html += diagLine(DG.steps[i]); }
        $('dg-steps').innerHTML = html;
        html = '';
        for (i = 0; i < logs.length; i++) { html += '<div>' + U.esc(logs[i]) + '</div>'; }
        $('dg-log').innerHTML = html;
        $('dg-hint').innerHTML = Legend(DG.busy ? [[null, 'diag.busy'], ['back', 'k.giveup']] : [['ok', 'k.retest'], ['back', 'k.back']]);
    }

    function diagStart() {
        var id = ++DG.run;
        Api.clearCache(); // the test asks the server again, it does not read what is kept in memory
        DG.steps = Api.steps(true);
        DG.busy = true;
        Api.runSteps(DG.steps, function () { return DG.run === id; }, diagDraw, function () {
            DG.busy = false;
            diagDraw();
        });
    }

    screens.diag = {
        el: $('s-diag'),
        enter: function () {
            Header($('dg-head'), { icon: 'diag', title: T('diag.title') });
            $('dg-sub').innerHTML = U.esc(Playlists.label(Api.account) + ' · ' + (Api.account.type === 'm3u' ? T('diag.m3u') : T('diag.xtream')));
            diagStart();
        },
        leave: function () {
            DG.run++; // gives up the test in progress
            DG.busy = false;
        },
        onKey: function (k) {
            if (k === K.BACK) { back(); } else if (k === K.ENTER && !DG.busy) { diagStart(); }
            return true;
        }
    };
})();
