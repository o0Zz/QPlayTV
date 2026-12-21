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

Read this before spending an evening on it.

- Tested only in Chrome on a PC, against the fake server of this repository (`npm test`).
- **Never installed on a real TV yet**, Samsung or LG. The install steps below come from the
  manufacturers' documentation, not from a successful install.
- The LG version is a draft: see [Known limits on LG](#known-limits-on-lg).

## What you need

- A PC on the same network as the TV, with [Node.js](https://nodejs.org) to build and test.
- The address, user name and password of your Xtream Codes server, or an M3U link.
- Samsung: a free Samsung account, used on the PC only, to sign the package.
- LG: a free LG developer account, used on the PC and in the Developer Mode app of the TV.

Neither manufacturer lets an individual put an application on a TV without one of these two
accounts. The application itself never asks for one.

## Try it on a PC

```
npm install
npm run dev
```

Open `http://localhost:8090/` in Chrome. Add a playlist: server `http://localhost:8090`, user `test`,
password `test`. This is a fake server with fake channels and a test pattern as video.

Keyboard: arrows, Enter, Escape for Back, space for play/pause, Page Up / Page Down for CH+ / CH-,
I for Info.

```
npm test        end to end test in headless Chrome (the fake server must be running)
npm run es5     checks that the code is valid ES5 (TVs from 2015 run nothing newer)
```

## Install on a Samsung TV

Works in principle on Tizen TVs from 2015 to today.

1. **Build the package.** In PowerShell: `.\build.ps1`. Result: `dist\QPlayTV.wgt`, not signed.
2. **Install Tizen Studio** on the PC, with the packages "TV Extensions" and
   "Samsung Certificate Extension".
3. **Turn on developer mode on the TV.** Open Apps, type `12345` on the remote, set
   "Developer mode" to On, enter the IP address of the PC, restart the TV.
4. **Connect the TV.** In Tizen Studio, Device Manager, add the TV by its IP address (port 26101).
5. **Create a Samsung certificate.** Certificate Manager: an author certificate (this is where the
   Samsung account is asked), then a distributor certificate with privilege "Public". The
   distributor certificate lists the DUID of each TV allowed to run the package. Tizen Studio
   reads the DUID of the connected TV. One certificate can list several TVs.
6. **Sign and install.**

   ```
   sdb connect <tv-ip>
   tizen package -t wgt -s <certificate-profile> -o dist -- app
   tizen install -n QPlayTV.wgt -s <tv-ip>:26101 -- dist
   ```

Things to know:

- The PC must be on the same network as the TV during the install. For a TV in another home, go
  there once with a laptop.
- The distributor certificate lasts about one year. Plan to sign and install again every year.
- A major firmware update can remove applications installed in developer mode.
- Tools that automate the certificate and the install of any `.wgt` exist (Apps2Samsung,
  TizenBrew). They were not tried here.

## Install on an LG TV

Draft, never tried on a TV.

1. **Create an LG developer account** (free) on `webostv.developer.lge.com`.
2. **Install the Developer Mode app on the TV** from the LG Content Store. Open it, sign in with
   the LG developer account, turn "Dev Mode Status" on. The TV restarts. Open the app again and
   turn "Key Server" on. The app shows the IP address of the TV and a passphrase.
3. **Build the package.**

   ```
   npm run build:lg
   ```

   This downloads LG's command line tools (`@webos-tools/cli`) from npm the first time, and
   writes `dist\com.qplaytv.app_<version>_all.ipk`.
4. **Declare the TV on the PC**, once. Answer the questions with the IP address of the TV,
   port 9922, user `prisoner`, and name the device `tv`.

   ```
   npx -p @webos-tools/cli ares-setup-device
   npx -p @webos-tools/cli ares-novacom --device tv --getkey
   ```

   The second command asks for the passphrase shown by the Developer Mode app.
5. **Install and start.**

   ```
   npx -p @webos-tools/cli ares-install --device tv dist\com.qplaytv.app_<version>_all.ipk
   npx -p @webos-tools/cli ares-launch --device tv com.qplaytv.app
   ```

Things to know:

- **The developer mode session expires.** LG's documentation gives 50 hours. When it runs out,
  the TV leaves developer mode and removes the applications installed that way. Open the
  Developer Mode app and press "Extend Session Time" before that, or run `ares-extend-dev` from
  the PC. Community tools automate the renewal. This is the main weakness of the LG route for a
  TV in someone else's home.
- A graphical tool, webOS Dev Manager (`webosbrew/dev-manager-desktop`), does steps 4 and 5
  without the command line. Not tried here.
- Rooted TVs with the Homebrew Channel keep their applications without a session. Rooting
  depends on the model and firmware, and is outside the scope of this project.

### Known limits on LG

- LG has no equivalent of Samsung's AVPlay for web applications: the video goes through the
  `<video>` element. What plays depends on the TV. LG lists mkv, mp4 and ts containers, H.264
  and HEVC, Dolby Digital and AAC for recent models; DTS is often missing.
- Live channels are asked as HLS (`.m3u8`) by default on LG, because LG documents HLS and does
  not promise a raw MPEG-TS stream. Change it in Settings, "Live format", if your server prefers TS.
- Audio track choice: only if the TV lists the tracks. Subtitles: not done.
- Not verified: whether the TV lets the application call a server on the local network, the Back
  key on every model, the zapping delay.

## Prefill the playlist

To spare the family the typing with a remote, fill `app/js/defaults.js` before building. The
package then holds your server address and password: do not commit that file and do not share
the package.

## Add another kind of TV

Everything that depends on the device sits in `app/js/platform/`, one class per device:

| File | Device |
|---|---|
| `platform.js` | base classes `OZ.Platform` and `OZ.PlayerEngine`, logical keys, detection |
| `tizen.js` | Samsung: remote keys, AVPlay player |
| `webos.js` | LG: remote keys |
| `browser.js` | PC: keyboard |
| `engine-html.js` | `<video>` player, shared by PC and LG |

A new device is one file that inherits from `OZ.Platform`, registers itself, and gets a
`<script>` line in `app/index.html` before `browser.js`. The screens do not change.

The code is ES5 only, with no runtime dependency, because TVs from 2015 and 2016 run an old
WebKit. `NOTES.md` (in French) holds the detailed project notes.

## Icons

The icon font is a subset of Google's Material Icons, under the Apache License 2.0
(`app/fonts/material-icons-LICENSE.txt`). The logo and the background are drawn by the scripts
in `tools/`.
