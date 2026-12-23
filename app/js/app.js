// Screens and remote control navigation.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
// Nothing here names a brand of TV: keys, exit, device information and playback go through QP.platforms.current().
(function () {
    'use strict';

    var U = QP.util, Api = QP.api, Store = QP.store, Resume = QP.resume, Player = QP.player, Playlists = QP.playlists, T = QP.t;
    var $ = U.byId, Icon = QP.icon;

    // ---------------------------------------------------------------- key legend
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

    var K = QP.KEY, Platform = QP.platforms.current();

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

    // ================================================================ opening a playlist
    var opening = null; // what was active before the attempt in progress

    function cancelOpen() {
        if (!opening) { return; }
        Api.account = opening.account;
        Api.cache = opening.cache;
        Api.m3u = opening.m3u;
        Api.info = opening.info;
        opening = null;
    }

    // Checks the playlist then shows the home screen. A failure leaves the previous playlist active.
    // onStep(text): what the connection is doing, shown while a new playlist is added. A new playlist
    // also loads its categories, so that a server which answers badly shows at once.
    function openPlaylist(playlist, isNew, onError, onDone, onStep) {
        var steps;
        opening = { account: Api.account, cache: Api.cache, m3u: Api.m3u, info: Api.info };
        Api.setAccount(playlist);
        steps = Api.steps(false);
        if (!isNew) { steps = [steps[0]]; }
        Api.runSteps(steps, function () { return Api.account === playlist; }, function (i) {
            if (onStep && steps[i].state === 'run') { onStep(T('step.' + steps[i].key) + '…'); }
        }, function () {
            var err = steps[0].err;
            if (err) {
                cancelOpen();
                return onError(T('step.' + steps[0].key) + ' : ' + U.errMsg(err) + ' (' + U.errDetail(err) + ')');
            }
            opening = null;
            if (isNew) { Playlists.add(playlist); }
            if (Api.info) { // kept with the playlist: the choice screen shows it without connecting
                playlist.exp = Api.info.exp;
                Playlists.update(playlist.id, { exp: Api.info.exp });
            }
            Resume.setScope(playlist.id);
            QP.favs.setScope(playlist.id);
            Store.set('playlist', playlist.id);
            B.mem = {};
            B.epgCache = {};
            resetTo('home');
            if (onDone) { onDone(); }
        });
    }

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

    // ================================================================ add a playlist
    var LG = { idx: 0, busy: false, type: 'xtream', rows: [] };
    var LG_ROWS = { xtream: ['type', 'name', 'server', 'user', 'pass', 'go', 'free'], m3u: ['type', 'name', 'url', 'go', 'free'] };
    var LG_TYPES = ['xtream', 'm3u'];
    // Last row, set apart from the form: ready-made playlists (QP.presets), nothing to type
    var LG_BTNS = ['demo', 'freetv'];
    // The "server" row holds three fields side by side; LEFT and RIGHT go from one to the next
    var LG_SERVER = ['proto', 'host', 'port'];
    var LG_FIELDS = ['type', 'name', 'proto', 'host', 'port', 'url', 'user', 'pass'];

    // Field under the cursor: the row, or the part of the server row
    function loginField() {
        var row = LG.rows[LG.idx];
        return row === 'server' ? LG_SERVER[LG.sub] : row;
    }

    function loginTexts() {
        $('login-sub').innerHTML = U.esc(T('add.title'));
        $('fl-type').innerHTML = U.esc(T('add.type'));
        $('fl-name').innerHTML = U.esc(T('add.name'));
        $('fl-url').innerHTML = U.esc(T('add.m3u'));
        $('fl-proto').innerHTML = U.esc(T('add.proto'));
        $('fl-host').innerHTML = U.esc(T('add.server'));
        $('fl-port').innerHTML = U.esc(T('add.port'));
        $('f-proto').innerHTML = LG.proto + '://';
        $('f-host').placeholder = '192.168.1.10';
        $('f-port').placeholder = LG.proto === 'https' ? '443' : '80';
        $('fl-user').innerHTML = U.esc(T('add.user'));
        $('fl-pass').innerHTML = U.esc(T('add.pass'));
        $('f-go').innerHTML = Icon('add', 34) + U.esc(T('add.go'));
        $('fl-free').innerHTML = U.esc(T('add.free'));
        $('f-demo').innerHTML = Icon('vod', 34) + U.esc(T('add.demo'));
        $('f-freetv').innerHTML = Icon('live', 34) + U.esc(T('pl.freetv'));
        $('f-type').innerHTML = U.esc(T('pl.' + LG.type));
        $('f-url').placeholder = 'http://192.168.1.10/playlist.m3u';
    }

    function loginDraw() {
        var all = LG_FIELDS, i, row, active = document.activeElement, cur;
        LG.rows = LG_ROWS[LG.type];
        LG.idx = Math.min(LG.idx, LG.rows.length - 1);
        for (i = 0; i < LG_TYPES.length; i++) { screens.login.el.classList.remove(LG_TYPES[i]); }
        screens.login.el.classList.add(LG.type);
        cur = loginField();
        for (i = 0; i < all.length; i++) {
            row = all[i];
            $('fw-' + row).className = 'field' + (cur === row ? ' focus' : '') + (active === $('f-' + row) ? ' edit' : '');
        }
        $('f-go').className = 'btn' + (LG.rows[LG.idx] === 'go' ? ' focus' : '');
        for (i = 0; i < LG_BTNS.length; i++) {
            $('f-' + LG_BTNS[i]).className = 'btn' + (LG.rows[LG.idx] === 'free' && LG.btn === i ? ' focus' : '');
        }
        row = LG.rows[LG.idx] === 'free' ? LG_BTNS[LG.btn] : '';
        $('login-note').innerHTML = QP.presets[row] ? U.esc(T('add.' + row + '.note')) : '';
    }

    function loginMsg(text) { $('login-msg').innerHTML = U.esc(text || ''); }

    function loginSubmit(preset) {
        var p = { type: LG.type, name: U.trim($('f-name').value), url: U.trim($('f-url').value) };
        if (LG.busy) { return; }
        if (preset) { // a ready-made playlist: nothing to type
            p = { type: 'm3u', name: T(QP.presets[preset].name), url: QP.presets[preset].url };
        } else if (p.type === 'm3u') {
            if (!p.url) { return loginMsg(T('add.missing.m3u')); }
            if (!/^https?:\/\//i.test(p.url)) { p.url = 'http://' + p.url; }
        } else {
            p.url = Api.buildUrl(LG.proto, $('f-host').value, $('f-port').value);
            p.user = U.trim($('f-user').value);
            p.pass = U.trim($('f-pass').value);
            if (!p.url || !p.user || !p.pass) { return loginMsg(T('add.missing.xtream')); }
        }
        LG.busy = true;
        loginMsg(T(p.type === 'm3u' ? 'add.loading.m3u' : 'connecting'));
        openPlaylist(p, true, function (message) {
            LG.busy = false;
            loginMsg(message);
        }, null, loginMsg);
    }

    screens.login = {
        el: $('s-login'),
        enter: function (arg) {
            LG.type = 'xtream';
            LG.idx = 0;
            LG.btn = 0;
            LG.sub = 1; // the address: the protocol is right most of the time
            LG.proto = 'http';
            $('f-host').value = '';
            $('f-port').value = '';
            LG.busy = false;
            $('f-name').value = '';
            $('f-url').value = '';
            $('f-user').value = '';
            $('f-pass').value = '';
            loginTexts();
            loginMsg(arg && arg.message);
            loginDraw();
        },
        leave: function () {
            var active = document.activeElement;
            if (active && active.tagName === 'INPUT') { active.blur(); }
            if (LG.busy) { cancelOpen(); }
        },
        onKey: function (k) {
            var active = document.activeElement, editing = active && active.tagName === 'INPUT', row = LG.rows[LG.idx], last = LG.rows.length - 1;
            if (editing) {
                if (k === K.ENTER || k === K.IME_DONE || k === K.DOWN) {
                    active.blur();
                    LG.idx = Math.min(last, LG.idx + 1);
                } else if (k === K.UP) {
                    active.blur();
                    LG.idx = Math.max(0, LG.idx - 1);
                } else if (k === K.BACK || k === K.IME_CANCEL) {
                    active.blur();
                } else {
                    return false; // typing
                }
                loginDraw();
                return true;
            }
            if (k === K.UP) {
                LG.idx = Math.max(0, LG.idx - 1);
            } else if (k === K.DOWN) {
                LG.idx = Math.min(last, LG.idx + 1);
            } else if (row === 'type' && (k === K.ENTER || k === K.LEFT || k === K.RIGHT)) {
                if (!LG.busy) { LG.type = LG.type === 'xtream' ? 'm3u' : 'xtream'; }
                loginTexts();
            } else if (row === 'server' && (k === K.LEFT || k === K.RIGHT)) {
                LG.sub = Math.max(0, Math.min(LG_SERVER.length - 1, LG.sub + (k === K.LEFT ? -1 : 1)));
            } else if (row === 'server' && LG.sub === 0 && k === K.ENTER) {
                LG.proto = LG.proto === 'http' ? 'https' : 'http';
                loginTexts();
            } else if (row === 'free' && (k === K.LEFT || k === K.RIGHT)) {
                LG.btn = Math.max(0, Math.min(LG_BTNS.length - 1, LG.btn + (k === K.LEFT ? -1 : 1)));
            } else if (k === K.ENTER) {
                if (row === 'go') { loginSubmit(null); } else if (row === 'free') { loginSubmit(LG_BTNS[LG.btn]); } else { $('f-' + loginField()).focus(); }
            } else if (k === K.BACK) {
                if (stack.length > 1) {
                    back();
                    return true;
                }
                confirmBox(T('exit.confirm'), exitApp);
            }
            loginDraw();
            return true;
        }
    };

    // ================================================================ playlists
    // One row per playlist, with two targets: the row opens it, the bin on its right deletes it.
    var PLS = { grid: null, busy: false, col: 0 };

    function renderPlaylist(p) {
        var e;
        if (p.add) { return '<div class="pl pl-add">' + Icon('add', 40) + '<span class="pl-n">' + U.esc(T('pl.add')) + '</span></div>'; }
        e = p.type === 'xtream' && p.exp !== undefined ? expiry(p.exp) : null;
        return '<div class="pl">' + Icon(p.type === 'm3u' ? 'link' : 'playlists', 40) + '<span class="pl-n">' + U.esc(Playlists.label(p)) + '</span><span class="pl-t">' + U.esc(T('pl.' + p.type)) +
            (e ? ' · <span class="' + e.cls + '">' + U.esc(e.text) + '</span>' : '') + '</span><span class="pl-del">' + Icon('delete', 36) + '</span></div>';
    }

    function plsMsg(text) { $('pl-msg').innerHTML = U.esc(text || ''); }

    function plsCol(col) {
        PLS.col = col;
        if (col) { $('pl-list').classList.add('del'); } else { $('pl-list').classList.remove('del'); }
    }

    function plsFill() {
        var list = Playlists.all(), current = Store.get('playlist', null), idx = 0, i;
        for (i = 0; i < list.length; i++) { if (list[i].id === current) { idx = i; } }
        PLS.busy = false;
        plsCol(0);
        PLS.grid.setItems(list.concat([{ add: true }]), idx);
        PLS.grid.setFocused(true);
        $('pl-title').innerHTML = U.esc(T('pl.choose'));
        $('pl-hint').innerHTML = Legend([['ok', 'k.open'], ['right', 'k.delete'], ['back', 'k.back']]);
    }

    function plsDelete(p) {
        confirmBox(T('set.delete.confirm', Playlists.label(p)), function () {
            var wasActive = Api.account && Api.account.id === p.id;
            Playlists.remove(p.id);
            if (Store.get('playlist', null) === p.id) { Store.del('playlist'); }
            if (!Playlists.all().length) { return resetTo('login', {}); }
            if (wasActive) { // nothing behind this screen may still use it
                Api.setAccount(null);
                return resetTo('playlists', {});
            }
            plsFill();
        });
    }

    screens.playlists = {
        el: $('s-playlists'),
        enter: function (arg) {
            if (!PLS.grid) { PLS.grid = new VGrid($('pl-list'), { cols: 1, cw: 900, ch: 114, h: 684, render: renderPlaylist }); }
            plsFill();
            plsMsg(arg && arg.message);
        },
        resume: function () {
            plsFill();
            plsMsg('');
        },
        leave: function () { if (PLS.busy) { cancelOpen(); } },
        onKey: function (k) {
            var p = PLS.grid.current();
            if (PLS.busy) {
                if (k === K.BACK) { // gives up the connection in progress
                    cancelOpen();
                    PLS.busy = false;
                    plsMsg('');
                }
                return true;
            }
            if (k === K.UP || k === K.DOWN) {
                plsCol(0);
                PLS.grid.move(0, k === K.UP ? -1 : 1);
            } else if (k === K.RIGHT && p && !p.add) {
                plsCol(1);
            } else if (k === K.LEFT) {
                plsCol(0);
            } else if (k === K.ENTER && p) {
                if (p.add) {
                    go('login', {});
                } else if (PLS.col) {
                    plsDelete(p);
                } else {
                    PLS.busy = true;
                    plsMsg(T(p.type === 'm3u' ? 'add.loading.m3u' : 'connecting'));
                    openPlaylist(p, false, function (message) {
                        PLS.busy = false;
                        plsMsg(message);
                    });
                }
            } else if (k === K.BACK) {
                if (stack.length > 1) { back(); } else { confirmBox(T('exit.confirm'), exitApp); }
            }
            return true;
        }
    };

    // ================================================================ home
    // Row 0: the four sections. Row 1: the small "refresh the catalogue" button next to the clock.
    var H = { idx: 0, row: 0, busy: false };
    var TILES = ['live', 'vod', 'series', 'settings'];

    function homeDraw() {
        var html = '', i, a = Api.account, info = Api.info, e = expiry(info ? info.exp : undefined);
        for (i = 0; i < TILES.length; i++) {
            html += '<div class="tile t-' + TILES[i] + (H.row === 0 && i === H.idx ? ' focus' : '') + ' n' + i + '">' + Icon(TILES[i], 130) +
                '<div class="tile-l">' + U.esc(T('tab.' + TILES[i])) + '</div></div>';
        }
        $('h-tiles').innerHTML = html;
        $('h-info').innerHTML = Icon('playlists', 30) + U.esc(Playlists.label(a)) + '<span class="sep"></span>' +
            Icon('exp', 28) + '<span class="' + e.cls + '">' + U.esc(H.busy ? T('loading') : e.text) + '</span>';
        $('h-refresh').innerHTML = Icon('refresh', 36);
        $('h-refresh').className = H.row === 1 ? 'focus' : '';
        $('h-foot').innerHTML = U.esc(T('home.foot', VERSION, new Date().getFullYear()));
    }

    // Loads the playlist again: new channels and films, new end of subscription
    function homeRefresh() {
        if (H.busy) { return; }
        H.busy = true;
        homeDraw();
        openPlaylist(Api.account, false, function (message) {
            H.busy = false;
            homeDraw();
            toast(message);
        }, function () {
            H.row = 1;
            homeDraw();
            toast(T('set.refreshed'));
        });
    }

    screens.home = {
        el: $('s-home'),
        enter: function () {
            H.idx = 0;
            H.row = 0;
            H.busy = false;
            homeDraw();
        },
        resume: function () { // the tile that was opened keeps the cursor
            H.row = 0;
            homeDraw();
        },
        leave: function () { if (H.busy) { cancelOpen(); } },
        onKey: function (k) {
            if (H.busy) {
                if (k === K.BACK) { // gives up the refresh, the catalogue already loaded stays
                    cancelOpen();
                    H.busy = false;
                    homeDraw();
                }
                return true;
            }
            if (k === K.UP) {
                H.row = 1;
            } else if (k === K.DOWN) {
                H.row = 0;
            } else if (k === K.LEFT && H.row === 0) {
                H.idx = Math.max(0, H.idx - 1);
            } else if (k === K.RIGHT && H.row === 0) {
                H.idx = Math.min(TILES.length - 1, H.idx + 1);
            } else if (k === K.ENTER) {
                if (H.row === 1) { return homeRefresh(), true; }
                return (TILES[H.idx] === 'settings' ? go('settings') : go('browse', { tab: TILES[H.idx] })), true;
            } else if (k === K.BACK) {
                return confirmBox(T('exit.confirm'), exitApp), true;
            }
            homeDraw();
            return true;
        }
    };

    // ================================================================ browse
    var B = { tab: 'live', zone: 'cats', mem: {}, token: 0, catTimer: null, epgTimer: null, epgCache: {}, built: false, cats: null, grid: null, list: null };

    function imgTag(url) {
        return url ? '<img src="' + U.esc(url) + '" alt="">' : '';
    }

    function resumeBar(kind, id, cls) {
        var r = Resume.get(kind, id);
        if (!r || !r.d) { return ''; }
        return '<div class="' + cls + ' w' + Math.max(0, Math.min(100, Math.round(r.t * 100 / r.d))) + '"></div>';
    }

    // Number of titles of a category, once known (see loadCounts). Nothing for "Rechercher".
    function catCount(c) {
        var counts = tabMem().counts, n;
        if (c.id === '@search' || c.id === '@sort') { return ''; }
        if (c.id === '@resume') { n = Resume.list(B.tab).length; } else if (c.id === '@fav') { n = QP.favs.list(B.tab).length; } else if (counts) { n = counts[c.id] || 0; }
        return n === undefined ? '' : '<span class="cat-n">' + n + '</span>';
    }

    function renderCat(c) {
        return '<div class="cat' + (c.pseudo ? ' pseudo' : '') + '">' + catCount(c) + Icon(c.icon || 'folder', 32) + U.esc(c.name) + '</div>';
    }

    // The numbers come after the categories are on screen: they need the whole list of the section
    function loadCounts() {
        var tab = B.tab, mem = tabMem();
        Api.counts(tab, function (err, counts) {
            if (err || B.tab !== tab || tabMem() !== mem) { return; }
            mem.counts = counts;
            B.cats.redraw();
        });
    }

    function renderChannel(c, i) {
        return '<div class="ch"><span class="ch-num">' + (i + 1) + '</span>' +
            (c.icon ? '<img class="ch-ico" src="' + U.esc(c.icon) + '" alt="">' : '') +
            '<span class="ch-name">' + U.esc(c.name) + '</span></div>';
    }

    function renderPoster(m) {
        return '<div class="po"><div class="po-img"><div class="po-ph">' + U.esc(m.name) + '</div>' + imgTag(m.icon) +
            resumeBar(m.kind || (B.tab === 'vod' ? 'vod' : 'none'), m.id, 'po-bar') + '</div>' +
            (m.rating > 0 ? '<div class="po-r">★ ' + m.rating.toFixed(1) + '</div>' : '') +
            '<div class="po-t">' + U.esc(m.name) + '</div></div>';
    }

    function browseBuild() {
        if (B.built) { return; }
        B.built = true;
        B.cats = new VGrid($('cats'), { cols: 1, cw: 410, ch: 64, h: 896, render: renderCat });
        B.grid = new VGrid($('grid'), { cols: 6, cw: 235, ch: 400, h: 930, render: renderPoster });
        B.list = new VGrid($('list'), { cols: 1, cw: 790, ch: 78, h: 936, render: renderChannel });
    }

    function tabMem() {
        if (!B.mem[B.tab]) { B.mem[B.tab] = { cat: -1, item: 0, search: null, query: '' }; }
        return B.mem[B.tab];
    }

    function itemsGrid() { return B.tab === 'live' ? B.list : B.grid; }

    function browseMsg(text) { $('b-msg').innerHTML = U.esc(text || ''); }

    function browseDrawZone() {
        // The section is chosen on the home screen: here its name is only a title
        $('b-title').className = 'ell t-' + B.tab;
        $('b-title').innerHTML = Icon(B.tab, 44) + U.esc(T('tab.' + B.tab));
        B.cats.setFocused(B.zone === 'cats');
        B.grid.setFocused(B.zone === 'items');
        B.list.setFocused(B.zone === 'items');
    }

    function setZone(zone) {
        B.zone = zone;
        browseDrawZone();
        if (zone === 'items' && B.tab === 'live') { scheduleEpg(); }
    }

    function selectTab(id) {
        pvStop();
        B.tab = id;
        B.token++;
        clearTimeout(B.catTimer);
        screens.browse.el.className = 'screen active tab-' + id;
        browseMsg('');
        $('epg').innerHTML = '';
        browseDrawZone();
        loadCats();
    }

    function loadCats() {
        var token = ++B.token, tab = B.tab, mem = tabMem();
        B.cats.setItems([]);
        itemsGrid().setItems([]);
        browseMsg(T('loading'));
        Api.categories(tab, function (err, cats) {
            var list;
            if (token !== B.token) { return; }
            if (err) { return browseMsg(U.errMsg(err)); }
            list = pseudoCats(tab);
            mem.firstReal = list.length;
            list = list.concat(cats);
            if (mem.cat < 0 || mem.cat >= list.length) { mem.cat = cats.length ? mem.firstReal : mem.firstReal - 1; }
            B.cats.setItems(list, mem.cat);
            loadItems(mem.item);
            loadCounts();
        });
    }

    // Categories the application adds before those of the server. "Reprendre" and "Favoris" exist only
    // while they hold something.
    function pseudoCats(tab) {
        var list = [{ id: '@search', name: T('cat.search'), pseudo: true, icon: 'search' }];
        if (tab !== 'live') { list.push({ id: '@sort', name: sortLabel(tab), pseudo: true, icon: 'sort' }); }
        if (tab !== 'live' && Resume.list(tab).length) { list.push({ id: '@resume', name: T('cat.resume'), pseudo: true, icon: 'resume' }); }
        if (tab !== 'live' && QP.favs.list(tab).length) { list.push({ id: '@fav', name: T('cat.fav'), pseudo: true, icon: 'fav' }); }
        list.push({ id: '*', name: T('cat.all'), pseudo: true, icon: 'all' });
        return list;
    }

    // Order of the films and of the series: one choice per section, kept. OK on its line goes to the next one.
    var SORTS = ['', 'rating', 'az', 'za', 'year'];

    function sortMode(tab) { return Store.get('sort.' + tab, ''); }

    function sortLabel(tab) { return T('sort.label', T('sort.' + (sortMode(tab) || 'none'))); }

    function sortNext() {
        var tab = B.tab, i = SORTS.indexOf(sortMode(tab)), cat = B.cats.current();
        Store.set('sort.' + tab, SORTS[(i + 1) % SORTS.length]);
        tabMem().item = 0;
        cat.name = sortLabel(tab);
        B.cats.redraw();
    }

    function showItems(items, index, emptyText) {
        itemsGrid().setItems(items, index || 0);
        browseMsg(items.length ? '' : emptyText);
        if (!items.length && B.zone === 'items') { setZone('cats'); }
        if (B.tab === 'live') { scheduleEpg(); }
    }

    function loadItems(index) {
        var token = ++B.token, tab = B.tab, mem = tabMem(), cat = B.cats.current();
        if (!cat) { return showItems([], 0, T('cat.none')); }
        mem.cat = B.cats.index;

        if (cat.id === '@search') {
            return showItems(U.sortItems(mem.search || [], sortMode(tab)), index, mem.search ? T('search.none', mem.query) : T('search.press'));
        }
        if (cat.id === '@sort') { return showItems([], 0, T('sort.press')); }
        if (cat.id === '@resume') {
            return showItems(Resume.list(tab), index, T('resume.none'));
        }
        if (cat.id === '@fav') {
            return showItems(QP.favs.list(tab), index, T('cat.empty'));
        }

        itemsGrid().setItems([]);
        browseMsg(T('loading'));
        Api.streams(tab, cat.id === '*' ? null : cat.id, function (err, items) {
            if (token !== B.token) { return; }
            if (err) { return browseMsg(U.errMsg(err)); }
            showItems(U.sortItems(items, sortMode(tab)), index, T('cat.empty'));
        });
    }

    function search() {
        var tab = B.tab, mem = tabMem();
        promptBox(T('search.in.' + tab), mem.query, function (query) {
            var token = ++B.token, needle = U.fold(query).replace(/^\s+|\s+$/g, '');
            if (!needle) { return; }
            mem.query = query;
            itemsGrid().setItems([]);
            browseMsg(T('search.busy'));
            Api.streams(tab, null, function (err, items) {
                var out = [], i;
                if (token !== B.token) { return; }
                if (err) { return browseMsg(U.errMsg(err)); }
                for (i = 0; i < items.length; i++) {
                    if (U.fold(items[i].name).indexOf(needle) >= 0) { out.push(items[i]); }
                }
                mem.search = out;
                showItems(U.sortItems(out, sortMode(tab)), 0, T('search.none', query));
                if (out.length) { setZone('items'); }
            });
        });
    }

    // "Reprendre" appears with the first saved position and goes with the last one; "Favoris" likewise.
    // Returns true when the category that was displayed has just been removed.
    function syncResumeCat() {
        var items = B.cats.items, cur = B.cats.current(), mem = tabMem(), want, i, same, idx, real;
        if (B.tab === 'live' || !items.length) { return false; }
        want = pseudoCats(B.tab);
        real = items.slice(mem.firstReal);
        same = want.length === mem.firstReal;
        for (i = 0; same && i < want.length; i++) { same = items[i].id === want[i].id; }
        if (same) { return false; }
        for (i = 0; i < want.length; i++) { if (cur && want[i].id === cur.id) { cur = want[i]; } }
        items = want.concat(real);
        idx = items.indexOf(cur);
        mem.firstReal = want.length;
        B.cats.setItems(items, idx < 0 ? want.length - 1 : idx); // removed: falls back on "Tout"
        mem.cat = B.cats.index;
        return idx < 0;
    }

    function scheduleCatLoad() {
        clearTimeout(B.catTimer);
        B.token++;
        B.catTimer = setTimeout(function () { loadItems(0); }, 300);
    }

    // ---------------------------------------------------------------- channel preview
    // The focused channel plays in a window next to the list. OK sends that same stream to full screen without
    // reopening it, BACK brings it back to the window: going from one channel to another never leaves the list.
    var PV_RECT = { x: 1280, y: 136, w: 600, h: 338 }; // same numbers as the .pvm pieces in app.css
    var PV_DELAY = 300; // ms without a key before the stream is opened: scrolling the list opens one connection, not twenty
    var PV = { id: null, timer: null, ready: false, failed: false };

    function pvMsg(text) { $('pv-msg').innerHTML = U.esc(text || ''); }

    function pvCallbacks() {
        var fail = function () {
            PV.failed = true;
            Player.stop();
            document.documentElement.classList.remove('playing');
            pvMsg(T('pv.none'));
        };
        return {
            rect: PV_RECT,
            onReady: function () {
                PV.ready = true;
                pvMsg('');
            },
            onEnd: fail,
            onError: fail
        };
    }

    function pvOpen(channel) {
        PV.id = channel.id;
        PV.ready = false;
        PV.failed = false;
        pvMsg(T('loading'));
        document.documentElement.classList.add('playing');
        Player.open(Api.streamUrl('live', channel.id, Store.get('liveFmt', Platform.liveFormat)), pvCallbacks(), Store.get('engLive', ''));
    }

    function pvStop() {
        clearTimeout(PV.timer);
        if (PV.id !== null) { Player.stop(); }
        PV.id = null;
        pvMsg('');
        document.documentElement.classList.remove('playing');
    }

    function pvSchedule() {
        var channel = B.list.current();
        clearTimeout(PV.timer);
        if (B.tab !== 'live' || B.zone !== 'items' || !channel) { return; }
        if (PV.id === channel.id && !PV.failed) { return; }
        PV.timer = setTimeout(function () {
            if (B.tab === 'live' && B.list.current() === channel && topScreen() === screens.browse) { pvOpen(channel); }
        }, PV_DELAY);
    }

    // ---------------------------------------------------------------- EPG panel
    function epgRender(channel, programmes) {
        var html = '<div class="epg-ch ell">' + U.esc(channel.name) + '</div>', now = new Date().getTime() / 1000, i, p, first = true;
        for (i = 0; i < programmes.length; i++) {
            p = programmes[i];
            if (p.stop && p.stop < now) { continue; }
            if (first) {
                first = false;
                html += '<div class="epg-now"><div class="epg-time">' + U.fmtClock(new Date(p.start * 1000)) + ' – ' + U.fmtClock(new Date(p.stop * 1000)) + '</div>' +
                    '<div class="epg-title">' + U.esc(p.title) + '</div>' +
                    (p.stop > p.start && p.start <= now ? '<div class="epg-pbar"><div class="epg-pfill w' + Math.max(0, Math.min(100, Math.round((now - p.start) * 100 / (p.stop - p.start)))) + '"></div></div>' : '') +
                    '<div class="epg-desc">' + U.esc(p.desc) + '</div></div>';
            } else {
                html += '<div class="epg-next"><span>' + U.fmtClock(new Date(p.start * 1000)) + '</span>' + U.esc(p.title) + '</div>';
            }
        }
        if (first) { html += '<div class="epg-none">' + U.esc(T('epg.none')) + '</div>'; }
        $('epg').innerHTML = html;
    }

    function epgGet(channel, cb) {
        var cached = B.epgCache[channel.id], now = new Date().getTime();
        if (cached && now - cached.at < 300000) { return cb(cached.list); }
        Api.shortEpg(channel.id, function (err, list) {
            if (err) { list = []; } else { B.epgCache[channel.id] = { at: now, list: list }; }
            cb(list);
        });
    }

    function scheduleEpg() {
        clearTimeout(B.epgTimer);
        var channel = B.list.current();
        pvSchedule();
        if (B.tab !== 'live' || !channel) {
            $('epg').innerHTML = '';
            return;
        }
        B.epgTimer = setTimeout(function () {
            epgGet(channel, function (list) {
                if (B.tab === 'live' && B.list.current() === channel) { epgRender(channel, list); }
            });
        }, 400);
    }

    // ---------------------------------------------------------------- connection test
    // Every step of a connection, one line each, with its result, and the journal of the requests under it.
    var DG = { run: 0, steps: [], busy: false };

    function diagLine(step) {
        var res = '', cls = '';
        if (step.state === 'run') {
            res = T('diag.run');
        } else if (step.state === 'ok') {
            cls = 'ok';
            res = 'OK' + (step.count === null || step.count === undefined ? '' : ' · ' + T('diag.count', step.count)) + ' · ' + step.ms + ' ms';
        } else if (step.state === 'fail') {
            cls = 'bad';
            res = U.errMsg(step.err) + ' (' + U.errDetail(step.err) + ')';
        }
        return '<div class="dg-row ' + cls + '"><span class="dg-l">' + U.esc(T('step.' + step.key)) + '</span><span class="dg-r">' + U.esc(res) + '</span></div>';
    }

    function diagDraw() {
        var html = '', i, logs = QP.logs.slice(-9);
        for (i = 0; i < DG.steps.length; i++) { html += diagLine(DG.steps[i]); }
        $('dg-steps').innerHTML = html;
        html = '';
        for (i = 0; i < logs.length; i++) { html += '<div>' + U.esc(logs[i]) + '</div>'; }
        $('dg-log').innerHTML = html;
        $('dg-hint').innerHTML = Legend(DG.busy ? [[null, 'diag.busy'], ['back', 'k.giveup']] : [['ok', 'k.retest'], ['back', 'k.back']]);
    }

    function diagStart() {
        var id = ++DG.run;
        Api.clearCache(); // the test asks the server again, it does not read what is kept in memory
        DG.steps = Api.steps(true);
        DG.busy = true;
        Api.runSteps(DG.steps, function () { return DG.run === id; }, diagDraw, function () {
            DG.busy = false;
            diagDraw();
        });
    }

    screens.diag = {
        el: $('s-diag'),
        enter: function () {
            $('dg-title').innerHTML = U.esc(T('diag.title'));
            $('dg-sub').innerHTML = U.esc(Playlists.label(Api.account) + ' · ' + (Api.account.type === 'm3u' ? T('diag.m3u') : T('diag.xtream')));
            diagStart();
        },
        leave: function () {
            DG.run++; // gives up the test in progress
            DG.busy = false;
        },
        onKey: function (k) {
            if (k === K.BACK) { back(); } else if (k === K.ENTER && !DG.busy) { diagStart(); }
            return true;
        }
    };

    // ---------------------------------------------------------------- terms and conditions
    // Short form of TERMS.md, which holds the full text. Keep the two in step.
    screens.terms = {
        el: $('s-terms'),
        enter: function () {
            var html = '', i;
            for (i = 1; i <= 5; i++) {
                html += '<div class="tm-h">' + U.esc(T('terms.h' + i)) + '</div><div class="tm-p">' + U.esc(T('terms.p' + i)) + '</div>';
            }
            $('tm-title').innerHTML = U.esc(T('set.terms'));
            $('tm-text').innerHTML = html;
            $('tm-hint').innerHTML = Legend([['back', 'k.back']]);
        },
        onKey: function (k) {
            if (k === K.BACK || k === K.ENTER) { back(); }
            return true;
        }
    };

    // ---------------------------------------------------------------- activation
    function itemActivate(item) {
        var mem = tabMem();
        mem.item = itemsGrid().index;
        if (B.tab === 'live') {
            return go('player', { queue: B.list.items.map(function (c) { return { kind: 'live', id: c.id, name: c.name }; }), index: B.list.index });
        }
        if (item.kind === 'series') { // an episode from "Reprendre"
            return go('player', { queue: [{ kind: 'series', id: item.id, ext: item.ext, name: item.name, icon: item.icon }], index: 0, startMs: item.t * 1000 });
        }
        if (B.tab === 'vod') { return go('detail', item); }
        go('series', item);
    }

    screens.browse = {
        el: $('s-browse'),
        enter: function (arg) {
            var tab = (arg && arg.tab) || 'live';
            browseBuild();
            B.zone = 'cats';
            selectTab(tab);
        },
        resume: function () {
            var cat, removed;
            screens.browse.el.className = 'screen active tab-' + B.tab;
            if (B.tab === 'live') { // back from full screen: the list follows the channel that was reached there
                B.list.update();
                return scheduleEpg();
            }
            removed = syncResumeCat();
            cat = B.cats.current();
            if (removed) {
                loadItems(0);
            } else if (cat && (cat.id === '@resume' || cat.id === '@fav')) {
                loadItems(Math.min(itemsGrid().index, Math.max(0, (cat.id === '@fav' ? QP.favs : Resume).list(B.tab).length - 1)));
            } else {
                itemsGrid().redraw();
            }
        },
        leave: pvStop,
        onKey: function (k) {
            var grid = itemsGrid(), cat;
            if (B.zone === 'cats') {
                cat = B.cats.current();
                if (k === K.UP) {
                    if (B.cats.move(0, -1)) { scheduleCatLoad(); }
                } else if (k === K.DOWN) {
                    if (B.cats.move(0, 1)) { scheduleCatLoad(); }
                } else if (k === K.CHUP || k === K.CHDOWN) {
                    B.cats.page(k === K.CHUP ? -1 : 1);
                    scheduleCatLoad();
                } else if (k === K.ENTER && cat && cat.id === '@search') {
                    search();
                } else if (k === K.ENTER && cat && cat.id === '@sort') {
                    sortNext();
                } else if (k === K.RIGHT || k === K.ENTER) {
                    if (grid.items.length) { setZone('items'); }
                } else if (k === K.BACK) {
                    back(); // home
                }
                return true;
            }

            // items
            if (k === K.LEFT) {
                if (!grid.move(-1, 0)) { setZone('cats'); }
            } else if (k === K.RIGHT) {
                grid.move(1, 0);
            } else if (k === K.UP) {
                grid.move(0, -1);
            } else if (k === K.DOWN) {
                grid.move(0, 1);
            } else if (k === K.CHUP || k === K.CHDOWN) {
                grid.page(k === K.CHUP ? -1 : 1);
            } else if (k === K.ENTER) {
                if (grid.current()) { itemActivate(grid.current()); }
                return true;
            } else if (k === K.BACK) {
                setZone('cats');
                return true;
            } else {
                return true;
            }
            if (B.tab === 'live') { scheduleEpg(); }
            return true;
        }
    };

    // ================================================================ settings
    // Its own screen: the sections on the left, the lines of the current section on the right.
    var ST = { zone: 'cats', built: false, cats: null, list: null };

    function renderSection(c) { return '<div class="cat">' + Icon(c.icon, 32) + U.esc(c.name) + '</div>'; }

    function renderSetting(s) {
        return '<div class="set">' + Icon(s.id, 40) + '<span class="set-l">' + U.esc(s.label) + '</span><span class="set-v">' + U.esc(s.value || '') + '</span></div>';
    }

    function settingsZone(zone) {
        ST.zone = zone;
        ST.cats.setFocused(zone === 'cats');
        ST.list.setFocused(zone === 'items');
    }

    function deviceInfo() {
        return ['QPlayTV ' + VERSION].concat(Platform.deviceInfo()).join('<br>');
    }

    // Name of the player chosen for live TV ('engLive') or for films and series ('engVod')
    function engineName(key) {
        var list = Platform.engines(), id = Store.get(key, '');
        return T('set.eng.' + (list.indexOf(id) < 0 ? list[0] : id));
    }

    function engineNext(key) {
        var list = Platform.engines(), i = list.indexOf(Store.get(key, ''));
        Store.set(key, list[((i < 0 ? 0 : i) + 1) % list.length]);
    }

    // The settings are sorted in a few sections, listed on the left like the categories of the other
    // screens: every section fits on the screen, nothing is hidden below the last line.
    function settingsSections() {
        return [
            { id: 'general', name: T('set.sec.general'), icon: 'settings' },
            { id: 'playback', name: T('set.sec.playback'), icon: 'play' },
            { id: 'tools', name: T('set.sec.tools'), icon: 'diag' },
            { id: 'about', name: T('set.sec.about'), icon: 'terms' }
        ];
    }

    function settingsItems(section) {
        var a = Api.account, fmt = Store.get('liveFmt', Platform.liveFormat), e = expiry(Api.info ? Api.info.exp : undefined), items;
        if (section === 'playback') {
            items = [{ id: 'fmt', label: T('set.fmt'), value: fmt === 'ts' ? 'MPEG-TS' : 'HLS (m3u8)' }];
            if (Platform.engines().length > 1) { // a choice only where the device has two players
                items.push({ id: 'englive', label: T('set.englive'), value: engineName('engLive') },
                    { id: 'engvod', label: T('set.engvod'), value: engineName('engVod') });
            }
            items.push({ id: 'autonext', label: T('set.autonext'), value: T(Store.get('autoNext', true) ? 'set.on' : 'set.off') });
            return items;
        }
        if (section === 'tools') {
            return [
                { id: 'diag', label: T('set.diag'), value: '' },
                { id: 'history', label: T('set.history'), value: T('set.history.count', Resume.list('vod').length + Resume.list('series').length) }
            ];
        }
        if (section === 'about') { return [{ id: 'terms', label: T('set.terms'), value: '' }]; }
        return [
            { id: 'playlists', label: T('set.playlists'), value: Playlists.label(a) },
            { id: 'exp', label: T('set.exp'), value: e.text },
            { id: 'lang', label: T('set.lang'), value: T('lang.name') },
            { id: 'exit', label: T('set.exit'), value: '' }
        ];
    }

    // first: the section has just changed, the cursor goes back to its first line
    function settingsRender(first) {
        var section;
        $('st-title').className = 'ell t-settings';
        $('st-title').innerHTML = Icon('settings', 44) + U.esc(T('tab.settings'));
        ST.cats.setItems(settingsSections(), ST.cats.index);
        section = ST.cats.current().id;
        ST.list.setItems(settingsItems(section), first ? 0 : ST.list.index);
        // The facts about the device close the "about" section
        $('sett-info').innerHTML = section === 'about' ? deviceInfo() : '';
    }

    function settingsActivate(s) {
        if (s.id === 'playlists') {
            go('playlists', {});
        } else if (s.id === 'lang') {
            QP.i18n.next(); // kept for the next starts
            clock();
            settingsRender();
        } else if (s.id === 'fmt') {
            Store.set('liveFmt', Store.get('liveFmt', Platform.liveFormat) === 'ts' ? 'm3u8' : 'ts');
            settingsRender();
        } else if (s.id === 'englive' || s.id === 'engvod') {
            engineNext(s.id === 'englive' ? 'engLive' : 'engVod');
            settingsRender();
        } else if (s.id === 'autonext') {
            Store.set('autoNext', !Store.get('autoNext', true));
            settingsRender();
        } else if (s.id === 'diag') {
            go('diag', {});
        } else if (s.id === 'terms') {
            go('terms', {});
        } else if (s.id === 'history') {
            confirmBox(T('set.history.confirm'), function () {
                Resume.clear();
                settingsRender();
            });
        } else if (s.id === 'exit') {
            exitApp();
        }
    }

    screens.settings = {
        el: $('s-settings'),
        enter: function () {
            if (!ST.built) {
                ST.built = true;
                ST.cats = new VGrid($('st-cats'), { cols: 1, cw: 410, ch: 64, h: 896, render: renderSection });
                ST.list = new VGrid($('sett'), { cols: 1, cw: 1200, ch: 84, h: 672, render: renderSetting });
            }
            ST.cats.index = 0;
            settingsZone('cats');
            settingsRender(true);
        },
        resume: function () { settingsRender(); },
        onKey: function (k) {
            if (ST.zone === 'cats') {
                if (k === K.UP || k === K.DOWN) {
                    if (ST.cats.move(0, k === K.UP ? -1 : 1)) { settingsRender(true); }
                } else if (k === K.RIGHT || k === K.ENTER) {
                    settingsZone('items');
                } else if (k === K.BACK) {
                    back(); // home
                }
                return true;
            }
            if (k === K.UP) {
                ST.list.move(0, -1);
            } else if (k === K.DOWN) {
                ST.list.move(0, 1);
            } else if (k === K.ENTER) {
                if (ST.list.current()) { settingsActivate(ST.list.current()); }
            } else if (k === K.LEFT || k === K.BACK) {
                settingsZone('cats');
            }
            return true;
        }
    };

    // ================================================================ movie detail
    var D = { item: null, btns: [], idx: 0, ext: '' };

    function setImg(id, url) {
        var el = $(id);
        el.style.visibility = 'hidden';
        el.onload = function () { el.style.visibility = 'visible'; };
        el.onerror = function () { el.style.visibility = 'hidden'; };
        if (url) { el.src = url; } else { el.removeAttribute('src'); }
    }

    // Buttons: play (or resume and start again), then the favourite heart
    function detailButtons() {
        var r = Resume.get('vod', D.item.id), html = '', i, b, fav = QP.favs.has('vod', D.item.id);
        D.btns = r && r.t > 30 ? [{ label: T('detail.resume', U.fmtTime(r.t)), start: r.t * 1000, icon: 'play' }, { label: T('detail.start'), start: 0, icon: 'replay' }] : [{ label: T('detail.play'), start: 0, icon: 'play' }];
        D.btns.push({ fav: true, label: T(fav ? 'detail.fav.on' : 'detail.fav.off'), icon: fav ? 'fav' : 'favoff' });
        D.idx = Math.min(D.idx, D.btns.length - 1);
        for (i = 0; i < D.btns.length; i++) {
            b = D.btns[i];
            html += '<span class="btn' + (i === 0 ? ' main' : '') + (b.fav ? ' heart' + (fav ? ' on' : '') : '') + (i === D.idx ? ' focus' : '') + '">' + Icon(b.icon, 34) + U.esc(b.label) + '</span>';
        }
        $('d-btns').innerHTML = html;
        // How far the film was watched
        $('d-prog').className = r && r.t > 30 && r.d > 0 ? 'on' : '';
        $('d-progfill').className = 'w' + (r && r.d > 0 ? Math.max(0, Math.min(100, Math.round(r.t * 100 / r.d))) : 0);
    }

    // Five stars for a mark out of ten, the mark itself, then year, duration and genre
    function detailMeta(info) {
        var html = '', half = Math.round(info.rating), i, min;
        if (info.rating > 0) {
            html += '<span class="d-stars">';
            for (i = 1; i <= 5; i++) { html += Icon(half >= i * 2 ? 'star' : (half >= i * 2 - 1 ? 'starhalf' : 'staroff'), 36); }
            html += '</span><span class="d-rate">' + info.rating.toFixed(1) + '</span>';
        }
        if (info.year) { html += '<span class="d-year">' + U.esc(info.year) + '</span>'; }
        if (info.duration > 0) {
            min = Math.round(info.duration / 60);
            html += '<span class="d-time">' + Icon('time', 30) + (min >= 60 ? Math.floor(min / 60) + ' h ' + U.pad2(min % 60) : min + ' min') + '</span>';
        }
        if (info.genre) { html += '<span class="d-genre">' + U.esc(info.genre) + '</span>'; }
        return html;
    }

    screens.detail = {
        el: $('s-detail'),
        enter: function (item) {
            D.item = item;
            D.idx = 0;
            D.ext = item.ext || 'mp4';
            $('d-title').innerHTML = U.esc(item.name);
            $('d-meta').innerHTML = detailMeta({ rating: item.rating || 0 });
            $('d-plot').innerHTML = '';
            $('d-cast').innerHTML = '';
            setImg('d-poster', item.icon);
            setImg('d-bg', '');
            detailButtons();
            Api.vodInfo(item.id, function (err, info) {
                if (err || D.item !== item || topScreen() !== screens.detail) { return; }
                if (info.ext) { D.ext = info.ext; }
                if (!info.rating) { info.rating = item.rating || 0; }
                $('d-meta').innerHTML = detailMeta(info);
                $('d-plot').innerHTML = U.esc(info.plot);
                $('d-cast').innerHTML = U.esc((info.director ? T('detail.by', info.director) : '') + (info.cast ? T('detail.with', info.cast) : ''));
                if (info.poster && info.poster !== item.icon) { setImg('d-poster', info.poster); }
                setImg('d-bg', info.backdrop);
            });
        },
        resume: function () { detailButtons(); },
        onKey: function (k) {
            var item = D.item;
            if (k === K.LEFT) {
                D.idx = Math.max(0, D.idx - 1);
                detailButtons();
            } else if (k === K.RIGHT) {
                D.idx = Math.min(D.btns.length - 1, D.idx + 1);
                detailButtons();
            } else if (k === K.ENTER && D.btns[D.idx].fav) {
                QP.favs.toggle({ kind: 'vod', id: item.id, name: item.name, icon: item.icon, rating: item.rating || 0, ext: D.ext });
                detailButtons();
            } else if (k === K.ENTER || k === K.PLAY || k === K.PLAYPAUSE) {
                go('player', { queue: [{ kind: 'vod', id: item.id, ext: D.ext, name: item.name, icon: item.icon }], index: 0, startMs: D.btns[D.btns[D.idx].fav ? 0 : D.idx].start });
            } else if (k === K.BACK) {
                back();
            }
            return true;
        }
    };

    // ================================================================ series
    var S = { item: null, info: null, zone: 'seasons', built: false, seasons: null, episodes: null, timer: null };

    function renderSeason(s) { return '<div class="sea">' + U.esc(T('series.season', s.num)) + '</div>'; }

    function renderEpisode(e) {
        return '<div class="ep"><span class="ep-n">E' + U.pad2(e.num) + '</span><span class="ep-t">' + U.esc(e.title || T('series.episode', e.num)) + '</span>' +
            '<span class="ep-d">' + (e.duration ? Math.round(e.duration / 60) + ' min' : '') + '</span>' + resumeBar('series', e.id, 'ep-bar') + '</div>';
    }

    function seriesZone(zone) {
        S.zone = zone;
        S.seasons.setFocused(zone === 'seasons');
        S.episodes.setFocused(zone === 'episodes');
    }

    function seriesShowEpisodes() {
        var season = S.seasons.current();
        S.episodes.setItems(season ? season.episodes : [], 0);
    }

    function seriesPlay() {
        var season = S.seasons.current(), queue, r, episode = S.episodes.current();
        if (!season || !episode) { return; }
        queue = season.episodes.map(function (e) {
            return { kind: 'series', id: e.id, ext: e.ext, name: S.item.name, sub: 'S' + season.num + ' E' + U.pad2(e.num) + (e.title ? ' · ' + e.title : ''), icon: S.item.icon };
        });
        r = Resume.get('series', episode.id);
        go('player', { queue: queue, index: S.episodes.index, startMs: r && r.t > 30 ? r.t * 1000 : 0 });
    }

    screens.series = {
        el: $('s-series'),
        enter: function (item) {
            if (!S.built) {
                S.built = true;
                S.seasons = new VGrid($('se-seasons'), { cols: 1, cw: 290, ch: 74, h: 888, render: renderSeason });
                S.episodes = new VGrid($('se-episodes'), { cols: 1, cw: 1060, ch: 90, h: 900, render: renderEpisode });
            }
            S.item = item;
            S.info = null;
            S.seasons.setItems([]);
            S.episodes.setItems([]);
            seriesZone('seasons');
            $('se-title').innerHTML = U.esc(item.name);
            $('se-meta').innerHTML = U.esc([item.rating > 0 ? '★ ' + item.rating.toFixed(1) : '', item.year && item.year !== '1970' ? item.year : '', item.genre].filter(function (x) { return !!x; }).join('  ·  '));
            $('se-plot').innerHTML = U.esc(item.plot);
            $('se-msg').innerHTML = U.esc(T('loading'));
            setImg('se-poster', item.icon);
            Api.seriesInfo(item.id, function (err, info) {
                if (S.item !== item || topScreen() !== screens.series) { return; }
                if (err) {
                    $('se-msg').innerHTML = U.esc(U.errMsg(err));
                    return;
                }
                S.info = info;
                $('se-msg').innerHTML = info.seasons.length ? '' : U.esc(T('series.none'));
                if (info.plot) { $('se-plot').innerHTML = U.esc(info.plot); }
                S.seasons.setItems(info.seasons, 0);
                seriesShowEpisodes();
                if (info.seasons.length === 1) { seriesZone('episodes'); }
            });
        },
        resume: function () { S.episodes.redraw(); },
        leave: function () { clearTimeout(S.timer); },
        onKey: function (k) {
            if (k === K.BACK) {
                back();
                return true;
            }
            if (S.zone === 'seasons') {
                if (k === K.UP || k === K.DOWN) {
                    if (S.seasons.move(0, k === K.UP ? -1 : 1)) { seriesShowEpisodes(); }
                } else if ((k === K.RIGHT || k === K.ENTER) && S.episodes.items.length) {
                    seriesZone('episodes');
                }
                return true;
            }
            if (k === K.UP) { S.episodes.move(0, -1); } else if (k === K.DOWN) { S.episodes.move(0, 1); } else if (k === K.CHUP || k === K.CHDOWN) {
                S.episodes.page(k === K.CHUP ? -1 : 1);
            } else if (k === K.LEFT) {
                seriesZone('seasons');
            } else if (k === K.ENTER || k === K.PLAY || k === K.PLAYPAUSE) {
                seriesPlay();
            }
            return true;
        }
    };

    // ================================================================ player
    var PL = { q: [], i: 0, live: false, pos: 0, dur: 0, ready: false, osdTimer: null, seekTarget: null, seekTimer: null, seekCount: 0, lastSave: 0,
        retries: 0, retryTimer: null, zapTimer: null, subTimer: null, menu: null, menuIdx: 0, subIndex: -1, failed: false };

    var MAX_RETRIES = 3;

    function plItem() { return PL.q[PL.i]; }

    function plMsg(text) { $('p-msg').innerHTML = U.esc(text || ''); }

    function plDrawOsd() {
        var shown = PL.seekTarget !== null ? PL.seekTarget : PL.pos;
        if (PL.shownPaused !== Player.isPaused()) { // redrawn only when it changes
            PL.shownPaused = Player.isPaused();
            $('p-state').className = PL.shownPaused ? 'paused' : '';
            $('p-state').innerHTML = Icon(PL.shownPaused ? 'pause' : 'play', 44);
        }
        $('p-cur').innerHTML = U.fmtTime(shown / 1000);
        $('p-dur').innerHTML = PL.dur ? U.fmtTime(PL.dur / 1000) : '';
        $('p-fill').style.width = (PL.dur ? Math.min(100, shown * 100 / PL.dur) : 0) + '%';
    }

    function plShowOsd(sticky) {
        $('p-osd').classList.add('on');
        plDrawOsd();
        clearTimeout(PL.osdTimer);
        if (!sticky) { PL.osdTimer = setTimeout(plHideOsd, 5000); }
    }

    function plHideOsd() {
        clearTimeout(PL.osdTimer);
        if (Player.isPaused()) { return; } // keep it while paused
        $('p-osd').classList.remove('on');
    }

    function plOsdVisible() { return $('p-osd').classList.contains('on'); }

    function plTitles() {
        var it = plItem();
        $('p-title').innerHTML = U.esc(it.name);
        $('p-sub').innerHTML = U.esc(it.sub || '');
        $('p-hint').innerHTML = Legend(PL.live ?
            [[['up', 'down'], 'p.k.zap'], ['ok', 'p.k.options'], ['back', 'p.k.list']] :
            [[['left', 'right'], 'p.k.seek'], ['ok', 'p.k.pause'], ['up', 'p.k.options'], ['back', 'p.k.exit']]);
        $('p-live').innerHTML = U.esc(T('p.live'));
        PL.shownPaused = null;
        if (PL.live) {
            epgGet({ id: it.id }, function (list) {
                var now = new Date().getTime() / 1000, i;
                if (plItem() !== it) { return; }
                for (i = 0; i < list.length; i++) {
                    if (list[i].start <= now && list[i].stop > now) {
                        $('p-sub').innerHTML = U.esc(U.fmtClock(new Date(list[i].start * 1000)) + ' – ' + U.fmtClock(new Date(list[i].stop * 1000)) + '  ' + list[i].title);
                        return;
                    }
                }
            });
        }
    }

    function plSubtitle(text, durationMs) {
        var el = $('p-subs');
        clearTimeout(PL.subTimer);
        text = String(text || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '');
        el.innerHTML = U.esc(text).replace(/\n/g, '<br>');
        if (text) { PL.subTimer = setTimeout(function () { el.innerHTML = ''; }, durationMs || 3000); }
    }

    function plSave() {
        var it = plItem();
        if (!it || PL.live || !PL.ready) { return; }
        PL.lastSave = PL.pos;
        if (PL.pos < 30000) { return; }
        if (PL.dur && PL.pos > PL.dur * 0.95) { return Resume.remove(it.kind, it.id); }
        Resume.set({ kind: it.kind, id: it.id, ext: it.ext, name: it.sub ? it.name + ' — ' + it.sub : it.name, icon: it.icon || '', t: Math.floor(PL.pos / 1000), d: Math.floor(PL.dur / 1000) });
    }

    function plReset(startMs, ready) {
        clearTimeout(PL.retryTimer);
        clearTimeout(PL.seekTimer);
        PL.pos = startMs || 0;
        PL.dur = 0;
        PL.ready = ready;
        PL.failed = false;
        PL.streaming = true;
        PL.seekTarget = null;
        PL.lastSave = PL.pos;
        PL.subIndex = -1;
        plSubtitle('');
        plMenuClose();
        plTitles();
        plMsg(ready ? '' : T('loading'));
        plShowOsd(!ready);
    }

    function plStart(startMs) {
        var it = plItem();
        plReset(startMs, false);
        Player.open(Api.streamUrl(it.kind, it.id, PL.live ? Store.get('liveFmt', Platform.liveFormat) : it.ext), plCallbacks(startMs), Store.get(PL.live ? 'engLive' : 'engVod', ''));
    }

    // The channel already plays in the preview window: same stream, full screen, nothing reopened
    function plAdopt() {
        plReset(0, PV.ready);
        Player.setCallbacks(plCallbacks(0));
        Player.setRect(null);
        plApplyAspect();
    }

    function plCallbacks(startMs) {
        return {
            startMs: startMs || 0,
            onReady: function () {
                PL.ready = true;
                PL.retries = 0;
                PL.dur = Player.getDuration();
                plApplyAspect();
                plMsg('');
                plShowOsd();
            },
            onTime: function (ms) {
                PL.pos = ms;
                if (!PL.dur) { PL.dur = Player.getDuration(); }
                if (plOsdVisible()) { plDrawOsd(); }
                if (Math.abs(PL.pos - PL.lastSave) >= 10000) { plSave(); }
            },
            onBuffer: function (active, percent) {
                if (PL.ready) { plMsg(active ? T('p.buffering') + (percent ? ' ' + percent + ' %' : '') : ''); }
            },
            onEnd: plEnded,
            onError: plError,
            onSubtitle: plSubtitle
        };
    }

    function plRetry(reason) {
        PL.streaming = false;
        if (PL.retries >= MAX_RETRIES) {
            PL.failed = true;
            plMsg(T('p.failed', reason));
            plShowOsd(true);
            return;
        }
        PL.retries++;
        plMsg(T('p.reconnect', PL.retries, MAX_RETRIES));
        Player.stop();
        clearTimeout(PL.retryTimer);
        PL.retryTimer = setTimeout(function () { plStart(PL.live ? 0 : PL.pos); }, 1500);
    }

    function plError(text) {
        if (PL.live) { return plRetry(text); }
        PL.failed = true;
        plMsg(T('p.failed', text));
        plShowOsd(true);
    }

    function plEnded() {
        var it = plItem();
        if (PL.live) { return plRetry(T('p.ended')); }
        Resume.remove(it.kind, it.id);
        if (it.kind === 'series' && PL.i < PL.q.length - 1 && Store.get('autoNext', true)) {
            PL.i++;
            return plStart(0);
        }
        PL.ready = false; // nothing to save
        back();
    }

    function plExit() {
        plSave();
        back();
    }

    function plSeek(deltaMs) {
        var base, max;
        if (PL.live || !PL.ready) { return; }
        PL.seekCount++;
        if (PL.seekCount > 12) { deltaMs *= 6; } else if (PL.seekCount > 5) { deltaMs *= 3; }
        base = PL.seekTarget !== null ? PL.seekTarget : PL.pos;
        max = PL.dur ? Math.max(0, PL.dur - 5000) : base + deltaMs;
        PL.seekTarget = Math.max(0, Math.min(max, base + deltaMs));
        plShowOsd();
        clearTimeout(PL.seekTimer);
        PL.seekTimer = setTimeout(function () {
            var target = PL.seekTarget;
            PL.seekTarget = null;
            PL.seekCount = 0;
            PL.pos = target;
            Player.seekTo(target);
            plDrawOsd();
        }, 700);
    }

    function plZap(d) {
        var n = PL.q.length;
        if (n < 2) { return; }
        PL.i = (PL.i + d + n) % n;
        PL.retries = 0;
        PL.streaming = false;
        Player.stop();
        plTitles();
        plMsg('');
        plShowOsd(true);
        clearTimeout(PL.zapTimer);
        PL.zapTimer = setTimeout(function () { plStart(0); }, 400); // fast zapping opens one connection, not ten
    }

    function plQueueMove(d) {
        if (plItem().kind !== 'series' || PL.i + d < 0 || PL.i + d >= PL.q.length) { return; }
        plSave();
        PL.i += d;
        plStart(0);
    }

    // ---------------------------------------------------------------- tracks menu
    // Shape of the picture and size of the subtitles: choices of the user, kept between two starts
    var SUB_SIZES = ['s', 'm', 'l', 'xl'];
    var MENU_ICONS = { audio: 'audio', text: 'subs', aspect: 'aspect', subsize: 'subsize' };

    function plAspect() {
        var list = Player.getAspects(), mode = Store.get('aspect', 'fit');
        return list.indexOf(mode) < 0 ? 'fit' : mode;
    }

    // The preview window always shows the whole picture: the chosen shape is for the full screen
    function plApplyAspect() { if (PL.ready) { Player.setAspect(plAspect()); } }

    function plApplySubSize() { $('p-subs').className = 'sub-' + Store.get('subSize', 'm'); }

    function plMenuOpen() {
        var tracks = Player.getTracks(), entries = [], i, aspects = Player.getAspects();
        for (i = 0; i < tracks.audio.length; i++) {
            entries.push({ head: i === 0 ? T('p.audio') : '', label: tracks.audio[i].label, on: tracks.audio[i].current, type: 'audio', index: tracks.audio[i].index });
        }
        if (tracks.text.length) {
            entries.push({ head: T('p.subs'), label: T('p.subs.off'), on: PL.subIndex < 0, type: 'text', index: -1 });
            for (i = 0; i < tracks.text.length; i++) {
                entries.push({ head: '', label: tracks.text[i].label, on: PL.subIndex === tracks.text[i].index, type: 'text', index: tracks.text[i].index });
            }
        }
        for (i = 0; aspects.length > 1 && i < aspects.length; i++) {
            entries.push({ head: i === 0 ? T('p.aspect') : '', label: T('p.aspect.' + aspects[i]), on: plAspect() === aspects[i], type: 'aspect', index: aspects[i] });
        }
        for (i = 0; i < SUB_SIZES.length; i++) {
            entries.push({ head: i === 0 ? T('p.subsize') : '', label: T('p.subsize.' + SUB_SIZES[i]), on: Store.get('subSize', 'm') === SUB_SIZES[i], type: 'subsize', index: SUB_SIZES[i] });
        }
        PL.menu = entries;
        PL.menuIdx = 0;
        plMenuDraw();
        $('p-menu').classList.add('on');
    }

    function plMenuDraw() {
        var html = '<div class="pm-t">' + U.esc(T('p.options')) + '</div>', i, e;
        for (i = 0; i < PL.menu.length; i++) {
            e = PL.menu[i];
            if (e.head) { html += '<div class="pm-h">' + Icon(MENU_ICONS[e.type], 30) + U.esc(e.head) + '</div>'; }
            html += '<div class="pm-i' + (e.on ? ' on' : '') + (i === PL.menuIdx ? ' focus' : '') + '">' + U.esc(e.label) + Icon('check', 30) + '</div>';
        }
        $('p-menu').innerHTML = html;
        // A long menu follows the cursor
        e = $('p-menu').querySelector('.focus');
        $('p-menu').scrollTop = e ? Math.max(0, e.offsetTop - 480) : 0;
    }

    function plMenuClose() {
        PL.menu = null;
        $('p-menu').classList.remove('on');
    }

    function plMenuKey(k) {
        var e, i, ok;
        if (k === K.UP) {
            PL.menuIdx = Math.max(0, PL.menuIdx - 1);
            plMenuDraw();
        } else if (k === K.DOWN) {
            PL.menuIdx = Math.min(PL.menu.length - 1, PL.menuIdx + 1);
            plMenuDraw();
        } else if (k === K.ENTER) {
            e = PL.menu[PL.menuIdx];
            if (e.type === 'aspect') {
                Store.set('aspect', e.index);
                ok = Player.setAspect(e.index);
            } else if (e.type === 'subsize') {
                Store.set('subSize', e.index);
                plApplySubSize();
                ok = true;
            } else {
                ok = e.type === 'audio' ? Player.setAudio(e.index) : Player.setSubtitle(e.index);
            }
            if (!ok) { return toast(T('p.track.refused')); }
            if (e.type === 'text') {
                PL.subIndex = e.index;
                if (e.index < 0) { plSubtitle(''); }
            }
            for (i = 0; i < PL.menu.length; i++) {
                if (PL.menu[i].type === e.type) { PL.menu[i].on = PL.menu[i] === e; }
            }
            plMenuDraw();
        } else if (k === K.BACK || k === K.LEFT) {
            plMenuClose();
        }
    }

    screens.player = {
        el: $('s-player'),
        enter: function (arg) {
            PL.q = arg.queue;
            PL.i = arg.index || 0;
            PL.live = plItem().kind === 'live';
            PL.retries = 0;
            PL.seekCount = 0;
            document.documentElement.classList.add('playing');
            plApplySubSize();
            screens.player.el.className = 'screen active' + (PL.live ? ' live' : '');
            clearTimeout(PV.timer);
            if (PL.live && PV.id === plItem().id && !PV.failed) {
                PV.id = null;
                plAdopt();
            } else {
                PV.id = null;
                plStart(arg.startMs || 0);
            }
        },
        leave: function () {
            clearTimeout(PL.osdTimer);
            clearTimeout(PL.seekTimer);
            clearTimeout(PL.retryTimer);
            clearTimeout(PL.zapTimer);
            clearTimeout(PL.subTimer);
            plMenuClose();
            plMsg('');
            $('p-subs').innerHTML = '';
            $('p-osd').classList.remove('on');
            if (PL.live) { B.list.index = PL.i; } // the queue is the channel list
            if (PL.live && PL.streaming) {
                // Back to the list: the stream goes on in the preview window
                PV.id = plItem().id;
                PV.ready = PL.ready;
                PV.failed = false;
                Player.setCallbacks(pvCallbacks());
                Player.setAspect('fit');
                Player.setRect(PV_RECT);
                pvMsg(PV.ready ? '' : T('loading'));
            } else {
                Player.stop();
                document.documentElement.classList.remove('playing');
            }
        },
        onKey: function (k) {
            if (PL.menu) {
                plMenuKey(k);
                return true;
            }
            if (k === K.BACK || k === K.STOP) {
                plExit();
                return true;
            }
            if (k === K.INFO || k === K.TOOLS || k === K.YELLOW) {
                plMenuOpen();
                return true;
            }

            if (PL.live) {
                if (k === K.UP || k === K.CHDOWN) { plZap(-1); } else if (k === K.DOWN || k === K.CHUP) { plZap(1); } else if (k === K.ENTER) {
                    if (PL.failed) {
                        PL.retries = 0;
                        plStart(0);
                    } else if (plOsdVisible() && PL.ready) {
                        plMenuOpen();
                    } else {
                        plShowOsd();
                    }
                }
                return true;
            }

            if (k === K.ENTER || k === K.PLAYPAUSE) {
                if (PL.failed) {
                    plStart(PL.pos);
                } else if (PL.ready) {
                    Player.toggle();
                    plShowOsd();
                }
            } else if (k === K.PLAY) {
                Player.play();
                plShowOsd();
            } else if (k === K.PAUSE) {
                Player.pause();
                plShowOsd();
            } else if (k === K.LEFT) {
                plSeek(-10000);
            } else if (k === K.RIGHT) {
                plSeek(10000);
            } else if (k === K.RW) {
                plSeek(-60000);
            } else if (k === K.FF) {
                plSeek(60000);
            } else if (k === K.UP) {
                plMenuOpen();
            } else if (k === K.DOWN) {
                plShowOsd();
            } else if (k === K.NEXT) {
                plQueueMove(1);
            } else if (k === K.PREV) {
                plQueueMove(-1);
            }
            return true;
        }
    };

    // A picture that does not load is hidden. One listener for all of them: a Samsung TV refuses an
    // onerror="..." attribute, like every script written in the page.
    document.addEventListener('error', function (e) {
        var el = e.target;
        if (el && el.tagName === 'IMG' && !el.onerror) { el.style.visibility = 'hidden'; }
    }, true);

    // ================================================================ keys
    document.addEventListener('keydown', function (e) {
        var typing = document.activeElement && document.activeElement.tagName === 'INPUT';
        var k = Platform.mapKey(e, typing), screen = topScreen(), handled;
        if (overlay.active) {
            handled = overlayKey(k);
        } else if (screen) {
            handled = screen.onKey(k);
        }
        if (handled) { e.preventDefault(); }
    }, false);

    // The TV sends the application to the background (Home key, another source) and back
    function onVisibility() {
        var hidden = document.hidden === undefined ? document.webkitHidden : document.hidden;
        if (topScreen() === screens.browse) { // the preview does not keep a connection open in the background
            if (hidden) { pvStop(); } else { pvSchedule(); }
            return;
        }
        if (topScreen() !== screens.player) { return; }
        if (hidden) {
            plSave();
            Player.suspend();
        } else {
            Player.restore();
        }
    }

    // Older WebKit (2015-2016 TVs) only knows the prefixed event
    document.addEventListener(document.hidden === undefined ? 'webkitvisibilitychange' : 'visibilitychange', onVisibility, false);

    // ================================================================ boot
    // The layout is drawn for 1920x1080: HD models (1280x720) and browser windows get it scaled.
    // The on-screen keyboard of a TV makes the window shorter: the scale must not follow (the whole page
    // would shrink). The page keeps its size and moves up when the field being typed in would be hidden.
    var fullH = 0, fullW = 0;

    function fit() {
        var w = window.innerWidth, h = window.innerHeight, active = document.activeElement;
        var typing = active && active.tagName === 'INPUT', scale, t, shift = 0, y = 0, el;
        if (w !== fullW || h > fullH || !typing) { // not the keyboard: a real change of size
            fullW = w;
            fullH = h;
        }
        scale = Math.min(fullW / 1920, fullH / 1080);
        if (!scale || Math.abs(scale - 1) < 0.001) { scale = 1; }
        if (typing && h < fullH) {
            for (el = active; el && el.id !== 'app'; el = el.offsetParent) { y += el.offsetTop; }
            shift = Math.max(0, (y + active.offsetHeight + 60) * scale - h);
        }
        t = (shift ? 'translate(0,' + (-Math.round(shift)) + 'px) ' : '') + (scale === 1 ? '' : 'scale(' + scale + ')');
        $('app').style.webkitTransform = t;
        $('app').style.transform = t;
        window.scrollTo(0, 0); // some TVs scroll the page to the field by themselves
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

    function boot() {
        var list = Playlists.all();
        fit();
        window.addEventListener('resize', fit, false);
        // The keyboard opens and closes with the focus of a field
        document.addEventListener('focus', function () { setTimeout(fit, 0); }, true);
        document.addEventListener('blur', function () { setTimeout(fit, 0); }, true);
        Platform.init();
        clock();
        setInterval(clock, 20000);

        if (!list.length) { return go('login', {}); }         // nothing yet: add one
        if (list.length > 1) { return go('playlists', {}); }  // several: which one?

        $('boot-msg').innerHTML = U.esc(T(list[0].type === 'm3u' ? 'add.loading.m3u' : 'connecting'));
        openPlaylist(list[0], false, function (message) { go('playlists', { message: message }); });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot, false);
    } else {
        boot();
    }
})();
