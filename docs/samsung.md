# Samsung TVs (Tizen)

What was learned about Samsung TVs for QPlayTV: the platform, the store, installing without the
store, and what remains to check on a real TV.

**Nothing here has been tried on a TV yet.** Source of each fact: **[doc]** Samsung documentation,
**[community]** forums and GitHub repositories (not verified).

## Platform

- 2015 and later: **Tizen**. Applications are web pages (HTML, CSS, JavaScript) packed in a `.wgt`
  file, a zip with a `config.xml` and signatures. Samsung takes no native application on TVs [doc].
- Before 2015: **Orsay**, a different platform. Not a target of this project.

Web engine by model year [doc, "Web Engine Specifications"]:

| Year | Tizen | Engine |
|---|---|---|
| 2015 | 2.3 | WebKit |
| 2016 | 2.4 | WebKit r152340 |
| 2017 | 3.0 | Chromium 47 |
| 2018 | 4.0 | Chromium 56 |
| 2019 | 5.0 | Chromium 63 |
| 2020 | 5.5 | Chromium 69 |
| 2021 | 6.0 | Chromium 76 |
| 2022 | 6.5 | Chromium 85 |
| 2023 | 7.0 | Chromium 94 |
| 2024 | 8.0 | Chromium 108 |
| 2025 | 9.0 | not found |
| 2026 | 10.0 | not found |

To cover every TV, the code is **ES5** and the CSS uses no grid, no flexbox, no variables. See
[architecture.md](architecture.md).

## The store (Smart Hub)

What a TV shows in the store depends on three things, which is why three TVs show three catalogues:

1. **The country** of the TV. Each application is published country by country.
2. **The year and model group.** The Seller Office computes the compatible model groups from
   `config.xml` and the Tizen version, and the seller chooses which ones to target [doc].
3. **Removals.** IPTV players are regularly removed from the store in some regions [community].

### Publishing on the store

- The documentation found mentions no fee for the **Samsung TV Seller Office**.
- A new account is a **"Public Seller": publication in the United States only** [doc].
- Publishing elsewhere needs the **"Partner Seller"** status: a contract signed offline with
  Samsung, then a request in the Seller Office [doc].
- Samsung checks each version on real TVs; count a few weeks [doc, third-party guides].

Conclusion: the store is not a realistic route for an individual outside the United States.

### Why other IPTV players are paid

Samsung does not charge; the publishers do. The model is always the same [community]:

- The application shows the **MAC address** of the TV, sometimes a "device key".
- On the publisher's web site you enter the MAC address, then your playlist or Xtream
  credentials. **The playlist goes through the publisher's servers**, which push it to the TV.
- A free trial of a few days, then a licence **per TV**. It does not follow you to another TV.

QPlayTV has none of this: no third-party server, no licence. The server address is typed on the TV
or built into the package.

## Install without the store

