// A pointer: the mouse of a PC, a mouse plugged in a TV, a remote that moves an arrow on the screen.
// Every component listens to its own clicks (UI.onClick) and tells its screen what was picked: the cursor
// goes there at once and the screen acts. A remote sends no click: on a TV none of this ever runs.
//   left click    on a button, a tile, a line, a poster, a field: what OK does there
//   wheel         over a list: up and down in that list
//   right click   BACK
//   a key of a legend, the arrow top left (shown once a pointer has moved): that key
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models. NEVER RUN ON A TV.
(function () {
    'use strict';

    var K = QP.KEY, UI = QP.ui;
    var WHEEL_MS = 60; // one step of the wheel at most every so often
    // The keys a legend draws (legend.js), and what each one sends
    var CAPS = { ok: K.ENTER, back: K.BACK, left: K.LEFT, right: K.RIGHT, up: K.UP, down: K.DOWN };

    // What a click fell on
    var hit = {
        // The child of el that holds node; null when node is not inside el
        child: function (el, node) {
            while (node && node.parentNode !== el) { node = node.parentNode; }
            return node || null;
        },
        // Place of a child among the children of el
        index: function (el, child) {
            var i;
            for (i = 0; i < el.children.length; i++) { if (el.children[i] === child) { return i; } }
            return -1;
        },
        // node or the nearest element above it, up to top, for which test(element) is true
        up: function (node, top, test) {
            for (; node && node.nodeType === 1; node = node.parentNode) {
                if (test(node)) { return node; }
                if (node === top) { break; }
            }
            return null;
        },
        // The same, for an element that carries a class
        cls: function (node, top, name) {
            return hit.up(node, top, function (el) { return el.classList.contains(name); });
        }
    };

    // fn(event) runs on a left click inside el. It returns true when the click was for it: the listeners of
    // the elements around (a screen behind its menu) then leave that click alone.
    UI.onClick = function (el, fn) {
        el.addEventListener('click', function (e) {
            if (e.button || e.qpUsed) { return; }
            if (fn(e)) { e.qpUsed = true; }
        }, false);
    };

    // fn(direction) runs when the wheel turns over el: -1 up, 1 down. The page itself never scrolls.
    UI.onWheel = function (el, fn) {
        var last = 0;
        el.addEventListener('wheel', function (e) {
            var now = new Date().getTime();
            e.preventDefault();
            if (!e.deltaY || now - last < WHEEL_MS) { return; }
            last = now;
            fn(e.deltaY < 0 ? -1 : 1);
        }, false);
    };

    // The arrow key a turn of the wheel stands for
    UI.wheelKey = function (direction) { return direction < 0 ? K.UP : K.DOWN; };

    UI.hit = hit;

    // A key drawn on the screen (data-k: a key of a legend, the arrow top left): a click presses it
    document.addEventListener('click', function (e) {
        var cap = hit.up(e.target, document.body, function (el) { return el.hasAttribute('data-k'); });
        if (e.button || e.qpUsed || !cap) { return; }
        e.qpUsed = true;
        UI.sendKey(CAPS[cap.getAttribute('data-k')]);
    }, false);

    document.addEventListener('contextmenu', function (e) {
        e.preventDefault();
        UI.sendKey(K.BACK);
    }, false);

    // What is drawn for a pointer only (the arrow top left, the frame under the pointer) waits for one to move
    function seen() {
        document.removeEventListener('mousemove', seen, false);
        document.documentElement.classList.add('pointer');
        document.getElementById('ptr-back').innerHTML = QP.icon('back', 34);
    }

    document.addEventListener('mousemove', seen, false);
})();
