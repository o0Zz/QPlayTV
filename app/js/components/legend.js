// Component: the key legend. The one way to say what the keys do, on every screen: each key of the remote
// in a small frame, then its effect.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, T = QP.t, Icon = QP.icon;

    // Legend([['ok', 'k.open'], [['left', 'right'], 'p.k.seek'], [null, 'diag.busy']]) -> html
    // keys are 'ok', 'back', 'left', 'right', 'up', 'down'; no key gives a plain note.
    function Legend(items) {
        var html = '', i, j, keys;
        for (i = 0; i < items.length; i++) {
            keys = items[i][0] ? [].concat(items[i][0]) : [];
            // data-k: the key a click on this entry presses (pointer.js); with two keys, each one its own
            html += '<span class="kc"' + (keys.length === 1 ? ' data-k="' + keys[0] + '"' : '') + '>';
            for (j = 0; j < keys.length; j++) {
                html += '<span class="kk" data-k="' + keys[j] + '">' + (keys[j] === 'ok' ? 'OK' : Icon(keys[j], 34)) + '</span>';
            }
            html += '<span class="kl">' + U.esc(T(items[i][1])) + '</span></span>';
        }
        return html;
    }

    QP.ui = QP.ui || {};
    QP.ui.Legend = Legend;
})();
