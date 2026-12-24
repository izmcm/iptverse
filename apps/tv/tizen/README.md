# IPTVerse on a Samsung TV

IPTVerse is not in the Samsung store: you install it in Developer Mode
with [Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung), which signs
it for your TV. It needs Tizen 5.5 or newer (2020 models on). The TV talks to
Xtream and M3U providers itself; there is no server to host.

## 1. Developer Mode (TV, once)

1. Open **Apps** and type `1 2 3 4 5` with the remote (or the on-screen
   keypad).
2. Turn **Developer mode** on and enter, as **Host PC IP**, the address of
   the computer or phone that will run Apps2Samsung.
3. Restart the TV: hold the power button until the logo appears.

## 2. Install (Apps2Samsung)

1. Install [Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung/releases/latest)
   (Windows, macOS, Linux or Android) and open it. It finds the TV; if not,
   use **⋯ → Add TV by IP…**.
2. Pick the app, either way:
    - **From this repository**: add `https://github.com/izmcm/iptverse` under
      **Settings → Installing → Your sources** and choose IPTVerse.
    - **From a file**: download `IPTVerse.wgt` from the
      [`tv-latest` release](https://github.com/izmcm/iptverse/releases/tag/tv-latest),
      then under **Advanced options** turn on **Custom WGT** and choose it.
      The file is unsigned on purpose: a TV only accepts apps signed for
      itself.
3. Install. The first time, Apps2Samsung asks you to sign in with a Samsung
   account to create your TV's certificate, then reuses it.

**IPTVerse** appears under Apps. You install it once: it updates itself
(Settings → About → Updates), and your sources and settings stay on the TV.

## First run

- **Add a source** under Sources: Xtream (server, username, password) or an
  M3U link. An Xtream panel's M3U link (`get.php?username=…&password=…`) is
  saved as an Xtream source, so series, film details and the guide work.
- **Add from phone** saves typing with the remote: the TV shows a QR code and
  a 6-digit code; on a phone on the same Wi-Fi, fill in the source and send
  it.
- **Subtitles** for films and episodes come from Stremio addons
  (OpenSubtitles v3 by default). Settings → Subtitles holds the addon URLs
  and your languages as codes, in order (`pob` Portuguese (Brazil), `por`
  Portuguese, `eng` English, `spa` Spanish…). While watching, **Subtitles**
  lists every language offered and adjusts delay, size, position, opacity and
  colours with a live preview.

## Troubleshooting

- **Apps2Samsung does not find the TV**: check that Developer mode is on, that
  Host PC IP is the device running Apps2Samsung, and that both are on the same
  network; then restart the TV.
- **Install fails with a certificate or signature error**: an IPTVerse
  signed with another certificate is installed. Remove it from Apps and
  install again.
- **Two IPTVerse apps under Apps**: builds before 2026-12-24 used another
  package ID, so they install as a separate app. Add your sources to the new
  one (Add from phone helps), then remove the old one.
