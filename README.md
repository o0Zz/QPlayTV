<p align="center">
  <img src="app/icon.png" width="110" alt="QPlayTV">
</p>

<h1 align="center">QPlayTV</h1>

<p align="center">
  <b>The free IPTV player for your Samsung TV, LG TV and Android TV or Fire TV stick.</b><br>
  Your playlist, your TV, nothing in between. No licence, no MAC address activation, no subscription.
</p>

<p align="center">
  <a href="https://github.com/o0Zz/QPlayTV/releases/latest"><img src="https://img.shields.io/github/v/release/o0Zz/QPlayTV?label=download&color=ec4899" alt="Download"></a>
  <a href="https://github.com/o0Zz/QPlayTV/actions/workflows/ci.yml"><img src="https://github.com/o0Zz/QPlayTV/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

<p align="center">
  <img src="docs/screenshots/home.jpg" width="820" alt="Home screen">
</p>

## Why QPlayTV

Most IPTV players for smart TVs ask for a yearly licence tied to the MAC address of each TV.
QPlayTV asks for nothing: add your Xtream Codes server or your M3U link and watch.

- **Zap fast.** Browse the channel list with a live preview of the channel under the cursor.
  Press OK for full screen, Back to return to the list: the stream is never reopened.
- **Zap your way.** Up and down, the channel number on the digits of the remote, 0 for the channel
  before, favourite channels in their own list, and the application can open straight on the last
  channel.
- **Everything in one place.** Live TV with the programme guide, films and series with posters,
  ratings and synopsis, search, and resume where you stopped.
- **It remembers.** What is left to watch waits on the home screen, watched films and episodes get
  a mark, a series goes on at the next episode, and films are suggested from the kind you watch,
  best rated first.
- **Profiles.** One per person: each has their own history, favourites and suggestions. Playlists
  and settings are shared.
- **Several playlists.** Xtream Codes or M3U, switch at start-up, with the end date of each
  subscription in view.
- **Backup on a USB stick.** Playlists, settings, profiles and history go in one file you can read
  and edit; a new TV sets itself up from the stick at its first start (Samsung).
- **Light.** 560 KB, starts at once, runs on Samsung TVs back to 2015. No tracking, no ads,
  no third-party server: the TV talks to your server only.
- **Yours.** No account to create in the application. Ten languages: French, English, Spanish, German, Italian, Portuguese, Dutch, Polish, Turkish, Russian.

## Screenshots

| Live TV with preview and guide | Full screen: programme on air, next one |
|---|---|
| ![Live TV](docs/screenshots/live.jpg) | ![Full screen](docs/screenshots/player.jpg) |

| Films: watched marks, positions | Suggested: the kind you watch, best rated first |
|---|---|
| ![Films](docs/screenshots/films.jpg) | ![Suggested](docs/screenshots/suggested.jpg) |

| A film | A series |
|---|---|
| ![Film](docs/screenshots/film.jpg) | ![Series](docs/screenshots/series.jpg) |

| Settings | Playlists |
|---|---|
| ![Settings](docs/screenshots/settings.jpg) | ![Playlists](docs/screenshots/playlists.jpg) |

Screenshots show the demo data of the test server. They are made by `node tools/shots.js`.

QPlayTV is a player. It comes with no channels and no content: you bring your own server or playlist.

## Install

