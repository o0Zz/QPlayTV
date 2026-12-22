# LG TVs (webOS)

What was learned about LG TVs for QPlayTV. The LG version is a **first draft, never run on a
TV**: everything here comes from LG's documentation and from community sources.

## Package

- `app/appinfo.json` is the LG manifest (id `com.qplaytv.app`).
- `npm run build:lg` runs `ares-package` from LG's `@webos-tools/cli` (downloaded from npm) and
  writes an `.ipk` in `dist`. The CI builds it for every release.
- The same `app/` folder serves both brands: LG ignores `config.xml`, Samsung ignores
  `appinfo.json`.
- Icons: `app/img/icon-80.png` (`icon`) and `app/img/icon-130.png` (`largeIcon`).

## Install without the store

The simple route, with the webOS Dev Manager tool, is in the [README](../README.md#lg).
Underneath:

1. A free LG developer account.
2. On the TV: the "Developer Mode" app from the LG Content Store. Sign in, turn Dev Mode on, the
   TV restarts, turn Key Server on.
3. On the PC: `ares-setup-device` (TV IP address, port 9922, user `prisoner`),
   `ares-novacom --getkey` with the passphrase shown on the TV, then `ares-install`.

**The developer mode session expires: 50 hours according to LG's documentation.** When it runs
out, the TV removes the applications installed that way. Extend it in the Developer Mode app, with
`ares-extend-dev`, or with "Renew session" in webOS Dev Manager. Community tools automate the
renewal (not tried). This is the weak point for a TV in someone else's home.

Another route: a rooted TV with the Homebrew Channel keeps its applications without a session.
Outside the scope of this project.

## The LG store

LG is more open than Samsung: individuals can register.

- Publishing goes through **LG Seller Lounge**. LG documents an "individual seller" type,
  registered under a personal name.
- A submission needs the `.ipk`, the store texts and images, a **UX scenario** document and a
  **self-checklist** filled with real test results.
- LG's QA tests the application; a failure comes back with the list of issues.
- Not confirmed: whether registration is free, the review delay, and LG's position on IPTV
  players. No official statement was found; such players exist on the store, and some reports
  show them missing in some countries.

Before a submission makes sense: a test on a real LG TV (the checklist asks for results), a demo
playlist with legal streams for LG's QA, subtitles, and a privacy policy page.

Once accepted, the developer mode session problem disappears: the application installs from the
store like any other.

## LG in the code

Everything specific to LG is in `app/js/platform/webos.js` and `app/appinfo.json`.

- LG has no equivalent of Samsung's AVPlay for web applications: playback goes through `<video>`
  (`app/js/platform/engine-html.js`). What plays depends on the TV. LG lists mkv, mp4 and ts
  containers, H.264 and HEVC, Dolby Digital and AAC for webOS 5; DTS is often missing.
- Live channels are asked as **HLS (`.m3u8`) by default** on LG (`liveFormat` of the platform):
  LG documents HLS and does not promise a raw MPEG-TS stream in `<video>`. The user can switch to
  TS in Settings.
- Audio tracks through `video.audioTracks` when the TV fills it. No subtitles yet.
- `disableBackHistoryAPI: true` so that the Back key reaches the application (key code 461). A
  thread on LG's forum reports a Back key problem on 2022 models with this setting.
- Remote key codes: Back 461, Play 415, Pause 19, Stop 413, Rewind 412, Fast forward 417,
  CH+ 33, CH- 34, Red 403, Green 404, Yellow 405, Blue 406, Info 457.

## To check on a real TV

1. Install with Developer Mode and webOS Dev Manager; write down what really works.
2. Requests to a server on the local network from the application (origin `file://`).
3. The Back key, on several model years.
4. Live playback in HLS and in TS; films in mkv; which audio formats play.
5. The preview window: moving the `<video>` element between the preview and full screen without
   reopening the stream, and the zapping delay.
6. Whether the TV accepts the two icon sizes.
7. The real length of the developer mode session.

## Sources

- https://webostv.developer.lge.com/develop/tools/cli-dev-guide
- https://webostv.developer.lge.com/develop/references/appinfo-json
- https://webostv.developer.lge.com/develop/getting-started/developer-mode-app
- https://webostv.developer.lge.com/develop/specifications/streaming-protocol-drm
- https://webostv.developer.lge.com/develop/specifications/video-audio-50
- https://webostv.developer.lge.com/distribute/app-ecosystem
- https://webostv.developer.lge.com/distribute/app-approval-process
- https://webostv.developer.lge.com/distribute/app-self-checklist
- https://github.com/webosbrew/dev-manager-desktop
- https://forum.webostv.developer.lge.com/t/unsupported-back-key-on-lg-2022-model/3543
