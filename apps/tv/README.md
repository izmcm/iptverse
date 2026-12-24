# IPTVerse TV app

The Preact/Vite client that runs on Samsung (Tizen), LG (webOS) and Fire TV.
Each platform packages the same build:

| Platform             | Package        | Guide                                     |
| -------------------- | -------------- | ----------------------------------------- |
| Samsung Tizen 5.5+   | `IPTVerse.wgt` | [Samsung guide](tizen/README.md)          |
| LG webOS 5+          | `IPTVerse.ipk` | [below](#lg-webos)                        |
| Fire TV / Android TV | `IPTVerse.apk` | [Fire TV shell](../../tv-shell/README.md) |

The TV talks to Xtream and M3U providers itself; there is no server to host.
The Fire TV APK carries a small loopback server that fetches provider APIs
for its WebView.

To try it without a provider, add the M3U source
`https://raw.githubusercontent.com/izmcm/iptverse/master/apps/tv/docs/demo.m3u`:
public test streams and open movies. Samsung's store testers use it too.

## Development

From the repository root, with the Node version in [`.nvmrc`](../../.nvmrc):

```sh
pnpm install --frozen-lockfile
pnpm nx serve tv           # http://localhost:4310 — arrows, Enter, Escape
pnpm nx test tv            # unit tests
pnpm nx e2e tv-e2e         # browser flows against the Xtream mock server
pnpm nx run tv:package     # LG .ipk in dist/tv-package, Samsung input in dist/tv-tizen-input
```

The build targets Chromium 68 (LG webOS 5). Browser tests do not certify a
TV's codecs or native playback.

## Updates

Packages built by CI (`TV_UPDATES=on`) update themselves: [`loader.js`](loader.js)
reads `version.json` from the `tv-live` branch, which every push to `master`
publishes, and downloads the new `app.js` only when it changed. A build that
does not start is dropped and never downloaded again. **Settings → About →
Updates** shows the running and latest versions, turns automatic updates
off, offers **Update now**, and can follow an open pull request's build
(`tv-live-pr-<number>`) for testing. Local and test builds never update.

## LG webOS

1. Install **Developer Mode** from LG Apps on the TV, sign in with an LG
   Developer account, enable **Dev Mode Status** and let the TV restart.
2. Register the TV (`pnpm exec ares-setup-device`, **add**, its IP, port
   `9922`, user `prisoner`), enable **Key Server** on the TV and fetch the key:

    ```sh
    pnpm exec ares-novacom --device living-room-tv --getkey
    ```

3. Install the `IPTVerse.ipk` from the release, or one you built:

    ```sh
    pnpm exec ares-install --device living-room-tv IPTVerse.ipk
    pnpm exec ares-launch --device living-room-tv com.iptvnator.tv.prototype
    ```

Developer Mode has a session timer: use **EXTEND** in LG's Developer Mode app
before it expires, or LG removes the app.

## TMDB metadata (optional)

**Settings → Metadata · TMDB**: enable it, enter your own v3 API key or v4
read access token and choose a language. It adds artwork, descriptions, cast,
filmographies and episode details. Provider data stays authoritative for
playback.

## Limitations

- Programme guides come from Xtream; M3U XMLTV and archive/catch-up playback
  are not included.
- No DRM or downloads. TV video cannot send custom provider headers
  (User-Agent, Referer), so some streams will not play.