The simple route, with the Apps2Samsung tool, is in the [README](../README.md#samsung). The steps
below are what happens underneath, with Samsung's own tools.

Every Tizen TV has a **developer mode** [doc]:

1. On the TV: Apps, type `12345` on the remote, "Developer mode" On, enter the IP address of the
   PC, restart the TV. **Verified on a TV with the 2024 interface** (tabs "For you / Live / Apps"):
   typing `12345` on the Apps tab does nothing; go down to the very bottom of the Apps tab, open
   "Apps settings", then type `12345` there (button 123 for the number pad).
   Video: https://www.youtube.com/watch?v=FhQTDuQZkmI
2. On the PC: Tizen Studio (or the VS Code extension) with "TV Extensions" and "Samsung Certificate
   Extension". Device Manager: add the TV by its IP address, port 26101.
3. Certificate Manager: an author certificate (free Samsung account), then a distributor
   certificate with privilege "Public", which holds the **DUID** of each TV allowed. One
   distributor certificate can list several DUIDs.
4. Sign and install:

```
sdb connect <tv-ip>
tizen package -t wgt -s <certificate-profile> -o dist -- app
tizen install -n QPlayTV.wgt -s <tv-ip>:26101 -- dist
```

Known constraints:

- The PC must be **on the same network as the TV** during the install, and the TV only accepts
  the IP address entered in step 1.
- The certificate needs the **DUID of each TV**. Tizen Studio reads it from a connected TV.
  QPlayTV also shows it in Settings once installed.
- **The distributor certificate lasts about one year** [community]. An expired certificate blocks
  the install. Whether an application already installed still starts after that is not known.
- A **major firmware update** can remove applications installed in developer mode [community].
- Samsung Certificate Extension before 2.0.73 can no longer create certificates since September
  2025 [community, from a Samsung page].
- The "Tizen Developers CA" authority (generic Tizen certificates, not Samsung ones) expires on
  **1 January 2027** [community, Samsung/Tizen.Issues #126]. A TV needs a Samsung certificate
  anyway, so this should not matter, but keep it in mind if an install fails in early 2027.

Tools that automate certificate and install for any `.wgt` [community, not tried]:
**Apps2Samsung** (formerly Samsung-Jellyfin-Installer) and **TizenBrew** (Tizen 3.0 / 2017 at
least, problems reported on Tizen 8 and later).

### Idea: update without visiting each TV

Not done. Reduce the `.wgt` to a **loader** that opens an interface hosted on the home server.
Fixes are then deployed on the server, without touching the TVs. The yearly certificate remains.

## Samsung in the code

Everything specific to Samsung is in `app/js/platform/tizen.js` and `app/config.xml`.

- Package identity: `QPlayTV001.QPlayTV`, profile `tv-samsung`, `required_version` 2.3.
- **AVPlay** (`webapis.avplay`) instead of `<video>`: the TV's hardware player. It plays mkv,
  HEVC, AC3, DTS and MPEG-TS, where `<video>` is roughly limited to mp4 and H.264.
- The AVPlay picture is drawn **behind** the page: during playback the page background becomes
  transparent (class `playing` on `<html>`).
- `setDisplayRect` coordinates are always in 1920x1080 [doc].
- The line `$WEBAPIS/webapis/webapis.js` in `index.html` is Samsung's API. Elsewhere it gives a
  harmless 404.
- Remote key codes: Back 10009, Play/Pause 10252, Play 415, Pause 19, Stop 413, Rewind 412,
  Fast forward 417, CH+ 427, CH- 428, Info 457, Tools 10135, Red 403, Green 404, Yellow 405,
  Blue 406. On-screen keyboard: 65376 (done), 65385 (cancelled).
- Media and colour keys must be declared with `tizen.tvinputdevice.registerKey()` (privilege
  `tv.inputdevice`).

- Buffer (settings "Live TV buffer" and "Movie and series buffer", lists of seconds in `app/js/prefs.js`):
  `setBufferingParam` between `open` and `prepareAsync`, the same seconds for `PLAYER_BUFFER_FOR_PLAY` (before
  the first picture) and `PLAYER_BUFFER_FOR_RESUME` (after a stall). Automatic, the default, calls nothing: the
  TV decides. Live TV: 1 to 10 s. Films and series: 2 to 60 s. This sets when playback starts, not how much the TV keeps in memory. The
  connection timeout of AVPlay has no known setting.
- Players: `native` (AVPlay) first, then `html`, then `qplay` (see "Players" in `architecture.md`) where the
  TV has Media Source Extensions. The library of `qplay` is loaded only when a stream is opened with it.
- USB stick (`Platform.usb` in `tizen.js`): `tizen.filesystem.listStorages`, first storage `EXTERNAL` and
  `MOUNTED`, then `resolve`, `createFile`, `openStream`, `readAsText` (privileges `filesystem.read` and
  `filesystem.write`). These calls date from Tizen 2.3 and are marked deprecated since Tizen 5.0 [doc].

## To check on a real TV

0. **USB stick, never run on a TV**: backup writes `qplaytv.json`, restore reads it, a first start reads it.
   Unknown: whether a TV lets an application write on a stick, and whether an NTFS stick is writable.

   **Buffer settings, never run on a TV**: whether `setBufferingParam` is accepted, whether 1 s makes
   zapping faster and 30 s or more makes a film stop less often, and what a long buffer costs at each seek.

   **QPlay player, never run on a TV**: whether the library loads (its file is ES5 syntax but needs
   `Promise`, which the 2015-2016 models may lack: the player then says the format is not supported),
   whether an HLS channel plays, and how much slower it zaps than AVPlay.

   **Pointer, never run on a TV**: a mouse plugged in the TV. The click and wheel listeners of the
   components are set on every device and stay silent without a pointer; one more listener per
   component, nothing on the path of a key.

1. Install: developer mode, certificate, `tizen install`. Write down what really works and fix
   this page.
2. Requests to the server from the application (origin `file://`, `<access origin="*">`).
3. AVPlay playback: live `.ts`, mkv films, start at a position (`seekTo` before `play`), seeking,
   end of stream.
4. Track menu: `getTotalTrackInfo`, `setSelectTrack('AUDIO')` during playback, subtitles
   (`onsubtitlechange`). The format of `extra_info` varies between models.
5. On-screen keyboard: opens on OK, returns codes 65376 / 65385.
6. Icon font in OpenType (`@font-face`) and background image on the oldest models (2015-2016).
   If the font does not load, icons are empty squares.
7. Characters `★`, `●`, `◀▶▲▼`: present or not in the TV's font.
8. HD TVs (1280x720): scaling and video rectangle.
9. **Preview**: `setDisplayRect` on a small window, then a change of rectangle during playback
   (preview to full screen and back). Check that the video falls in the hole of the mask, and
   **measure the delay between the key press and the picture**. This is requirement number one.
10. Real data: categories of a real server, posters, programme guide.
11. Smoothness of the grid on the oldest model.
12. 4K: HLS or DASH in UHD needs `setStreamingProperty("SET_MODE_4K", "TRUE")`, not done (not
    needed for a file over plain HTTP according to the documentation).

## Sources

- https://developer.samsung.com/tv/develop/specifications/web-engine-specifications
- https://developer.samsung.com/smarttv/develop/specifications/general-specifications.html
- https://developer.samsung.com/tv-seller-office/guides/membership/becoming-seller-office-member.html
- https://developer.samsung.com/tv-seller-office/guides/applications/tv-app-publication-process.html
- https://developer.samsung.com/SmartTV/develop/getting-started/using-sdk/tv-device.html
- https://developer.samsung.com/smarttv/develop/faq/tizen-studio.html
- https://github.com/Samsung/Tizen.Issues/issues/126
- https://github.com/Apps2Samsung/Apps2Samsung/wiki/FAQ
- https://github.com/reisxd/TizenBrew/blob/main/docs/README.md
- https://alternativeto.net/software/ibo-player/about/

## Seen on a real TV

First run on a Samsung TV with the 2024 interface, installed with Apps2Samsung:

- **`style="..."` attributes are ignored.** The default content security policy of a Tizen
  application refuses inline styles, also in HTML written with `innerHTML`. Setting
  `element.style.x` from the code works. Sizes and positions chosen by the code therefore go
  through CSS classes (`.s40`, `.tile.n2`, `.w37` in `app/css/app.css`), and `npm run es5`
  refuses a style attribute. Chrome accepts them, so the tests could not see it.
- **The on-screen keyboard makes the window shorter** and fires `resize`. The scale must not
  follow it (`fit` in `app/js/app.js`).
- **The `<object type="application/avplayer">` element must stay hidden on a recent TV.** Displayed, the TV
  draws it as a missing plug-in: a small light mark in the middle of the picture, over the video (seen, and
  gone once hidden, on a TV with the 2024 interface). AVPlay
  plays without it. It is displayed only on Tizen 2.x (class `tizen-old`, set from the user agent in
  `tizen.js`), where Samsung's documentation asks for it. That old case is not verified.
