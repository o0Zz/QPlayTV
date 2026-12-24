// Component: a menu. A title, then choices one under the other, in groups; the choices in use carry a
// check mark. UP and DOWN move the cursor.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Icon = QP.icon, K = QP.KEY;

    function Menu(el) {
        this.el = el;
        this.title = '';
        this.items = [];
        this.index = 0;
    }

    // items: { label, on, head, icon }. head and icon open a group above the choice.
    Menu.prototype.set = function (title, items, index) {
        this.title = title;
        this.items = items || [];
        this.index = Math.max(0, Math.min(index || 0, this.items.length - 1));
        this.draw();
    };

    Menu.prototype.draw = function () {
        var html = '<div class="mn-t">' + U.esc(this.title) + '</div>', i, e;
        for (i = 0; i < this.items.length; i++) {
            e = this.items[i];
            if (e.head) { html += '<div class="mn-h">' + (e.icon ? Icon(e.icon, 30) : '') + U.esc(e.head) + '</div>'; }
            html += '<div class="mn-i' + (e.on ? ' on' : '') + (i === this.index ? ' focus' : '') + '">' +
                QP.ui.Row({ label: e.label, after: '<span class="mn-c">' + Icon('check', 30) + '</span>' }) + '</div>';
        }
        this.el.innerHTML = html;
        // A long menu follows the cursor
        e = this.el.querySelector('.focus');
        this.el.scrollTop = e ? Math.max(0, e.offsetTop - 480) : 0;
    };

    // UP and DOWN move the cursor. Returns false for any other key: the screen decides.
    Menu.prototype.key = function (k) {
        if (k !== K.UP && k !== K.DOWN) { return false; }
        this.index = Math.max(0, Math.min(this.items.length - 1, this.index + (k === K.UP ? -1 : 1)));
        this.draw();
        return true;
    };

    Menu.prototype.current = function () { return this.items[this.index] || null; };

    QP.ui = QP.ui || {};
    QP.ui.Menu = Menu;
})();
