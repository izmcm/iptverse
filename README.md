# IPTVerse — a vibecoded IPTVnator fork

![IPTVerse](apps/tv/docs/banner.png)

> [!NOTE]
> This is a personal fork **based on [IPTVnator](https://github.com/4gray/iptvnator)**
> by [4gray](https://github.com/4gray), **vibecoded** with improvements that came
> out of my own head. It only builds the **TV app** for Samsung, LG and Fire TV.
> Its builds are **not official IPTVnator releases**; for the official apps
> (desktop, web and more), go to [IPTVnator](https://github.com/4gray/iptvnator).

An IPTV player for the TV remote. Add your own **Xtream** account or **M3U**
playlist and watch live TV, films and series. The TV talks to the provider
directly: there is no server to host. IPTVerse is a player; it does not
provide channels, playlists or subscriptions.

![Home with a featured film and poster rails](apps/tv/docs/screenshots/home.webp)

| Film details                                                                        | Series details                                                                        |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| ![Film details with metadata and cast](apps/tv/docs/screenshots/movie-details.webp) | ![Series details with seasons and cast](apps/tv/docs/screenshots/series-details.webp) |

_Screenshots use fictional demo content and generated artwork._

## Features

- **Live TV** with categories, a programme guide grid and quick channel
  switching; **films and series** with posters, seasons and episodes.
- **Continue watching** and history across sources, favorites, and a Home
  that features unfinished titles.
- **A streaming-style player**: large play/pause with ±10 s, a progress bar
  that scrubs faster while you hold an arrow, and an Up next card.
- **Subtitles from Stremio addons** (OpenSubtitles v3 by default, no key
  needed), with delay, size, position, colour and opacity controls.
- **Add from phone**: the TV shows a QR code and a 6-digit code; type the
  source on your phone instead of the remote (Samsung and Fire TV).
- **Xtream links just work**: an Xtream panel's M3U link
  (`get.php?username=…&password=…`) is saved as an Xtream source, with series,
  film details and the guide.
- **Optional TMDB metadata**: artwork, descriptions, cast and filmographies
  with your own key.
- **Updates by itself**: installed apps download new versions of the app in the
  background (Settings → About → Updates).

## Install

The newest builds are always in the
[`tv-latest` release](https://github.com/izmcm/iptvnator/releases/tag/tv-latest).

| TV                                | How to install                                                                                                                                                                                                                                                             |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Samsung** (Tizen 5.5+, 2020 on) | Developer Mode and [Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung): add `https://github.com/izmcm/iptvnator` under **Settings → Installing → Your sources**, or install `IPTVerse.wgt` as a **Custom WGT**. See the [Samsung guide](apps/tv/tizen/README.md). |
| **LG** (webOS 5+)                 | Install `IPTVerse.ipk` in Developer Mode; see the [LG guide](apps/tv/README.md#lg-webos).                                                                                                                                                                                  |
| **Fire TV / Android TV**          | In the **Downloader** app, enter the `IPTVerse.apk` release link. With ADB: `adb install -r IPTVerse.apk`. See the [Fire TV guide](tv-shell/README.md).                                                                                                                    |

After the first install the app keeps itself up to date: every push to
`master` publishes the new app, and the TV downloads it in the background
and uses it from the next launch. Settings → About → Updates shows the
version, turns automatic updates off, and has **Update now**.

## Development

```sh
pnpm install --frozen-lockfile
pnpm nx serve tv                               # http://localhost:4310
pnpm nx run-many -t lint,typecheck,test        # every check
pnpm nx e2e tv-e2e                             # browser flows with a mock Xtream server
```

| Path                                     | What it is                                                      |
| ---------------------------------------- | --------------------------------------------------------------- |
| `apps/tv`, `libs/tv/*`                   | The TV app (Preact + Vite, Chromium 68 target)                  |
| `apps/tv/tizen`                          | Samsung packaging                                               |
| `tv-shell`                               | Fire TV / Android TV shell (WebView + embedded loopback server) |
| `apps/tv-e2e`, `apps/xtream-mock-server` | Playwright suite and its fake provider                          |
| `libs/shared/*`                          | Provider, M3U, EPG and TMDB helpers from upstream               |

CI (`.github/workflows`) runs the checks and the E2E suite on every pull
request, and `Build TV packages` publishes `tv-latest` from `master`. A pull
request from this repository also publishes its app to `tv-live-pr-<number>`,
which a TV can follow from Settings → About → Updates.

## License

[MIT](LICENSE.md), as upstream. The IPTVnator name and logo belong to the
upstream project ([4gray](https://github.com/4gray)), so this fork uses its own
name and logo.
