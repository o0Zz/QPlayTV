// Component: what comes over a screen. The short message at the bottom, the yes / no question, the
// question that asks for a text.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util, T = QP.t, K = QP.KEY;
    var $ = U.byId;

    // ================================================================ short message
    var toastTimer = null;

    function toast(text) {
        var el = $('toast');
        el.innerHTML = U.esc(text);
        el.classList.add('on');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { el.classList.remove('on'); }, 3500);
    }

    // ================================================================ questions
    var overlay = { active: false, mode: null, cb: null, bar: null, field: null };

    function overlayClose() {
        overlay.active = false;
        $('overlay').className = '';
        if (overlay.field) { overlay.field.blur(); }
    }

    // The cursor starts on "no": OK pressed twice by mistake deletes nothing
    function confirmBox(text, onYes) {
        if (!overlay.bar) { overlay.bar = new QP.ui.Bar($('ov-btns'), { onPick: function () { overlayKey(K.ENTER); } }); }
        overlay.active = true;
        overlay.mode = 'confirm';
        overlay.cb = onYes;
        $('ov-text').innerHTML = U.esc(text);
        overlay.bar.set([{ yes: true, label: T('yes') }, { label: T('no') }], 1);
        $('overlay').className = 'on';
    }

    function promptBox(text, value, onSubmit) {
        if (!overlay.field) { overlay.field = new QP.ui.Field($('ov-field'), { id: 'ov-input' }); }
        overlay.active = true;
        overlay.mode = 'prompt';
        overlay.cb = onSubmit;
        $('ov-text').innerHTML = U.esc(text);
        $('overlay').className = 'on prompt';
        overlay.field.set(value);
        overlay.field.edit();
    }

    function overlayKey(k) {
        var cb = overlay.cb, value;
        if (overlay.mode === 'prompt') {
            if (k === K.ENTER || k === K.IME_DONE) {
                value = overlay.field.box.value;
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
        if (overlay.bar.key(k)) { return true; }
        if (k === K.ENTER) {
            overlayClose();
            if (overlay.bar.current().yes) { cb(); }
        } else if (k === K.BACK) {
            overlayClose();
        }
        return true;
    }

    QP.ui = QP.ui || {};
    QP.ui.toast = toast;
    QP.ui.confirmBox = confirmBox;
    QP.ui.promptBox = promptBox;
    QP.ui.overlayActive = function () { return overlay.active; };
    QP.ui.overlayKey = overlayKey;
})();
