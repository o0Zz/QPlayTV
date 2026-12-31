# Architecture

How QPlayTV is built and why. Device specifics are in [samsung.md](samsung.md) and [lg.md](lg.md),
content sources in [protocol.md](protocol.md).

## What the application does

- **Playlists**: several, of two kinds, Xtream Codes (server, user, password) or M3U link. At
  start-up: no playlist, the add screen; one, it opens; several, a chooser with the last one
  preselected. The Playlists screen adds and deletes (Right targets the bin of a row).
  `app/js/defaults.js` can build one into the package to spare the typing on a remote.
- **Home**: four tiles, Live / Films / Series / Settings. Under the logo, the playlist name and
  the end of the subscription (orange under 30 days, red when passed). Next to the clock, a small
  button that reloads the catalogue.
- **Live**: channel list with a **video preview** of the focused channel and its programme guide.
  OK sends that same stream to full screen without reopening it. Back returns to the list while
  the stream keeps playing in the preview.
- **Films**: posters, rating and minimum age written on them (each one a choice of the settings, section
  "Posters"), sort by rating, name, year or age, details, resume. **Series**: seasons, episodes, next episode
  automatically, resume, and one button that goes on where the user stopped (episode in progress, else
  the one after the last watched, else the first).
- A film or an episode played to its end (or past 95 %) is marked as watched: a check on its poster or
  its line.
- **Favourites**: films from their page, channels from the first line of the live options.
- **Home**: under the tiles, up to five films and episodes left in progress; OK plays from the position.
- **Channel number**: digits typed in the channel list or in full screen go to that channel of the list
  (`components/numentry.js`): taken after 1.5 s, at once with OK, or as soon as the number is as long as
  the last one of the list. In full screen, `0` alone or the previous-channel key of the remote swaps with
  the channel watched before; the live options offer it too.
- **Start with the device** (setting, off by default, Android only): see `docs/android.md`.
- **Start on the last channel** (setting, off by default): the channel last watched in full screen is
  kept per playlist (`qp.last.<playlist id>`, written once its picture is there, never between a key
  and the picture). At start the application goes through the channel list to full screen on it.
- **Editing a playlist**: "Edit" on its row of the playlists screen opens the add screen (`screens/login.js`)
  with its fields filled. The type cannot change. The playlist keeps its id, so what the profiles kept for
  it stays, and it is saved only once the server answers: a wrong address never replaces a good one.
- **Profiles** (`screens/profiles.js`, reached from the settings): one per person who watches, six at
  most. A profile owns what its user leaves behind: positions, favourites, watched marks, last channel
  and the taste behind the suggestions. Playlists, language and settings are shared. The application
  opens on the profile used last; with several profiles the home screen shows a round badge with its initial in
  the top right corner, its name below. With one profile nothing shows and nothing more runs. No code, no hidden content.
- **Suggestions** (films): a category that lists films of the kind the user watches, best rated first.
  `taste.js` keeps one profile for every playlist: a weight per category name and per genre (film
  started +1, watched to its end +2, favourite +3). The list is worked out when the category is opened,
  from the films already in memory: films watched, in progress or without a rating are left out, sixty
  at most. No request, nothing at start. The category exists once the profile holds something.
- Pseudo categories: Search, Resume (appears once a position is saved), Favourites (once there is
  one), All.
- **Player**: pause, seeking (10 s, faster when held), audio tracks, embedded subtitles, automatic
  reconnection on live (3 tries).
- **Settings**: playlists, language (ten of them), live format (MPEG-TS or HLS), player of live TV and
  of films where the device has several, buffer of live TV and
  of films (Samsung only: automatic, or seconds), clear
  positions, exit. Shows the model, firmware and device identifier.

### Remote control

| Key | Browsing | Film or episode | Live |
|---|---|---|---|
| Arrows | move | left/right: ±10 s. Up: tracks. Down: show information | up: next channel, down: previous one (as CH+ and CH-) |
| OK | select | pause / resume | show information, then audio tracks |
| Back | content, categories, home, then exit | stop | back to the list, the stream goes on in the preview |
| CH+ / CH- | previous/next page | | next/previous channel |
| Play, Pause, Stop, Forward, Rewind | | same (forward/rewind: ±60 s) | Stop |
| Info, Tools, Yellow | | track menu | track menu |

