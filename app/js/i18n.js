// Language of the interface. The texts are in app/js/lang/, one file per language; QP.t('key', a, b)
// gives a text and replaces {0} and {1}.
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
var QP = window.QP || {};

(function () {
    'use strict';

    // Order of the list in the settings. A new language: its file in lang/, its line in index.html, its code here.
    var LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt', 'nl', 'pl', 'tr', 'ru'];
    var TEXT = QP.langs;
    var lang = QP.store.get('lang', null);

    if (LANGS.indexOf(lang) < 0) {
        // First start: the language of the TV when it is one of ours, English otherwise
        lang = String(window.navigator.language || '').slice(0, 2).toLowerCase();
        if (LANGS.indexOf(lang) < 0) { lang = 'en'; }
    }

    QP.i18n = {
        get: function () { return lang; },
        // Every language, under its own name: [{ code, name }]
        list: function () {
            return LANGS.map(function (code) { return { code: code, name: TEXT[code]['lang.name'] }; });
        },
        // The choice is kept for the next starts
        set: function (code) {
            if (LANGS.indexOf(code) < 0) { return; }
            lang = code;
            QP.store.set('lang', lang);
        },
        has: function (key) { return TEXT[lang].hasOwnProperty(key); }
    };

    QP.t = function (key, a, b) {
        var s = TEXT[lang].hasOwnProperty(key) ? TEXT[lang][key] : (TEXT.en.hasOwnProperty(key) ? TEXT.en[key] : key);
        if (a !== undefined) { s = s.replace('{0}', a); }
        if (b !== undefined) { s = s.replace('{1}', b); }
        return s;
    };
})();
