// Component: the button, and the bar that holds a line of them and moves the cursor with LEFT and RIGHT.
// Every button of the application comes from here: same shape, same colours, same cursor.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Icon = QP.icon, K = QP.KEY;

    // Button({ icon, label, cls }, focused) -> html
    // cls: 'main' for the first choice of a screen, 'round' for an icon alone in a circle.
    function Button(b, focused) {
        return '<span class="btn' + (b.cls ? ' ' + b.cls : '') + (focused ? ' focus' : '') + '">' +
            (b.icon ? Icon(b.icon, 34) : '') + (b.label ? U.esc(b.label) : '') + '</span>';
    }

    // A line of choices in el, one of them under the cursor.
    // o.render(item, index, focused) -> html: something else than buttons (the tiles of the home screen)
    // o.onPick(index): a pointer clicked that choice, the cursor of the bar is on it
    function Bar(el, o) {
        var self = this;
        this.el = el;
        this.o = o || {};
        this.items = [];
        this.index = 0;
        this.focused = true;
        QP.ui.onClick(el, function (e) {
            var i = QP.ui.hit.index(el, QP.ui.hit.child(el, e.target));
            if (i < 0 || !self.o.onPick) { return false; }
            self.set(self.items, i);
            self.o.onPick(self.index);
            return true;
        });
    }

    Bar.prototype.set = function (items, index) {
        this.items = items || [];
        if (index !== undefined) { this.index = index; }
        this.index = Math.max(0, Math.min(this.index, this.items.length - 1));
        this.draw();
    };

    Bar.prototype.draw = function () {
        var html = '', i, on;
        for (i = 0; i < this.items.length; i++) {
            on = this.focused && i === this.index;
            html += this.o.render ? this.o.render(this.items[i], i, on) : Button(this.items[i], on);
        }
        this.el.innerHTML = html;
    };

    // The cursor leaves the bar or comes back: its place is kept
    Bar.prototype.setFocused = function (focused) {
        if (this.focused === focused) { return; }
        this.focused = focused;
        this.draw();
    };

    // LEFT and RIGHT move the cursor. Returns false for any other key: the screen decides.
    Bar.prototype.key = function (k) {
        if (k !== K.LEFT && k !== K.RIGHT) { return false; }
        this.set(this.items, this.index + (k === K.LEFT ? -1 : 1));
        return true;
    };

    Bar.prototype.current = function () { return this.items[this.index] || null; };

    QP.ui = QP.ui || {};
    QP.ui.Button = Button;
    QP.ui.Bar = Bar;
})();