Keyboard in a browser: Escape = Back, space = play/pause, Page Up / Down = CH+ / CH-, I = Info.

Pointer (the mouse of a PC, a mouse plugged in a TV, a remote that moves an arrow): a left click on a
button, a tile, a line, a poster or a field does what OK does there; a channel takes two clicks (cursor
and preview, then full screen); the wheel over a list moves it; a right click, or the arrow top left, is
Back; a click on the line of a film moves the picture; a click on a key of a legend presses it.

## Files

```
app/                    the application, packed as is for both brands
  config.xml            Samsung manifest
  appinfo.json          LG manifest
  index.html            every screen
  css/app.css           absolute layout in 1920x1080
  js/build.js           QP.version and QP.revision, written at build time by tools/stamp.js, not in git
  js/defaults.js        built-in playlist (empty by default)
  js/core.js            utilities, storage, journal of the requests, HTTP client
  js/userdata.js        what the device keeps: playlists, profiles, and per profile and playlist the
                        playback positions, favourites, watched marks, last channel
  js/sources/           one catalogue source per kind of playlist, same interface
    xtream.js           Xtream Codes server (player_api.php)
    m3u.js              M3U link, and the playlist built into the package
  js/api.js             QP.api: the catalogue the screens know; it asks the source of the playlist in use
  js/taste.js           QP.taste: the kind of films the user watches, and the films suggested from it
  js/lang/              the texts, one file per language (fr, en, es, de, it, pt, nl, pl, tr, ru)
  js/i18n.js            QP.t('key'), QP.i18n: language in use, list of languages
  js/icons.js           QP.icon('name', size), Material Icons font
  js/platform/          what changes from one device to the next
    platform.js         QP.Platform, QP.PlayerEngine, QP.KEY, QP.platforms
    engine-html.js      QP.HtmlVideoEngine: <video> (PC, LG)
    engine-hls.js       QP.HlsEngine, the player "QPlay": <video> fed by the application for HLS streams
    tizen.js            Samsung: remote keys, AVPlay engine
    android.js          Android TV, Fire TV: remote keys, engine that drives the native player of android/
    webos.js            LG: remote keys, HLS by default
    browser.js          PC: keyboard, HLS and the QPlay player by default
  lib/hls.light.min.js  hls.js, the only code of the package that is not its own; loaded on demand by engine-hls.js
  js/prefs.js           QP.prefs: the kept choices of the user, one table (key, values, default)
  js/backup.js          QP.backup: the file qplaytv.json of a USB stick (dump, read, restore)
  js/player.js          QP.player: what every engine shares
  js/components/        the pieces every screen is built from, all in QP.ui
    legend.js           Legend: what the keys do
    vgrid.js            VGrid: virtual grid behind every list
    button.js           Button, and Bar: a line of choices with its cursor
    row.js              Row: a line of a list (icon, text, value)
    actionlist.js       ActionList: a list whose rows carry buttons (edit, rename, delete)
    header.js           Header: icon, title, time
    field.js            Field: a field of a form (text to type, or choice)
    menu.js             Menu: grouped choices with check marks
    dialog.js           toast, confirmBox, promptBox
  js/ui.js              QP.ui: stack of screens, version, clock, small pieces of display
  js/pointer.js         mouse and pointer: what the components use to take their clicks
  js/session.js         QP.session: opening a playlist
  js/screens/           one file per screen
    login.js            add a playlist
    playlists.js        the playlists kept on the device: open, add, edit, delete
    profiles.js         the profiles: choose, add, rename, delete
    home.js             the four tiles, what is left to watch
    browse.js           catalogue of a section, channel preview, programme guide
    detail.js           a movie
    series.js           a series: seasons and episodes
    player.js           full-screen playback: bar, options panel, zapping
    settings.js         settings, in sections
    diag.js             connection test
    terms.js            terms and conditions
  js/app.js             start: keys, background and foreground, size of the page, first screen
  fonts/, img/          icon font, background, logo, icons
tools/
  mock-server.js        fake Xtream server, also serves app/
  sample.mp4            the test pattern every stream of the fake server plays
  sample-hls/           12 s of it in three MPEG-TS pieces: live TV asked as HLS
  e2e.js                end to end test in headless Chrome, with a fake Samsung and a fake LG
  unit.js               unit tests of the sources (xtream.js, m3u.js): canned answers, no browser, no server
  shots.js              makes the screenshots of the README (docs/screenshots) from the demo data
  es5.js                checks that app/js is valid ES5
  set-version.js        writes the version of the last tag in the package manifests (CI)
  make-logo.js, make-bg.js, make-font.sh    redraw the artwork
build.ps1               Samsung package, not signed
Dockerfile              image for a PC browser: app/ served by nginx, nothing else
docker/nginx.conf       its nginx settings
.github/workflows/ci.yml   checks, packages, Docker image on ghcr.io, release on a tag
```

