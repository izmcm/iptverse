#!/usr/bin/env bash
# Copies the built IPTVnator TV app (dist/apps/tv of `pnpm nx build tv`) into the
# Android project's assets so the APK ships it.
#   tv-shell/scripts/bundle-tv-app.sh dist/apps/tv
set -euo pipefail
SRC="${1:?usage: bundle-tv-app.sh <dist/apps/tv>}"
HERE="$(cd "$(dirname "$0")" && pwd)"
WWW="$HERE/../android/app/src/main/assets/www"
test -f "$SRC/index.html" || { echo "no index.html in $SRC: run pnpm nx build tv first"; exit 1; }
mkdir -p "$WWW"
# Keep the tracked placeholder; AAPT ignores dotfiles, so .gitkeep never ships.
find "$WWW" -mindepth 1 ! -path "$WWW/.gitkeep" -delete
cp -R "$SRC"/. "$WWW"/
rm -f "$WWW/appinfo.json" "$WWW/large-icon.png" # LG metadata
# Live channels are HLS and the Android WebView has no native HLS: ship hls.js,
# loaded by the TV app only there (libs/tv/data-access/src/hls-fallback.ts).
mkdir -p "$WWW/vendor"
cp "$HERE/../../node_modules/hls.js/dist/hls.light.min.js" "$WWW/vendor/hls.light.min.js"
# The shell injects tv.js as a deferred script after the app's own; load it
# first so the app sees the embedded backend from its very first render.
sed -i.bak 's#<head>#<head><script src="tvshell/tv.js"></script>#' "$WWW/index.html"
rm -f "$WWW/index.html.bak"
grep -q 'src="tvshell/tv.js"' "$WWW/index.html"
echo "TV app bundled into $WWW ($(du -sh "$WWW" | cut -f1))"
