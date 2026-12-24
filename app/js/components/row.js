// Component: a line of a list. Icon, text, and a value on the right: categories, settings, seasons, playlists.
// It fills the cell of a virtual grid, whatever the height of that cell.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Icon = QP.icon;

    // Row({ icon, label, value, count, sub, after, dim }) -> html
    //   label  the text of the line
    //   value  a text on the right, up to half of the line (a setting and its state)
    //   count  a short text on the right (how many entries a category holds)
    //   sub    html of a second, smaller line under the label
    //   after  html put on the right of the line (a button)
    //   dim    a line that is not an entry like the others (search, sort order)
    function Row(r) {
        var right = r.value !== undefined ? ' vh' : (r.count !== undefined || r.after ? ' vs' : '');
        var value = r.value !== undefined ? r.value : r.count;
        return '<div class="row' + (r.icon ? '' : ' noic') + (r.sub ? ' two' : '') + right + (r.dim ? ' dim' : '') + '">' +
            (r.icon ? Icon(r.icon, 36) : '') +
            '<span class="row-l">' + U.esc(r.label) + '</span>' +
            (r.sub ? '<span class="row-s">' + r.sub + '</span>' : '') +
            (value !== undefined && value !== '' ? '<span class="row-v">' + U.esc(value) + '</span>' : '') +
            (r.after || '') + '</div>';
    }

    QP.ui = QP.ui || {};
    QP.ui.Row = Row;
})();