## Design choices

### One code for TVs from 2015 to today

- **ES5, no library, no build step.** One exception, hls.js, described under "Players". Forbidden: `let`/`const`, arrow functions, `Promise`,
  `fetch`, template strings, `Object.assign`, `Array.find`/`includes`. `npm run es5` checks it.
- **CSS without flexbox or grid.** Everything is absolutely positioned on a 1920x1080 canvas.
  `#app` is scaled with `transform: scale()` for other sizes (HD TVs, browser windows). In a window that is
  not 16:9 the canvas sits in the middle, and a `<video>` in full screen fills the whole window
  (`QP.ui.view`, read by `engine-html.js`). On a TV nothing moves.
- **Virtual grid (`VGrid`).** Only the visible cells exist in the DOM, so a category of several
  thousand entries stays smooth on an old TV.

### Screens

A screen is an object in `QP.ui.screens`: `el`, `enter(arg)`, `resume()`, `leave()`, `onKey(key)`,
and `onHide()` / `onShow()` when the TV sends the application to the background. `QP.ui.go(name, arg)`
and `QP.ui.back()` move on the stack. A screen keeps its state to itself; the few things another
screen needs are set on the screen object (`screens.browse.preview`, which hands the stream of the
preview window to the full screen and back, `screens.browse.epgGet`).

### Platform layer

The screens and `player.js` name no brand. Screens receive logical keys (`QP.KEY.BACK`…); each
platform gives its table from key code to key name, how to exit, device information, and which
player engine to use.

Adding a device: one file that inherits from `QP.Platform` (`QP.inherit`), registers with
`QP.platforms.register`, and gets a `<script>` line in `index.html` before `browser.js`. The first
platform whose `detect()` answers yes wins; `browser.js` accepts everything. A player engine
inherits from `QP.PlayerEngine`; its `setRect` must move the picture **without reopening the
stream**.

### Players

A device offers one to three players (`Platform.engines()`, the preferred one first); the settings
let the user choose one for live TV and one for films when there are several.

| Id | Setting | What plays | Where |
|---|---|---|---|
| `native` | Native | the player of the device (AVPlay, ExoPlayer): the most formats, the fastest zapping | Samsung, Android |
| `html` | HTML5 | the `<video>` element alone: what the browser of the device decodes | everywhere |
| `qplay` | QPlay (HLS) | the `<video>` element, fed by the application for HLS streams (`.m3u8`) | PC (first), Samsung (last) |

`qplay` (`engine-hls.js`) reads an HLS stream itself and pushes it to `<video>` through Media Source
Extensions, with hls.js. Any other address, or a device without Media Source Extensions, goes to
`<video>` as with `html`. Why it exists: Chrome, Firefox and Edge on a PC decode neither MPEG-TS nor
HLS by themselves, so without it a PC plays films and no live TV. This is why a PC asks for HLS and
starts with `qplay`. On a TV it is one more way to try on a stream the two others refuse, and only
differs from `html` when the live format is HLS; it is never the default there, because reading a
stream in JavaScript zaps slower than the player of the TV.

hls.js (`app/lib/hls.light.min.js`, Apache License 2.0, light build) is the one piece of code in the
package that is not the application's own. It is not in `index.html`: `engine-hls.js` inserts its
`<script>` the first time an HLS stream is opened with that player, so a device that never uses it
never loads it. It comes from the package, never from another server.

