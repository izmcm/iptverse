# IPTVerse

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Viewers using their own IPTV sources on a television, navigating with a remote
or pointer. The maintainer confirmed that everyday viewers and experienced IPTV
users are equally important: make the main viewing path simple while retaining
access to advanced source and playback settings.

## Product Purpose

This fork only builds the TV app: Samsung (Tizen), LG (webOS) and the Fire TV
APK, which wraps the same app.

Let users browse, watch and resume their own live TV, movies and series on the
television. IPTVerse supplies the player, not channels or subscriptions.

## Positioning

A TV client for M3U and Xtream Codes sources, talking to the providers directly
from the TV with no server to host. It offers directional navigation, native
television playback, phone-assisted source entry and local viewing state.

## Operating Context

- Preact and Vite build one web application, packaged for Samsung Tizen (.wgt),
  LG webOS (.ipk) and the Fire TV APK (`tv-shell`). The build targets
  Chromium 68 (LG webOS 5).
- Users add sources, browse catalogs or the live guide, start playback, and
  return to favorites or continue watching.
- The TV talks to providers directly. In the Fire TV APK an embedded loopback
  server fetches provider APIs for the WebView; no server is hosted anywhere.
- Development starts from the repository root with `pnpm nx serve tv` on port 4310.

## Capabilities and Constraints

- Use the TV's native video adapter. The TV runtime is browser-only: no Node.
- Preserve Chromium 68 compatibility and packaged `file://` startup behavior.
- Favorites, viewing history and resume positions stay local to the TV.
- Xtream supplies programme guides. M3U XMLTV, archive playback and DRM are
  outside the current scope.
- Focus and browsing must not start or replace playback. Preserve directional
  navigation, platform Back, modal focus ownership and return to the originating
  item after playback or detail navigation.
- Phone entry reduces reliance on typing with the television remote. Source
  credentials and resolved stream URLs must not be logged.
- Browser tests provide development evidence; they do not certify the real
  television's remote, codecs or native playback behavior.

## Brand Commitments

Keep the IPTVerse identity: the violet play-and-ring mark (`apps/tv/make-icons.mjs`) and the violet accent (`--tv-accent`). The maintainer prohibits decorative vertical side borders or accent
strips, including shadow and pseudo-element imitations.

## Evidence on Hand

- [TV entry point](src/main.tsx) and [TV features](../../libs/tv/feature/project.json).
- [Fire TV shell](../../tv-shell/README.md) and [Samsung guide](tizen/README.md).
