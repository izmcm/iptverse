# IPTVerse for Fire TV / Android TV

A small Android app that runs the IPTVerse TV app (`apps/tv`, the same one
Samsung and LG get) in a full-screen WebView. It adds what a WebView cannot do
alone:

- **An embedded loopback server** (`127.0.0.1:43340`, NanoHTTPD) that serves the
  bundled TV app and fetches Xtream and M3U provider APIs for it, so the
  WebView's CORS rules do not block them. It also resolves stream redirects
  (`/tvshell/resolve`). Nothing listens on the LAN, except a small page on the
  Wi-Fi address while **Add from phone** is open, so a source can be typed on a
  phone (`PhoneSetup`).
- **Remote keys** the page cannot see on its own: Back, Menu and the media keys
  are turned into the webOS key codes the TV app handles (`assets/tvshell/tv.js`).
- **hls.js** for live channels, since the Android WebView has no native HLS.

## Build

```sh
# from the repository root
pnpm nx build tv
tv-shell/scripts/bundle-tv-app.sh dist/apps/tv
cd tv-shell/android && ./gradlew :app:assembleRelease
# → app/build/outputs/apk/release/app-release.apk
```

It needs JDK 17+ and the Android SDK 36. Without release keys the APK is signed
with the versioned `app/debug.keystore`, so every build from this repository
installs over the previous one. CI builds it in the `Build TV packages`
workflow and publishes `IPTVerse.apk` in the `tv-latest` release.

`./gradlew :backend:check` runs the provider backend's tests on the JDK, with
no Android device. After upgrading `iptv-playlist-parser`, regenerate the M3U
parser fixtures with `node tv-shell/tools/gen-parser-fixtures.mjs`.

## Install

1. On the Fire TV, open **Settings → My Fire TV → Developer options** and allow
   apps from unknown sources (or _Install unknown apps → Downloader_). For ADB,
   enable _ADB debugging_ too.
2. In the **Downloader** app, enter `8600538` (it opens the `IPTVerse.apk`
   of the release, `https://github.com/izmcm/iptverse/releases/download/tv-latest/IPTVerse.apk`). With ADB:

    ```sh
    adb connect <fire-tv-ip>
    adb install -r IPTVerse.apk
    ```

The installed app updates its JavaScript by itself (Settings → About →
Updates); a new APK is only needed when the shell changes.

## Remote

| Key      | Action                                                                               |
| -------- | ------------------------------------------------------------------------------------ |
| Back     | back in the app; at the top level, twice to exit. **Hold**: shell settings           |
| Menu     | **hold**: shell settings (interface size, remote debugging, reset data, diagnostics) |
| ▶⏸ ⏪ ⏩ | play/pause, seek                                                                     |

## Troubleshooting

The diagnostics (hold Back → settings, or the error panel) show the WebView's
Chrome version, the device, the server port and the screen size.

```sh
adb logcat -s TvShell chromium   # "web app ready" means the app started
```

- **`INSTALL_FAILED_UPDATE_INCOMPATIBLE`**: the installed APK was signed with
  another key. Uninstall it first (`adb uninstall org.tvshell.iptvnator.tv`).
- **"The system web view is unavailable"**: Amazon WebView is being updated or
  was disabled. Wait a minute and press Retry.
- **Empty app after a "port is used by another app" message**: the app runs on
  a temporary port for this session, so your saved sources are not visible.
  Restart the Fire TV; nothing was lost.