### Pointer

A remote sends keys, a mouse sends clicks: two ways in, one set of actions.

- `pointer.js` gives the components `UI.onClick(el, fn)` and `UI.onWheel(el, fn)`, and nothing else
  that knows a screen. A handler returns true when the click was for it; the elements around then
  leave that click alone (a screen behind its menu).
- Every component listens to its own element and tells its screen through an option: `onPick(index)`
  for `Bar` and `Menu`, `onPick(index, was, event)` and `onWheel(direction)` for `VGrid`,
  `onPick()` for `Field`. The component puts its cursor on what was clicked before it calls.
  `ActionList` needs nothing from its screen: a click on a row opens it, a click on a button of a
  row runs it.
- The screen answers in `onPick`: it moves its zone to that component and runs the action OK runs
  there. The action itself is written once, used by the key and by the click.
- Live TV keeps its two steps: a click on a channel brings the cursor and the preview, a click on the
  channel under the cursor goes full screen with the same stream.
- Full screen: a click on the line of a film moves the picture there, a click on the picture does
  what OK does, a click beside the options closes them.
- A key drawn on the screen carries `data-k` (the keys of a `Legend`, the arrow top left): a click
  presses that key. Right click is Back.
- The class `pointer` is put on `<html>` at the first move of a pointer: the arrow top left and the
  frame under the pointer exist only then. A TV used with its remote never gets it.
- A new component that can be clicked calls `UI.onClick` on its own element and offers `onPick`.

### Fast zapping

This is the first requirement of the project.

- **One stream, two presentations.** The video layer sits under every screen. In the Live section,
  four mask pieces (`.pvm`) paint the screen except a 600x338 window at (1280,136), through which
  the video shows. `PV_RECT` in `screens/browse.js` and the `.pvm` rules in `app.css` must stay equal.
- `QP.player.setRect()` moves the picture and `setCallbacks()` changes its owner: the preview and
  the full screen hand the stream to each other without `stop` or `open`. This is what makes OK
  and Back instant.
- A generation counter in `player.js` drops the events of a stream that was replaced.
- The preview waits 300 ms (`PV_DELAY`) and full screen zapping 400 ms after the last key press
  before opening a stream. These are settings to measure on a real TV, not validated values.
- A preview that fails is not retried; OK then starts normal playback with its 3 tries.
- Nothing blocks the zapping path: the programme guide and images load afterwards.

### Storage

`localStorage`, keys `qp.playlists`, `qp.playlist` (last opened), `qp.lang`, `qp.liveFmt`,
`qp.resume.<playlist id>`, `qp.fav.<playlist id>`, `qp.watched.<playlist id>` (2000 marks at most),
`qp.last.<playlist id>`, `qp.taste` (one for every playlist), `qp.profiles` (list, absent with a single
profile), `qp.profile` (the one in use), and one key per preference of `prefs.js`.
The first profile has no id and uses the keys above, which are those of the versions without profiles:
nothing to convert. Another profile (`u2`, `u3`...) puts its id in the key: `qp.resume.u2.<playlist id>`,
`qp.taste.u2`. `QP.userdata.setScope(profile, playlist)` is the one place that builds these keys. Keys of older versions (`oz.*`) are carried over at start-up.
**Backup** (`backup.js`): `qplaytv.json` at the root of a USB stick holds `playlists` (readable, may be written
by hand, ids optional), `settings` (the keys of `prefs.js` and `lang`), `profiles`, `profile` and `data` (the
`resume`, `fav`, `watched`, `last` and `taste` keys as they are). `read()` checks the file and keeps only what
it knows; `restore()` deletes every `qp.*` key then writes; the application then starts again. The stick is
reached through `Platform.usb` (`save`, `load`), null where the device gives no access: Samsung has it, a
browser fakes it with a key of its storage, LG and Android do not. At a start without any playlist the file
is looked for once and loaded without a question; nothing is read at any other start.

Positions, favourites and watched marks are read once and kept in memory (`userdata.js`): a grid asks
for them at every cell it draws, so they must never cost a read of `localStorage`.

