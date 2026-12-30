// Component: the virtual grid, behind every list and every grid of the application.
// Only the visible cells exist in the DOM: a category can hold thousands of entries and old TVs are slow.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    // o: cols, cw, ch (cell size), h (visible height), render(item, index) -> html
    // o.onPick(index, was, event): a pointer clicked that cell, the cursor of the grid is on it; was: it
    // already was. o.onWheel(direction): the wheel turned over the grid, -1 up, 1 down.
    function VGrid(el, o) {
        var self = this;
        QP.ui.onClick(el, function (e) {
            var cell = QP.ui.hit.cls(e.target, el, 'vg-cell'), i, was;
            if (!cell || !o.onPick) { return false; }
            i = +cell.getAttribute('data-i');
            was = i === self.index;
            self.index = i;
            self.update();
            o.onPick(i, was, e);
            return true;
        });
        QP.ui.onWheel(el, function (direction) { if (o.onWheel && self.items.length) { o.onWheel(direction); } });
        this.el = el;
        this.o = o;
        this.items = [];
        this.index = 0;
        this.scrollRow = 0;
        this.nodes = {};
        this.curNode = null;
        this.rows = Math.max(1, Math.floor(o.h / o.ch));
        el.classList.add('vg');
        el.style.width = (o.cols * o.cw) + 'px';
        el.style.height = o.h + 'px';
        this.inner = document.createElement('div');
        this.inner.className = 'vg-inner';
        el.appendChild(this.inner);
    }

    VGrid.prototype.setItems = function (items, index) {
        this.items = items || [];
        this.inner.innerHTML = '';
        this.nodes = {};
        this.curNode = null;
        this.scrollRow = 0;
        this.index = Math.max(0, Math.min(index || 0, this.items.length - 1));
        this.update();
    };

    VGrid.prototype.update = function () {
        var o = this.o, n = this.items.length, row = Math.floor(this.index / o.cols), i, k, node, first, last, y;
        if (row < this.scrollRow) { this.scrollRow = row; }
        if (row >= this.scrollRow + this.rows) { this.scrollRow = row - this.rows + 1; }

        first = Math.max(0, this.scrollRow - 1) * o.cols;
        last = Math.min(n, (this.scrollRow + this.rows + 1) * o.cols) - 1;

        for (k in this.nodes) {
            if (this.nodes.hasOwnProperty(k) && (+k < first || +k > last)) {
                this.inner.removeChild(this.nodes[k]);
                delete this.nodes[k];
            }
        }
        for (i = first; i <= last; i++) {
            if (!this.nodes[i]) {
                node = document.createElement('div');
                node.className = 'vg-cell';
                node.setAttribute('data-i', i);
                node.style.left = ((i % o.cols) * o.cw) + 'px';
                node.style.top = (Math.floor(i / o.cols) * o.ch) + 'px';
                node.style.width = o.cw + 'px';
                node.style.height = o.ch + 'px';
                node.innerHTML = o.render(this.items[i], i);
                this.inner.appendChild(node);
                this.nodes[i] = node;
            }
        }

        y = 'translate3d(0,' + (-this.scrollRow * o.ch) + 'px,0)';
        this.inner.style.webkitTransform = y;
        this.inner.style.transform = y;

        if (this.curNode) { this.curNode.classList.remove('cur'); }
        this.curNode = this.nodes[this.index] || null;
        if (this.curNode) { this.curNode.classList.add('cur'); }
    };

    // Re-renders the visible cells (their content depends on something that changed)
    VGrid.prototype.redraw = function () {
        var k;
        for (k in this.nodes) {
            if (this.nodes.hasOwnProperty(k)) { this.nodes[k].innerHTML = this.o.render(this.items[k], +k); }
        }
    };

    // Returns false when the move leaves the grid (the caller changes zone)
    VGrid.prototype.move = function (dx, dy) {
        var o = this.o, n = this.items.length, col, row, target;
        if (!n) { return false; }
        col = this.index % o.cols;
        row = Math.floor(this.index / o.cols);
        if (dx) {
            if (col + dx < 0 || col + dx >= o.cols || this.index + dx >= n) { return false; }
            this.index += dx;
        }
        if (dy) {
            target = this.index + dy * o.cols;
            if (target < 0) { return false; }
            if (target >= n) {
                if (Math.floor((n - 1) / o.cols) <= row) { return false; }
                target = n - 1;
            }
            this.index = target;
        }
        this.update();
        return true;
    };

    VGrid.prototype.page = function (dir) {
        var n = this.items.length;
        if (!n) { return; }
        this.index = Math.max(0, Math.min(n - 1, this.index + dir * this.rows * this.o.cols));
        this.update();
    };

    VGrid.prototype.setFocused = function (focused) {
        if (focused) { this.el.classList.add('focused'); } else { this.el.classList.remove('focused'); }
    };

    VGrid.prototype.current = function () { return this.items[this.index] || null; };

    QP.ui = QP.ui || {};
    QP.ui.VGrid = VGrid;
})();
