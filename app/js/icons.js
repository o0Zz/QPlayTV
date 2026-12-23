// Icons: Material Icons (Google), a font used by a very large number of applications.
// app/fonts/material-icons.otf holds only the glyphs listed here (3 KB). To add one: add its code point below and
// in tools/make-font.sh, then run that script. Licence: app/fonts/material-icons-LICENSE.txt
// ES5 only: this file runs on Tizen 2.3 (2015, WebKit) up to current models.
var QP = window.QP || {};

(function () {
    'use strict';

    // our name -> code point of the Material icon (its Material name in the comment)
    var CODES = {
        live: 'e387',       // live_tv
        vod: 'e40d',        // movie
        series: 'e6a5',     // video_library
        settings: 'e57f',   // settings
        search: 'e567',     // search
        resume: 'e4cc',     // play_circle
        all: 'e08f',        // apps
        folder: 'e2a3',     // folder
        playlists: 'e4d4',  // playlist_play
        lang: 'e366',       // language
        fmt: 'e30f',        // high_quality
        refresh: 'e514',    // refresh
        history: 'e314',    // history
        'delete': 'e1b9',   // delete
        exit: 'e4e3',       // power_settings_new
        add: 'e047',        // add
        exp: 'e23e',        // event
        play: 'e4cb',       // play_arrow
        replay: 'e523',     // replay
        conn: 'e486',       // people
        type: 'e1e5',       // dns
        link: 'e380',       // link
        englive: 'e387',    // live_tv
        engvod: 'e40d',     // movie
        autonext: 'e5bd',   // skip_next
        fav: 'e25b',        // favorite
        favoff: 'e25c',     // favorite_border
        star: 'e5f9',       // star
        starhalf: 'e5fc',   // star_half
        staroff: 'e5fa',    // star_border
        time: 'e556',       // schedule
        pause: 'e47c',      // pause
        subs: 'e619',       // subtitles
        audio: 'e0b6',      // audiotrack
        aspect: 'e0a3',     // aspect_ratio
        subsize: 'e2be',    // format_size
        check: 'e156',      // check
        ff: 'e258',         // fast_forward
        rw: 'e259',         // fast_rewind
        up: 'e356',         // keyboard_arrow_up
        down: 'e353',       // keyboard_arrow_down
        left: 'e354',       // keyboard_arrow_left
        right: 'e355',      // keyboard_arrow_right
        back: 'e092',       // arrow_back
        zap: 'e627',        // swap_vert
        sort: 'e5d2',       // sort
        diag: 'e424',       // network_check
        terms: 'e1bf'       // description
    };

    // size in pixels of the 1920x1080 layout. One class per size (".s40" in app.css), never a style attribute:
    // a Samsung TV ignores every style="..." written in the page (its default security policy).
    QP.icon = function (name, size) {
        if (!CODES.hasOwnProperty(name)) { return ''; }
        return '<span class="ic s' + size + '">&#x' + CODES[name] + ';</span>';
    };
})();
