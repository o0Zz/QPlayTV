// What the screens share: the key legend, the virtual grid, the stack of screens, the message and question
// boxes, a few pieces of display. Exposed as QP.ui.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, Resume = QP.resume, T = QP.t, Icon = QP.icon, K = QP.KEY;
    var $ = U.byId;
    var Platform = QP.platforms.current();

    // ================================================================ key legend
    // The one way to say what the keys do, on every screen: each key of the remote in a small frame, then
    // its effect. Legend([['ok', 'k.open'], [['left', 'right'], 'p.k.seek'], [null, 'diag.busy']]):
    // keys are 'ok', 'back', 'left', 'right', 'up', 'down'; no key gives a plain note.
    function Legend(items) {
        var html = '', i, j, keys;
        for (i = 0; i < items.length; i++) {
            keys = items[i][0] ? [].concat(items[i][0]) : [];
            html += '<span class="kc">';
            for (j = 0; j < keys.length; j++) {
                html += '<span class="kk">' + (keys[j] === 'ok' ? 'OK' : Icon(keys[j], 34)) + '</span>';
            }
            html += '<span class="kl">' + U.esc(T(items[i][1])) + '</span></span>';
        }
        return html;
    }

    // "1.0.0+21": the version, then the revision written at build time (tools/stamp.js)
    var VERSION = QP.version + (QP.revision ? '+' + QP.revision : '');


    // ================================================================ virtual grid
    // Only the visible cells exist in the DOM: a category can hold thousands of entries and old TVs are slow.
    // o: cols, cw, ch (cell size), h (visible height), render(item, index) -> html
    function VGrid(el, o) {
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

    // ================================================================ screens
    var screens = {};
    var stack = [];

    function topScreen() { return stack.length ? screens[stack[stack.length - 1]] : null; }

    function activate(name) {
        var k;
        for (k in screens) {
            if (screens.hasOwnProperty(k)) {
                if (k === name) { screens[k].el.classList.add('active'); } else { screens[k].el.classList.remove('active'); }
            }
        }
        $('s-boot').classList.remove('active');
    }

    function go(name, arg) {
        stack.push(name);
        activate(name);
        if (screens[name].enter) { screens[name].enter(arg); }
    }

    function back() {
        var old, name;
        if (stack.length < 2) { return; }
        old = stack.pop();
        if (screens[old].leave) { screens[old].leave(); }
        name = stack[stack.length - 1];
        activate(name);
        if (screens[name].resume) { screens[name].resume(); }
    }

    function resetTo(name, arg) {
        var old;
        while (stack.length) {
            old = stack.pop();
            if (screens[old].leave) { screens[old].leave(); }
        }
        go(name, arg);
    }

    function exitApp() {
        if (!Platform.exit()) { toast(T('exit.tvonly')); }
    }

    // BACK on a first screen: leaving the application is asked first
    function askExit() { confirmBox(T('exit.confirm'), exitApp); }

    // ================================================================ toast / overlay
    var toastTimer = null;

    function toast(text) {
        var el = $('toast');
        el.innerHTML = U.esc(text);
        el.classList.add('on');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { el.classList.remove('on'); }, 3500);
    }

    var overlay = { active: false, mode: null, yes: true, cb: null };

    function overlayClose() {
        overlay.active = false;
        $('overlay').className = '';
        $('ov-input').blur();
    }

    function confirmBox(text, onYes) {
        overlay.active = true;
        overlay.mode = 'confirm';
        overlay.yes = false;
        overlay.cb = onYes;
        $('ov-text').innerHTML = U.esc(text);
        $('ov-yes').innerHTML = U.esc(T('yes'));
        $('ov-no').innerHTML = U.esc(T('no'));
        $('overlay').className = 'on';
        overlayDraw();
    }

    function promptBox(text, value, onSubmit) {
        var input = $('ov-input');
        overlay.active = true;
        overlay.mode = 'prompt';
        overlay.cb = onSubmit;
        $('ov-text').innerHTML = U.esc(text);
        $('overlay').className = 'on prompt';
        input.value = value || '';
        input.focus();
    }

    function overlayDraw() {
        $('ov-yes').className = 'btn' + (overlay.yes ? ' focus' : '');
        $('ov-no').className = 'btn' + (overlay.yes ? '' : ' focus');
    }

    function overlayKey(k) {
        var cb = overlay.cb, value;
        if (overlay.mode === 'prompt') {
            if (k === K.ENTER || k === K.IME_DONE) {
                value = $('ov-input').value;
                overlayClose();
                cb(value);
                return true;
            }
            if (k === K.BACK || k === K.IME_CANCEL) {
                overlayClose();
                return true;
            }
            return false; // typing
        }
        if (k === K.LEFT || k === K.RIGHT) {
            overlay.yes = !overlay.yes;
            overlayDraw();
        } else if (k === K.ENTER) {
            overlayClose();
            if (overlay.yes) { cb(); }
        } else if (k === K.BACK) {
            overlayClose();
        }
        return true;
    }

    // ================================================================ shared pieces
    // End of subscription as text and colour class. exp: seconds since 1970, 0 = none given, undefined = not known
    function expiry(exp) {
        var days, date;
        if (exp === undefined || exp === null) { return { text: T('exp.unknown'), cls: '' }; }
        if (!exp) { return { text: T('exp.none'), cls: '' }; }
        date = U.fmtDate(new Date(exp * 1000));
        days = Math.ceil((exp * 1000 - new Date().getTime()) / 86400000);
        if (days <= 0) { return { text: T('exp.expired', date), cls: 'bad' }; }
        if (days <= 30) { return { text: T('exp.days', date, days), cls: 'warn' }; }
        return { text: T('exp.on', date), cls: '' };
    }

    function imgTag(url) {
        return url ? '<img src="' + U.esc(url) + '" alt="">' : '';
    }

    function resumeBar(kind, id, cls) {
        var r = Resume.get(kind, id);
        if (!r || !r.d) { return ''; }
        return '<div class="' + cls + ' w' + Math.max(0, Math.min(100, Math.round(r.t * 100 / r.d))) + '"></div>';
    }

    function setImg(id, url) {
        var el = $(id);
        el.style.visibility = 'hidden';
        el.onload = function () { el.style.visibility = 'visible'; };
        el.onerror = function () { el.style.visibility = 'hidden'; };
        if (url) { el.src = url; } else { el.removeAttribute('src'); }
    }

    function clock() {
        var now = new Date();
        var list = document.querySelectorAll('.clk'), i; // one clock per screen that shows the time
        for (i = 0; i < list.length; i++) { list[i].innerHTML = U.fmtClock(now); }
        $('h-date').innerHTML = U.esc(U.fmtDay(now));
        if (now.getDate() !== clock.day) { // once a day, not once a minute
            clock.day = now.getDate();
            season(U.season(now));
        }
    }

    // The background of the season is a class on <html>: the home screen follows, no picture is loaded for nothing
    function season(name) {
        var root = document.documentElement;
        root.className = root.className.replace(/ ?season-\w+/g, '') + (name ? ' season-' + name : '');
    }

    QP.ui = {
        VERSION: VERSION, VGrid: VGrid, Legend: Legend,
        screens: screens, go: go, back: back, resetTo: resetTo, topScreen: topScreen,
        depth: function () { return stack.length; },
        exitApp: exitApp, askExit: askExit,
        toast: toast, confirmBox: confirmBox, promptBox: promptBox,
        overlayActive: function () { return overlay.active; }, overlayKey: overlayKey,
        expiry: expiry, imgTag: imgTag, setImg: setImg, resumeBar: resumeBar, clock: clock
    };
})();
