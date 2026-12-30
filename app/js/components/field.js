// Component: a field of a form. A small label, then a text to type or a choice that OK changes.
// The field is built once and kept: a text being typed must not be drawn again.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
(function () {
    'use strict';

    var U = QP.util;

    // Field(el, { id, choice }): el becomes the field, id goes to the part that holds the value.
    // choice: nothing to type, the screen sets the text with set().
    // onPick(): a pointer clicked the field.
    function Field(el, o) {
        var self = this;
        this.el = el;
        this.choice = !!o.choice;
        el.innerHTML = '<label></label>' + (this.choice ? '<div class="field-v"></div>' :
            '<input type="text" autocomplete="off" spellcheck="false">');
        this.label = el.firstChild;
        this.box = el.lastChild;
        this.box.id = o.id;
        this.focused = false;
        this.draw();
        QP.ui.onClick(el, function () {
            if (!o.onPick) { return false; }
            o.onPick();
            return true;
        });
        // A pointer that clicks elsewhere ends the typing without a key: the field is drawn as it is now
        this.box.addEventListener('blur', function () { setTimeout(function () { self.draw(); }, 0); }, false);
    }

    Field.prototype.draw = function () {
        this.el.className = 'field' + (this.label.innerHTML ? '' : ' nolabel') + (this.focused ? ' focus' : '') + (this.editing() ? ' edit' : '');
    };

    Field.prototype.setLabel = function (text) {
        this.label.innerHTML = U.esc(text || '');
        this.draw();
    };

    // Grey example shown while a text field is empty
    Field.prototype.setHint = function (text) { this.box.placeholder = text; };

    Field.prototype.set = function (value) {
        if (this.choice) { this.box.innerHTML = U.esc(value); } else { this.box.value = value || ''; }
    };

    Field.prototype.get = function () { return this.choice ? '' : U.trim(this.box.value); };

    Field.prototype.setFocused = function (focused) {
        this.focused = focused;
        this.draw();
    };

    // The keyboard of the TV is open on this field
    Field.prototype.editing = function () { return !this.choice && document.activeElement === this.box; };

    Field.prototype.edit = function () {
        if (!this.choice) { this.box.focus(); }
        this.draw();
    };

    Field.prototype.blur = function () {
        if (!this.choice) { this.box.blur(); }
        this.draw();
    };

    QP.ui = QP.ui || {};
    QP.ui.Field = Field;
})();
