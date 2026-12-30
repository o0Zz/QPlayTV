// QP.ui.ActionList: a list whose rows carry buttons on their right (edit, rename, delete).
// The cursor is on a row; RIGHT moves it to the buttons of that row, LEFT brings it back.
//   new ActionList(el, { cw, ch, h,                  size of a row and height of the list
//     row(item)      -> what Row() needs: { icon, label, sub }
//     actions(item)  -> [{ label or icon, danger, run(item) }], at most a text button then a round one
//     open(item)     OK on the row itself
//     busy()         true while the screen does not listen: a click then does nothing; optional })
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var K = QP.KEY, UI = QP.ui;

    function ActionList(el, o) {
        var self = this;
        this.el = el;
        this.o = o;
        this.col = 0; // 0: the row, n: its button number n
        el.classList.add('al');
        this.grid = new UI.VGrid(el, {
            cols: 1, cw: o.cw, ch: o.ch, h: o.h, render: function (item) { return self.render(item); },
            // A click on a button of a row runs it, a click elsewhere on the row opens the row
            onPick: function (i, was, e) {
                var button = UI.hit.cls(e.target, el, 'row-a');
                if (o.busy && o.busy()) { return; }
                self.setCol(button ? (button.classList.contains('a2') ? 2 : 1) : 0);
                self.key(K.ENTER);
            },
            onWheel: function (direction) { if (!o.busy || !o.busy()) { self.key(UI.wheelKey(direction)); } }
        });
    }

    ActionList.prototype.render = function (item) {
        var row = this.o.row(item), acts = this.o.actions(item), html = '', i, a;
        for (i = 0; i < acts.length; i++) {
            a = acts[i];
            html += UI.Button({ icon: a.icon, label: a.label, cls: 'row-a a' + (i + 1) + (a.label ? ' text' : ' round') + (a.danger ? ' danger' : '') });
        }
        row.after = html;
        return UI.Row(row);
    };

    ActionList.prototype.setCol = function (col) {
        var list = this.el.classList;
        list.remove('c' + this.col);
        this.col = col;
        if (col) { list.add('c' + col); }
    };

    ActionList.prototype.set = function (items, index) {
        this.setCol(0);
        this.grid.setItems(items, index);
        this.grid.setFocused(true);
    };

    ActionList.prototype.current = function () { return this.grid.current(); };

    // Returns true when the key was for the list
    ActionList.prototype.key = function (k) {
        var item = this.current(), acts = item ? this.o.actions(item) : [];
        if (k === K.UP || k === K.DOWN) {
            this.setCol(0);
            this.grid.move(0, k === K.UP ? -1 : 1);
        } else if (k === K.RIGHT) {
            this.setCol(Math.min(this.col + 1, acts.length));
        } else if (k === K.LEFT) {
            this.setCol(Math.max(this.col - 1, 0));
        } else if (k === K.ENTER && item) {
            if (this.col) { acts[this.col - 1].run(item); } else { this.o.open(item); }
        } else {
            return false;
        }
        return true;
    };

    UI.ActionList = ActionList;
})();
