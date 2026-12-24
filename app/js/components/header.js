// Component: the top of a screen. Icon and title on the left, the time on the right.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Icon = QP.icon;

    // Header(el, { icon, title, tone }): tone is the colour of the icon ('live', 'vod', 'series', 'settings')
    function Header(el, o) {
        el.className = 'hd t-' + (o.tone || 'settings');
        // .clk: QP.ui.clock keeps the time right, minute after minute
        el.innerHTML = '<div class="hd-t ell">' + Icon(o.icon, 44) + U.esc(o.title) + '</div>' +
            '<div class="hd-c clk">' + U.fmtClock(new Date()) + '</div>';
    }

    QP.ui = QP.ui || {};
    QP.ui.Header = Header;
})();
