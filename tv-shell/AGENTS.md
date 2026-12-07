# IPTVnator TV for Fire TV / Android TV

An Android WebView shell around the TV app (`apps/tv`). Its embedded loopback
server (`android/app/.../server`, `android/backend`) serves the bundled app and
fetches provider APIs for it. See [README.md](README.md) to build and install.

- `./gradlew :backend:check` from `tv-shell/android` tests the provider backend
  on the JDK.
- `./gradlew :app:assembleRelease` after `scripts/bundle-tv-app.sh` builds the APK.
