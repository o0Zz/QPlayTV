# Android TV, Google TV and Fire TV

What was done for Android devices: Amazon Fire TV sticks, Chromecast with Google TV, Nvidia Shield,
and the TVs of Sony, Philips, TCL, Xiaomi and others that run Android TV. The Android version has run on
one device, a Fire TV Stick (model `AFTSSS`, Fire OS 7, Android 9, Amazon WebView 134), with version 1.3.0:
installation with `adb`, start in 3 s, login, live TV and films reported as working by its user. Nothing is
verified on Android TV or Google TV.

Seen on that Fire TV: its home screen ignores the banner of an application that does not come from the
Amazon store. It draws the icon as a square in the middle of a wide grey tile, and squeezes a wide icon
into that square. So the icon is the mark alone on a transparent background (`tools/make-logo.js`): the
tile is then grey all over, with no dark square between two bands.

## How it is made

The package is a small Android application (`android/`, Java, one class) with two layers:

- under, a `SurfaceView` where the native player draws the video. The player is ExoPlayer
  (`androidx.media3`): MPEG-TS, HLS, MP4, MKV, hardware decoding;
- over, a transparent `WebView` that shows the web application of `app/`, the very same files as
  on a Samsung or an LG TV. Where the page is transparent the video shows through.

This is the Samsung model (AVPlay draws under the page), so the preview window and the full screen
share one stream there too: `setRect` moves the `SurfaceView`, the stream is not opened again.

A `WebView` alone was not an option: its `<video>` element does not play MPEG-TS, the format of
most live channels.

| Direction | How |
|---|---|
| page to Android | `window.QPNative` (`MainActivity.java`, class `Bridge`): `open`, `stop`, `play`, `pause`, `seekTo`, `setRect`, `getDuration`, `getTracks`, `setAudio`, `setSubtitle`, `deviceInfo`, `exit` |
| Android to page | `QP.android.event(id, name, ...)` for the player, `QP.android.key(name)` for the remote (`app/js/platform/android.js`) |

- Every stream has a number, given by the page. Android sends it back with each event, so the page
  drops the events of a stream it has already replaced.
- The arrows and OK are left to the `WebView`, which gives them to the page as ordinary key events.
  Back and the media keys are caught by the activity and sent by name, because the `WebView` keeps
  Back for itself and its codes for media keys change with its version.
- The page is loaded from `file:///android_asset/www/`. `setAllowUniversalAccessFromFileURLs` lets
  it ask the IPTV server for the catalogue: these servers send no CORS header.
- Plain `http` is allowed (`usesCleartextTraffic`): most IPTV servers have no `https`.
- Buffer before the picture shows: 500 ms (`DefaultLoadControl` in `createPlayer`). This is the
  setting to tune for zapping speed. Never measured on a device.
- An address without `.m3u8` that fails as an unknown container is tried once more as HLS.

## Build

```
gradle -p android assembleRelease
```

Needs a JDK (17 or later), the Android SDK (platform 35) and Gradle 8.9. The CI builds it on every
push. Result: `android/app/build/outputs/apk/release/app-release.apk`, about 0.7 MB. The web
application is copied from `app/` at build time (`copyWeb` in `android/app/build.gradle`); the
version comes from `package.json`.

## Signature

Android installs a new version over the previous one only when both carry the same signature.

- Without a key, the package is signed with the debug key of the machine that builds it. On the CI
  that key changes at every run: to update, uninstall first, and the saved playlists are lost.
- To keep one signature, create a key once and give it to the CI as repository secrets. The key
  must never be committed.

```
keytool -genkeypair -v -keystore qplaytv.keystore -alias qplaytv -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 qplaytv.keystore
```

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | output of the `base64` command |
| `ANDROID_KEYSTORE_PASSWORD` | the password typed in `keytool` (same for the store and the key) |
| `ANDROID_KEY_ALIAS` | `qplaytv` |

Keep a copy of the keystore file: a lost key means every user must uninstall to update.

The repository has these secrets since the version after 1.3.0: the packages of the CI carry one
signature (certificate `CN=QPlayTV`). Version 1.3.0 and before were signed with a debug key: they must
be uninstalled once before a later version installs.

## Start with the device

Setting "Start with the device" (General, off by default, offered on Android only: `autostart` of the
platform, `bootStart` in `prefs.js`). The page tells the package (`QPNative.setAutostart`), which keeps
the choice; `BootReceiver.java` is told when the device has started (`BOOT_COMPLETED`,
`QUICKBOOT_POWERON`) and opens the application if the choice is on. With "Start on the last channel",
the device then starts on a channel.

- Android 9 and before (Fire OS 5 to 7): nothing else to do.
- Android 10 and later (Fire OS 8, recent Android TV): an application in the background may open its
  screen only when its user allowed it to "display over other apps" (`SYSTEM_ALERT_WINDOW`, declared).
  Without it the start is refused silently. A Fire TV has no screen for that permission; from a PC:
  `adb shell appops set com.qplaytv.app SYSTEM_ALERT_WINDOW allow`.
- Written from Android's documentation, not yet seen working on a device.

## Install on a Fire TV stick

From memory, not verified on a device:

1. Settings, My Fire TV, About: press OK seven times on the name of the device. "Developer
   options" appears in My Fire TV.
2. Developer options: turn on "ADB debugging", and allow "Install unknown apps" for the program
   that will install the package.
3. Either, from a PC on the same network (the address of the stick is in About, Network):

   ```
   adb connect <address of the stick>:5555
   adb install -r QPlayTV-<version>-android.apk
   ```

   or, on the stick, a downloader application from the Amazon store: give it the address of the
   `.apk` file of the release.

No account is needed and the installation does not expire, unlike Samsung and LG.

## Stores

- Amazon Appstore: free developer account.
- Google Play: 25 USD once. Android TV asks for a banner (present, 320x180) and for the
  `LEANBACK_LAUNCHER` category (present).
- Both stores review IPTV players closely. Not tried.

## To check on a device

- The picture shows through the page (transparent `WebView` over the `SurfaceView`).
- The arrows and OK reach the page; OK on a text field opens the on-screen keyboard.
- Back, play/pause, rewind, fast forward, menu.
- The preview window is at the right place and the right size; full screen does not reopen the stream.
- Zapping delay, with TS and with HLS.
- Audio track and subtitle choice.
- The Home key during playback, then coming back.
- A 720p device, and a 4K one.
