// Component: a channel number typed with the digits of the remote. The number shows in a corner with the
// name of the channel; it is taken after a short pause, at once with OK, or as soon as it has as many
// digits as the last channel of the list.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, K = QP.KEY;

    var PAUSE = 1500; // ms without a digit before the number is taken

    // o.max() -> number of channels; o.label(n) -> name of channel n; o.onDone(n): n between 1 and max
    // o.onZero(): the key 0 alone, optional
    function NumEntry(o) {
        this.o = o;
        this.buf = '';
        this.timer = null;
        this.el = U.byId('num');
    }

    function digit(k) { return typeof k === 'string' && /^N[0-9]$/.test(k) ? k.charAt(1) : null; }

    NumEntry.prototype.show = function () {
        var n = parseInt(this.buf, 10), ok = n >= 1 && n <= this.o.max();
        this.el.innerHTML = '<div class="num-n">' + U.esc(this.buf) + '</div><div class="num-l ell">' + (ok ? U.esc(this.o.label(n)) : '') + '</div>';
        this.el.className = 'on';
    };

    NumEntry.prototype.cancel = function () {
        clearTimeout(this.timer);
        this.buf = '';
        this.el.className = '';
    };

    NumEntry.prototype.done = function () {
        var n = parseInt(this.buf, 10);
        this.cancel();
        if (n >= 1 && n <= this.o.max()) { this.o.onDone(n); }
    };

    // Returns true when the key was for the number. Any key but a digit, OK and BACK drops the number and
    // goes on to the screen.
    NumEntry.prototype.key = function (k) {
        var d = digit(k), self = this;
        if (d === null) {
            if (!this.buf) { return false; }
            if (k === K.ENTER) { return this.done(), true; }
            this.cancel();
            return k === K.BACK;
        }
        if (!this.buf && d === '0') {
            if (this.o.onZero) { this.o.onZero(); }
            return true;
        }
        if (this.buf.length >= 4) { return true; }
        this.buf += d;
        this.show();
        clearTimeout(this.timer);
        if (this.buf.length >= String(this.o.max()).length) { return this.done(), true; } // no longer number exists
        this.timer = setTimeout(function () { self.done(); }, PAUSE);
        return true;
    };

    QP.ui = QP.ui || {};
    QP.ui.NumEntry = NumEntry;
})();
