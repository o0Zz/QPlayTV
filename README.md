# QPlayTV

A free IPTV player for Samsung TVs (Tizen), with a first draft for LG TVs (webOS).
It connects to your own Xtream Codes server or to an M3U link. No licence, no activation by
MAC address, no account to create in the application, no third-party service.

| | |
|---|---|
| Live TV | channel list with a live preview of the focused channel, programme guide for the current channel |
| Films and series | categories, search, resume where you stopped, audio tracks and subtitles (Samsung) |
| Playlists | several playlists, Xtream Codes or M3U link, end date of the subscription |
| Languages | French and English |

The first goal is fast zapping: the preview and the full screen share one stream, so going from
the list to full screen and back never reopens the connection.

## State of the project

- Tested only in Chrome on a PC, against the fake server of this repository.
- **Never installed on a real TV yet**, Samsung or LG. The steps below come from the documentation
  of the manufacturers and of the install tools, not from a successful install.
- The LG version is a draft: see [Known limits on LG](#known-limits-on-lg).

## Install

Download the package for your TV from the
[latest release](https://github.com/o0Zz/QPlayTV/releases/latest):

| TV | File | Install it with |
|---|---|---|
| Samsung (Tizen, 2015 and later) | `QPlayTV-<version>-samsung.wgt` | [Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung) |
| LG (webOS) | `QPlayTV-<version>-lg.ipk` | [webOS Dev Manager](https://github.com/webosbrew/dev-manager-desktop) |

Both tools are free programs for the PC, made by other people. The PC and the TV must be on the
same network. Neither manufacturer lets an individual install an application without a free
account of theirs; QPlayTV itself never asks for an account.

### Samsung

1. On the TV: open Apps, type `12345` on the remote, set "Developer mode" to On, enter the IP
   address of the PC, restart the TV.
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

Things to know:

- **The developer mode session expires.** LG's documentation gives 50 hours. When it runs out,
  the TV removes the applications installed that way. Renew it before that: "Extend Session
  Time" in the Developer Mode app, or "Renew session" in webOS Dev Manager. This is the main
  weakness of the LG route for a TV in someone else's home.
- Rooted TVs with the Homebrew Channel keep their applications without a session. Rooting
  depends on the model and firmware, and is outside the scope of this project.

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

- LG has no equivalent of Samsung's AVPlay for web applications: the video goes through the
  `<video>` element. What plays depends on the TV. LG lists mkv, mp4 and ts containers, H.264
  and HEVC, Dolby Digital and AAC for recent models; DTS is often missing.
- Live channels are asked as HLS (`.m3u8`) by default on LG, because LG documents HLS and does
  not promise a raw MPEG-TS stream. Change it in Settings, "Live format", if your server prefers TS.
- Audio track choice: only if the TV lists the tracks. Subtitles: not done.
- Not verified: whether the TV lets the application call a server on the local network, the Back
  key on every model, the zapping delay.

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
npm test            end to end test in headless Chrome (the fake server must be running)
npm run es5         checks that the code is valid ES5 (TVs from 2015 run nothing newer)
.\build.ps1         Samsung package, dist\QPlayTV.wgt, not signed (PowerShell)
npm run build:lg    LG package, dist\com.qplaytv.app_<version>_all.ipk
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
| `browser.js` | PC: keyboard |
| `engine-html.js` | `<video>` player, shared by PC and LG |

A new device is one file that inherits from `QP.Platform`, registers itself, and gets a
`<script>` line in `app/index.html` before `browser.js`. The screens do not change.

The code is ES5 only, with no runtime dependency, because TVs from 2015 and 2016 run an old
WebKit. `NOTES.md` (in French) holds the detailed project notes.

## Icons

The icon font is a subset of Google's Material Icons, under the Apache License 2.0
(`app/fonts/material-icons-LICENSE.txt`). The logo and the background are drawn by the scripts
in `tools/`.
