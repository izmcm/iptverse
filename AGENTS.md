# Repository guidance

This fork builds only IPTVerse, a TV app based on IPTVnator: one Preact/Vite client (`apps/tv`,
`libs/tv/*`) packaged for Samsung Tizen (.wgt), LG webOS (.ipk) and Fire TV
(the Android shell in `tv-shell`, which bundles the same app). The TV talks to
Xtream and M3U providers directly; there is no server to host.

## Commands

- Use the Node version in `.nvmrc` and `pnpm install --frozen-lockfile`.
- `pnpm nx serve tv` runs the app at <http://localhost:4310> (arrows, Enter,
  Escape for the remote).
- `pnpm nx run-many -t lint,typecheck,test` runs every check;
  `pnpm nx e2e tv-e2e` runs the Playwright suite against the built app and
  `apps/xtream-mock-server`.
- `pnpm nx run tv:package` builds the LG .ipk and the Samsung input;
  `tv-shell/README.md` builds the Fire TV APK.

## Invariants

- Chromium 68 compatibility (LG webOS 5) and packaged `file://` startup.
- The TV runtime is browser-only: no Node built-ins in `apps/tv` or `libs/tv`.
- Production files stay under 400 lines (tests 1200); never add to the
  max-lines baseline.
- Never log provider credentials or resolved stream URLs.