Playback positions: 100 titles at most, saved every 10 s, on exit and when the TV sends the
application to the background. Nothing under 30 s; cleared beyond 95 %.

A playlist that fails to open leaves the previous one active.

### Interface

- Text fields are real `<input>` elements that take the focus on OK, which opens the TV keyboard.
- Every text goes through `QP.t('key')`. One file per language in `app/js/lang/`, all with the same keys
  (`npm test` checks it); a key missing in a language shows the English text. A new language: its file,
  its line in `index.html`, its code in `LANGS` (`i18n.js`). The first start takes the language of the TV.
  Right-to-left languages are not handled by the layout.
- **Icons**: a subset of Google's Material Icons with the glyphs in use
  (`app/fonts/material-icons.otf`, 3 KB). `tools/make-font.sh` rebuilds it from a local Flutter
  SDK when an icon is added. The licence file must stay in the package.
- **Background and logo** are drawn by `tools/make-bg.js` and `tools/make-logo.js` (SVG rendered
  by Chrome, no third-party artwork). The background has three decorated versions (`bg-xmas.jpg`,
  `bg-halloween.jpg`, `bg-easter.jpg`): `U.season(date)` in `core.js` names the one of the day and
  `ui.js` sets it as a `season-*` class on `<html>` (preference `decor`, off in the settings). Only the home screen shows it: behind a list
  the decorations get in the way of the text. The four sections take their colour from the logo; blue is
  the focus colour.
- **Components** (`app/js/components/`): a screen writes no button, list line or title by hand. `Button`
  and `Bar` (a line of choices, LEFT and RIGHT move its cursor), `Row` (a line of a list, any height),
  `Header` (icon, title, time), `Field` (form field), `Menu` (grouped choices), `ActionList` (rows with
  buttons on their right: playlists, profiles), `NumEntry` (a number typed), the boxes of `dialog.js`. One CSS rule gives the cursor its look
  everywhere. Cells that show content (channel, poster, episode) stay in their screen.
- **Tables, not chains of tests.** What differs from one case to the next is carried by the case itself:
  a line of the settings holds its action (`settings.js`), a line of the player options its `pick`, a key
  of the full screen its entry in a key table (`screens/player.js`), a category added by the application
  (search, sort, resume, favourites, suggestions) its `when`, `count`, `load` and `ok` (`SPECIAL` in
  `screens/browse.js`). Adding a case is adding an entry.
- **A screen knows no other screen's inside.** The full screen gets what it needs from the screen that
  opens it: the channel list, and `host` (`take`, `give`, `follow`) to hand the stream of the preview
  window over and back. The programme guide is behind `QP.api` (`Api.epg`, kept five minutes).
- **Kept data**: `Kept` in `userdata.js` is the one store behind positions, favourites, watched marks and
  last channel (read once, held in memory, keyed by profile and playlist).
- **Key legend**: `QP.ui.Legend(items)` is the one way to say what the keys do (each key in a
  small frame, then its effect). Every screen that shows a legend uses it; no key name in a text.
- The play/pause mark of the player comes from the icon font, like every other symbol.

## Version and release

The version is the last git tag `vX.Y.Z`: a release needs the tag and nothing else, no file to edit, no
commit. Every build reads it:

- `tools/stamp.js` writes it with the revision in `app/js/build.js` (not in git) for the interface;
- `build.ps1` puts it in the `config.xml` of the Samsung package;
- the CI runs `node tools/set-version.js`, which writes it in `app/config.xml`, `app/appinfo.json` and
  `package.json` (Android reads that one) before it builds, runs the checks, and publishes a release on a tag.

In git those three files hold `0.0.0` and stay so. An LG or Android package built by hand needs
`node tools/set-version.js` first; do not commit what it writes.

## Ideas not done

- A remote loader, so that fixes do not need a new install (see [samsung.md](samsung.md)).
- Favourite series.
- Entering the playlist from a phone with a QR code, without an external web site. A TV web
  application cannot open a port: it needs either a device service or a small page hosted on the
  local network that the TV polls.
- Programme guide for M3U playlists (XMLTV file, large), and a guide in grid form.
- External subtitles (`.srt`), and subtitles on LG.
