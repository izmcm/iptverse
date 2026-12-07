# Xtream mock server

A small Express server that fakes an Xtream Codes provider (and a fictional
TMDB) for development and the TV E2E suite. Data comes from `@faker-js/faker`
with a seed per credential pair, so the same login always returns the same
catalog. Nothing leaves the machine.

```sh
pnpm nx run xtream-mock-server:serve              # http://localhost:3211
pnpm nx run xtream-mock-server:serve-with-watch   # restarts on changes
```

`PORT`, then `XTREAM_MOCK_PORT`, moves it off `3211`. `pnpm nx e2e tv-e2e`
starts its own copy on a free port.

To try the TV app against it, run `pnpm nx serve tv` and add an Xtream source
with server `http://localhost:3211`, username `marketing` and password
`marketing`.

## Accounts

The username and the password are the same word. Any other pair gets an
auto-generated catalog (6 categories of 30 items each).

| Account                   | What it serves                                                                                     |
| ------------------------- | -------------------------------------------------------------------------------------------------- |
| `marketing`, `marketing2` | Fictional demo catalog with local artwork, the same in both, used for the screenshots and most E2E |
| `user1` / `pass1`         | Default catalog, 8 categories of each kind                                                         |
| `large`, `stress`         | Big catalogs (20 × 200, 16 × 120)                                                                  |
| `performance`             | 100,000 items, no Faker                                                                            |
| `category-scroll`         | 800 live categories                                                                                |
| `series`, `minimal`       | Series-heavy and edge-case catalogs                                                                |
| `epg`, `epglong`          | Stable programme guide, with a long-title variant                                                  |
| `tzoffset`                | Panel time zone given as `UTC+3`; the offset comes from the server clock                           |
| `emptyvod`                | Films with empty metadata                                                                          |
| `multisrc1`, `multisrc2`  | Two sources sharing one catalog                                                                    |
| `live-fallback`           | Local HLS failures and a playable TS channel                                                       |
| `streamdrop`              | Episodes whose stream drops mid-play                                                               |
| `downloadqueue`           | 4 series of 4 episodes                                                                             |
| `silent`                  | Film and series details that never answer                                                          |
| `expired`, `inactive`     | Expired and disabled accounts                                                                      |

## Routes

| Route                                                  | What it does                                                                                 |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `GET /player_api.php?username=…&password=…[&action=…]` | Xtream API: account info, categories, streams, `get_vod_info`, `get_series_info`, short EPG… |
| `GET /live/…`, `/movie/…`, `/series/…`                 | Streams: local media for the demo accounts, a public HLS test stream otherwise               |
| `GET /playlist.m3u`, `/tv-playlist.m3u`                | M3U playlists                                                                                |
| `GET /tmdb/3/…`, `/tmdb/t/p/…`                         | Fictional TMDB API and images for the demo catalog (no key needed)                           |
| `GET /health`, `POST /reset`                           | Health check; clear the generated caches                                                     |

```sh
curl "http://localhost:3211/player_api.php?username=marketing&password=marketing&action=get_vod_categories"
```

The demo artwork lives in `public/marketing/{poster,backdrop,episode}/`;
missing images fall back to generated SVGs. `src/fixtures` holds the small
video files the streams use (see its [README](src/fixtures/README.md)).

## Screenshots

`apps/tv-e2e/src/presentation.e2e.ts` captures the TV against the `marketing`
account into `dist/tv-verification/cinema-*.png`. The README screenshots in
`apps/tv/docs/screenshots` are WebP copies of those.
