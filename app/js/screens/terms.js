// Screen: terms and conditions. Short form of TERMS.md, which holds the full text. Keep the two in step.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, T = QP.t, K = QP.KEY, UI = QP.ui;
    var $ = U.byId;
    var screens = UI.screens, back = UI.back, Legend = UI.Legend, Header = UI.Header;

    screens.terms = {
        el: $('s-terms'),
        enter: function () {
            var html = '', i;
            for (i = 1; i <= 5; i++) {
                html += '<div class="tm-h">' + U.esc(T('terms.h' + i)) + '</div><div class="tm-p">' + U.esc(T('terms.p' + i)) + '</div>';
            }
            Header($('tm-head'), { icon: 'terms', title: T('set.terms') });
            $('tm-text').innerHTML = html;
            $('tm-hint').innerHTML = Legend([['back', 'k.back']]);
        },
        onKey: function (k) {
            if (k === K.BACK || k === K.ENTER) { back(); }
            return true;
        }
    };
})();
