# IPTVerse TV app

The Preact/Vite client shared by Samsung Tizen, LG webOS and the Fire TV APK.

- `pnpm nx serve tv` and open <http://localhost:4310>. Use the arrow keys,
  Enter and Escape for directional navigation, OK and Back.
- `pnpm nx test tv` runs the unit tests; `pnpm nx e2e tv-e2e` the browser flows
  with synthetic sources; `pnpm nx run tv:verify-build` checks the build and
  package inputs.
- `loader.js` runs the newest app the TV has (packaged or downloaded from the
  `tv-live` branches); see its header comment.
