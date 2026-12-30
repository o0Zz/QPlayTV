// A pointer: the mouse of a PC, a mouse plugged in a TV, a remote that moves an arrow on the screen.
// Nothing in the screens knows about it. A click is turned into the keys a remote would send: the arrows
// that bring the cursor under the pointer, then OK. So a screen keeps one way in, its keys, and whatever a
// key does (change of zone, scrolling of a list, preview of a channel) a click does as well.
//   left click   on what can take the cursor: go there and press OK; on the picture of the player: OK;
//                while a text is typed: inside the text, the caret; elsewhere, the text is done first
//   wheel        UP and DOWN
//   right click  BACK
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models. NEVER RUN ON A TV.
(function () {
    'use strict';

    var K = QP.KEY;
    var MAX_KEYS = 80;    // a click never sends more arrows than this
    var WHEEL_MS = 60;    // one step of the wheel at most every so often
    // What draws the cursor (see the common rule at the top of app.css), the innermost first: the button of a
    // row of an ActionList sits inside the cell of its grid
    var CURSOR = ['.al.c1 .cur .btn.a1', '.al.c2 .cur .btn.a2', '.btn.focus', '.tile.focus', '.cw.focus', '.mn-i.focus', '.field.focus', '.vg.focused .cur'];
    // What can take the cursor
    var PICK = ['btn', 'tile', 'cw', 'mn-i', 'field', 'vg-cell'];
    var lastWheel = 0;

    function send(k) { QP.ui.sendKey(k); }

    // Where the cursor can be: the question box when one is open, else the screen on top
    function root() {
        return QP.ui.overlayActive() ? document.getElementById('overlay') : document.querySelector('.screen.active');
    }

    function visible(el) {
        var r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
    }

    function cursor() {
        var top = root(), i, j, list;
        for (i = 0; top && i < CURSOR.length; i++) {
            list = top.querySelectorAll(CURSOR[i]);
            for (j = 0; j < list.length; j++) {
                if (visible(list[j])) { return list[j]; }
            }
        }
        return null;
    }

    // The element that can take the cursor at or above el, inside the screen on top
    function pickable(el) {
        var top = root(), i;
        for (; el && el !== top && el.classList; el = el.parentNode) {
            for (i = 0; i < PICK.length; i++) {
                if (el.classList.contains(PICK[i])) { return top && top.contains(el) ? el : null; }
            }
        }
        return null;
    }

    function inside(el, parent) { return el !== parent && parent.contains(el); }

    // The arrows that bring the cursor closer to the target, the best one first. Left and right come before
    // up and down: they change zone, where up and down would first move the list the cursor is leaving.
    function arrows(cur, target, x, y) {
        var r = cur.getBoundingClientRect(), keys = [];
        if (inside(target, cur)) { return [K.RIGHT]; }  // a button of the row under the cursor
        if (inside(cur, target)) { return [K.LEFT]; }   // the row of the button under the cursor
        if (x < r.left) { keys.push(K.LEFT); } else if (x > r.right) { keys.push(K.RIGHT); }
        if (y < r.top) { keys.push(K.UP); } else if (y > r.bottom) { keys.push(K.DOWN); }
        return keys;
    }

    function place(el) {
        var r = el.getBoundingClientRect();
        return [el.className, Math.round(r.left), Math.round(r.top)].join('|');
    }

    // Brings the cursor on the target with arrows. True when it is there.
    function reach(target, x, y) {
        var n = 0, cur, keys, before, i, moved, r;
        while (n < MAX_KEYS) {
            // A list that scrolls moves its lines: follow the line, not the place of the click. A bar is
            // drawn again at every key: its buttons are new ones, found again where the click was.
            if (document.body.contains(target)) {
                r = target.getBoundingClientRect();
                x = Math.min(Math.max(x, r.left + 1), r.right - 1);
                y = Math.min(Math.max(y, r.top + 1), r.bottom - 1);
            } else {
                target = pickable(document.elementFromPoint(x, y));
                if (!target) { return false; }
            }
            cur = cursor();
            if (!cur) { return false; }
            if (cur === target) { return true; }
            keys = arrows(cur, target, x, y);
            before = place(cur);
            moved = false;
            for (i = 0; i < keys.length && !moved; i++) {
                send(keys[i]);
                n++;
                cur = cursor();
                moved = !!cur && place(cur) !== before;
            }
            if (!moved) { return false; } // nothing leads there
        }
        return false;
    }

    document.addEventListener('mousedown', function (e) {
        var el = e.target, typing = document.activeElement && document.activeElement.tagName === 'INPUT', target, top;
        if (e.button !== 0) { return; }
        if (typing && el === document.activeElement) { return; } // inside the text being typed: the browser places its caret
        e.preventDefault(); // a field takes the keyboard when OK is pressed on it, not by itself
        if (typing) {
            // Elsewhere: the text is done, then the click does its work, in one go. Not when the end of the text
            // closed a question box: what the click fell on was behind that box.
            top = root();
            send(K.IME_DONE);
            if (root() !== top) { return; }
        }
        target = pickable(document.elementFromPoint(e.clientX, e.clientY) || el);
        if (target) {
            if (reach(target, e.clientX, e.clientY)) { send(K.ENTER); }
        } else if (!cursor()) {
            send(K.ENTER); // a screen without cursor: the picture of the player
        }
    }, false);

    document.addEventListener('contextmenu', function (e) {
        e.preventDefault();
        send(K.BACK);
    }, false);

    document.addEventListener('wheel', function (e) {
        var now = new Date().getTime();
        if (!e.deltaY || now - lastWheel < WHEEL_MS) { return; }
        lastWheel = now;
        send(e.deltaY < 0 ? K.UP : K.DOWN);
    }, false);
})();