Download the package for your TV from the
[latest release](https://github.com/o0Zz/QPlayTV/releases/latest):

| TV | File | Install it with |
|---|---|---|
| Samsung (Tizen, 2015 and later) | `QPlayTV-<version>-samsung.wgt` | [Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung) |
| LG (webOS) | `QPlayTV-<version>-lg.ipk` | [webOS Dev Manager](https://github.com/webosbrew/dev-manager-desktop) |
| Android TV, Google TV, Fire TV | `QPlayTV-<version>-android.apk` | the Downloader application on the device, or `adb install` from a PC |

The two tools are free programs for the PC, made by other people. The PC and the TV must be on the
same network. Samsung and LG do not let an individual install an application without a free
account of theirs; Android asks for none. QPlayTV itself never asks for an account.

### Samsung

1. On the TV, turn on the developer mode
   ([video](https://www.youtube.com/watch?v=FhQTDuQZkmI)):
   - Home, tab **Apps**.
   - Go down to the very bottom of the page and open **Apps settings**.
   - Type `12345` (button **123** of the remote for the number pad).
   - Set "Developer mode" to On, enter the IP address of the PC, confirm.
   - Restart the TV: hold the power button of the remote until it restarts.

   On models before 2024 there is no "Apps settings": type `12345` directly on the Apps screen.
2. On the PC: start Apps2Samsung, select the TV, choose "custom .wgt" and pick the downloaded
   file. The tool asks for a free Samsung account, makes the certificate for your TV, signs the
   package and installs it.

Things to know:

- The package in the release is not signed: a TV refuses it as is. Apps2Samsung signs it for your TV.
- The Samsung certificate lasts about one year. Plan to install again every year.
- A major firmware update can remove applications installed in developer mode.

<details>
<summary>By hand, with Samsung's Tizen Studio</summary>

1. Install Tizen Studio with the packages "TV Extensions" and "Samsung Certificate Extension".
2. Device Manager: add the TV by its IP address (port 26101).
3. Certificate Manager: an author certificate (Samsung account), then a distributor certificate
   with privilege "Public" that lists the DUID of each TV.
4. Sign and install:

   ```
   sdb connect <tv-ip>
   tizen package -t wgt -s <certificate-profile> -o dist -- app
   tizen install -n QPlayTV.wgt -s <tv-ip>:26101 -- dist
   ```

</details>

### LG

1. Create a free LG developer account on `webostv.developer.lge.com`.
2. On the TV: install the "Developer Mode" app from the LG Content Store, sign in, turn
   "Dev Mode Status" on. The TV restarts. Open the app again and turn "Key Server" on. It shows
   the IP address of the TV and a passphrase.
3. On the PC: start webOS Dev Manager, "Add Device", enter the IP address and the passphrase.
   Then Apps, Install, and pick the downloaded `.ipk`.

> **Looking for a developer with an LG TV.** The LG package has never run on a real TV. If you
> have one and can test it, please open an issue with what you see.

<details>
<summary>By hand, with LG's command line tools</summary>

```
npx -p @webos-tools/cli ares-setup-device          (TV IP, port 9922, user prisoner, name it "tv")
npx -p @webos-tools/cli ares-novacom --device tv --getkey
npx -p @webos-tools/cli ares-install --device tv QPlayTV-<version>-lg.ipk
npx -p @webos-tools/cli ares-launch --device tv com.qplaytv.app
```

</details>

### Known limits on LG

- **The developer mode session lasts 50 hours.** When it runs out, the TV removes the application.
  Renew it before that: "Extend Session Time" in the Developer Mode app.
- The video goes through the `<video>` element: what plays depends on the TV. Live channels are
  asked as HLS (`.m3u8`) by default; change it in Settings, "Live format".
- Subtitles: not done.

### Android TV, Google TV and Fire TV

First draft, never run on a device. No account, and the installation does not expire. Two ways:
with the Downloader application, on the device alone, or with `adb` from a PC.

#### With Downloader (no PC)

1. Install **Downloader** (by AFTVnews) from the Amazon Appstore, or from Google Play on Android TV.
   Take the one by AFTVnews: copies with a similar name exist.
2. Allow it to install applications. On a Fire TV: Settings, My Fire TV, About, press OK seven times
   on the device name; then Settings, My Fire TV, Developer options, "Install unknown apps", turn
   **Downloader** on. On Android TV: Settings, Apps, Security and restrictions, Unknown sources.
3. Open Downloader and type the address of the package, or its short code (below). It downloads the
   file, then offers **Install**.

The address of the package is long to type with a remote. It is the same for every version:

```
https://github.com/o0Zz/QPlayTV/releases/latest/download/QPlayTV-android.apk
```

Make a short code for it, once:

1. Paste that address in [go.aftvnews.com](https://go.aftvnews.com/), the link shortener of the author
   of Downloader. It gives a number.
2. Type that number in Downloader, in place of the address.

The same number gives the newest version each time. Any other link shortener works too: type its short
address in Downloader.

#### With adb (from a PC)

1. On a Fire TV stick: Settings, My Fire TV, About, press OK seven times on the device name, then
   in Developer options turn on "ADB debugging".
2. From a PC on the same network:

```
adb connect <address of the device>:5555
adb install -r QPlayTV-<version>-android.apk
```

The video is played by a native player (ExoPlayer) under the interface, so MPEG-TS, HLS, MKV and
MP4 play. Until a signing key is set up, a new version needs the previous one to be uninstalled
first. Details: [docs/android.md](docs/android.md).

## Build it yourself

You need [Node.js](https://nodejs.org).

```
npm install
npm run dev
```

Open `http://localhost:8090/` in Chrome. Add a playlist: server `http://localhost:8090`, user
`test`, password `test`. This is a fake server with fake channels and a test pattern as video.
Keyboard: arrows, Enter, Escape for Back, space for play/pause, Page Up / Page Down for
CH+ / CH-, I for Info.

```
npm run unit        unit tests of the catalogue sources (no browser, no server)
npm test            unit tests, then end to end test in headless Chrome (the fake server must be running)
npm run es5         checks that the code is valid ES5 (TVs from 2015 run nothing newer)
.\build.ps1         Samsung package, dist\QPlayTV.wgt, not signed (PowerShell)
npm run build:lg    LG package, dist\com.qplaytv.app_<version>_all.ipk
gradle -p android assembleRelease    Android package (JDK, Android SDK and Gradle 8.9 needed)
```

### Releases and version number

The version comes from the git tag. Pushing a tag `v1.2.3` makes the CI
(`.github/workflows/ci.yml`) write `1.2.3` in the interface and in both packages, run the
tests, build, and publish a release with the two files.

```
git tag v1.2.3
git push origin v1.2.3
```

Every push to `main` runs the same checks and keeps the packages as a build artifact.

The home screen shows the version followed by a revision, as in `1.0.0+21`: the number of commits
since the last version tag, written at build time by `tools/stamp.js`. A package built from files
not committed yet also carries the date and time of the build (`1.0.0+21.1223-2315`). A release
built from its tag shows the version alone.

## What to watch

QPlayTV ships no channels. It plays what you give it:

- **Free movies.** On the "Add a playlist" screen, press "Free movies" under the form: four
  open films of the Blender Foundation (Creative Commons licence) and one test stream. No server
  needed. Good for a first try.
- **Free-TV USA.** Same screen, button "Free-TV USA": about thirty free American channels (news,
  business, classic TV). The list is kept by the [Free-TV/IPTV](https://github.com/Free-TV/IPTV)
  project and downloaded from GitHub each time, so it stays current. QPlayTV does not check the
  rights of each channel, and some only work in the United States.
- **Your own library.** Films, series and recordings you own, served on your home network by an
  Xtream Codes compatible server or listed in an M3U file. The TV reads them straight from your
  server.
- **Free, ad-supported TV.** Services such as Pluto TV, Samsung TV Plus or Plex offer free
  channels. M3U lists of their channels exist, but they are made by volunteers, not by the
  services, and they break often. The official apps of these services are the reliable way.
- **Your TV provider.** Some internet providers and broadcasters give their subscribers an M3U
  link or an Xtream account.

Community lists of "publicly available" channels (iptv-org and similar) are not checked for
rights: a stream that is reachable is not always licensed. You are responsible for what you load.

## Set up from a USB stick

Samsung only for now. Settings > Tools > *Back up to a USB stick* writes `qplaytv.json` at the root of the
stick: playlists, settings, profiles, favourites, history. *Restore from a USB stick* reads it back and
replaces what the TV holds.

On a TV where the application has no playlist yet, a stick that holds `qplaytv.json` is read at start:
nothing to type with the remote. The file is plain text, so you can write it on a computer. Only
`playlists` is needed:

```json
{
  "playlists": [
    { "name": "Home", "url": "http://my-server.example:8080", "user": "me", "pass": "secret" },
    { "name": "Free channels", "url": "https://example.org/list.m3u" }
  ],
  "settings": { "lang": "en" }
}
```

A playlist with `user` and `pass` is an Xtream Codes account, one without is an M3U link. The file holds
your passwords in clear text: keep the stick to yourself.

## Use it in a PC browser

The folder `app/` is a web site: put it on any web server and open it in Chrome, Edge or Firefox.
Keyboard and mouse both work (click: open, wheel: scroll a list, right click or the arrow top left: back,
click on the line of a film: go there). The picture fills the window whatever its shape; key F, or a
double click on the picture, takes the whole screen. Live TV is
asked as HLS and played by the "QPlay" player; films play when the browser decodes their format
(mp4 with H.264 does, mkv, HEVC and AC3 mostly do not).

### With Docker

Each version is also published as a Docker image (nginx serving `app/`, for Intel/AMD and ARM 64 bits):

```
docker run -d --name qplaytv --restart unless-stopped -p 8080:80 ghcr.io/o0zz/qplaytv:latest
```

Then open `http://<host>:8080`. Tags: `latest` and `X.Y.Z` for a version, `edge` for the branch `main`.
To prefill the playlist, mount your own copy of `defaults.js` (see "Prefill the playlist"):
`-v /path/to/defaults.js:/usr/share/nginx/html/js/defaults.js:ro`. Anybody who can open the page can then
read the password in that file: keep the page on your own network or behind a login.

To build the image yourself: `node tools/stamp.js` (writes the version), then `docker build -t qplaytv .`.

The image serves files and nothing else: the browser calls your IPTV server itself.

### Conditions

Two conditions, both on the side of your server:

- It must allow the page to call it: the answers of its API and its streams carry the header
  `Access-Control-Allow-Origin`. A TV does not need it, a browser does.
- The page and the server use the same scheme: a page served over `https` cannot call a server
  over `http`.

When the server answers without that header, the application says "The server answered, but the browser
may not read it". Many servers send the header with their good answers only: the usual cause is then a
wrong username or password.

## Prefill the playlist

To spare the family the typing with a remote, fill `app/js/defaults.js` before building. The
package then holds your server address and password: do not commit that file and do not share
the package.

## Add another kind of TV

Everything that depends on the device sits in `app/js/platform/`, one class per device:

| File | Device |
|---|---|
| `platform.js` | base classes `QP.Platform` and `QP.PlayerEngine`, logical keys, detection |
| `tizen.js` | Samsung: remote keys, AVPlay player |
| `webos.js` | LG: remote keys |
| `android.js` | Android TV and Fire TV: remote keys, native player of the `android/` package |
| `browser.js` | PC: keyboard, mouse |
| `engine-html.js` | `<video>` player, shared by PC and LG |
| `engine-hls.js` | "QPlay" player: `<video>` fed by the application for HLS streams, for PC and as a third choice on Samsung |

A new device is one file that inherits from `QP.Platform`, registers itself, and gets a
`<script>` line in `app/index.html` before `browser.js`. The screens do not change.

The code is ES5 only, because TVs from 2015 and 2016 run an old WebKit. It has one runtime
dependency, hls.js, which only the "QPlay" player loads, and only when it opens an HLS stream.

## Documentation

| | |
|---|---|
| [Samsung](docs/samsung.md) | Tizen, the store, developer mode, certificates, what to check on a TV |
| [LG](docs/lg.md) | webOS, developer mode, the LG store, limits |
| [Android](docs/android.md) | Android TV and Fire TV: how the package is made, signature, install |
| [Content sources](docs/protocol.md) | Xtream Codes API and M3U |
| [Architecture](docs/architecture.md) | files, design choices, remote control keys |

## Terms and conditions

QPlayTV is a player and provides no content. You are responsible for the playlists you add. Nothing
is collected. Full text: [TERMS.md](TERMS.md), short form in the application (Settings).

## Licence

[MIT](LICENSE): use it, change it, share it, keeping the copyright line. No warranty.

## Third-party code

The "QPlay" player uses [hls.js](https://github.com/video-dev/hls.js), under the Apache License 2.0
(`app/lib/hls.LICENSE.txt`).

## Icons

The icon font is a subset of Google's Material Icons, under the Apache License 2.0
(`app/fonts/material-icons-LICENSE.txt`). The logo and the background are drawn by the scripts
in `tools/`.
