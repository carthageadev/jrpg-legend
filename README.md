# JRPG Legends

A retro JRPG library and preservation showcase, built with **Vite + React 19 + TypeScript + Tailwind CSS 4** and deployed as a single Vercel project.

Ten real JRPGs are hardcoded into the catalogue, and every one of them is **playable right in the browser**: EmulatorJS runs the emulator core client-side via WebAssembly, while a small Vercel Function streams each game's ROM archive with CORS headers.

## What's inside

- **Playable catalogue** - 10 verified JRPGs across SNES, Game Boy Advance and Mega Drive:
  Chrono Trigger, EarthBound, Final Fantasy VI, Secret of Mana, Phantasy Star IV, Shining Force II, Beyond Oasis, Final Fantasy IV Advance, Breath of Fire and Lufia: The Ruins of Lore.
- **EmulatorJS launch overlay** - loads EmulatorJS 4.x from `https://cdn.emulatorjs.org/stable/data/`, downloads the game's 7z archive from `/api/rom?slug=<id>`, extracts it in the browser and boots the right core (`snes` → Snes9x, `gba` → mGBA 0.10, `segaMD` → Genesis Plus GX). Each session runs inside a fresh same-origin `srcdoc` iframe, so EmulatorJS's global classes never collide when you close one game and launch another, and nothing leaks into the React window.
- **Real save states** - the three save slots call EmulatorJS `gameManager.getState()` / `loadState()`. State bytes are stored per game/slot in IndexedDB (`jrpg-legends-save-states`); slot metadata stays in `localStorage`.
- Pause / resume, soft reset, CRT / LCD display overlays, Esc to close, and a clear error state with retry + direct `.7z` download.
- Grid / shelf layout with search, rarity filters, sorting and keyboard navigation.
- Inspector rail, Chronicle timeline and Preservation overview.
- **Cover art fetched live from Wikipedia / Wikimedia** - there are no bundled, generated or AI-made image files in the project; the only pipeline carried over from the old Next.js site is the cover-art lookup, now run through the Wikipedia API directly.

## Architecture

```
Browser
  ├─ React app (Vite, bundled to a single index.html)
  └─ LaunchOverlay ──► EmulatorJS loader.js + WASM core (cdn.emulatorjs.org)
          │
          └─ GET /api/rom?slug=<id> ──► Vercel Function (api/rom.ts)
                                             │  allow-listed slug only
                                             ▼
                                      lolroms.com archive mirror (7z)
```

### Serverless ROM relay (`api/rom.ts`)

The upstream archive mirror does **not** send CORS headers, so a browser cannot fetch a ROM from it directly. The relay solves that without opening a proxy:

1. Accepts only slugs present in `src/romCatalog.ts` (`GET /api/rom?slug=chrono-trigger`). Arbitrary URLs are never fetched.
2. Fetches the verified 7z archive from the upstream mirror and checks that the response really is a 7z archive (magic `37 7A BC AF 27 1C`). The mirror answers unknown paths with an HTML page and HTTP 200, so this check matters.
3. Returns the archive with `Access-Control-Allow-Origin: *`, `Content-Type: application/x-7z-compressed`, `Content-Length`, `Content-Disposition`, and CDN caching (`s-maxage=86400, stale-while-revalidate=604800`). `OPTIONS` and `HEAD` are supported; `?download=1` switches to `attachment`.
4. Archives are capped at 4.5 MB (the largest catalogue entry is ~4.15 MB) to stay under Vercel's buffered function response limit.

The exact same handler runs locally: `vite.config.ts` mounts it as middleware on `/api/rom` for `bun run dev` and `bun run preview`. No environment variables are required.

### ROM catalogue (`src/romCatalog.ts`)

Single source of truth shared by the serverless relay and the website (`src/data.ts`). Each entry records the upstream 7z path, archive size, ROM size, ROM file name, CRC32 of the extracted ROM and the EmulatorJS system. `src/data.ts` fails fast at module load if the website catalogue and ROM catalogue ever drift apart.

All ten games were selected from the atlas ROM index, downloaded, extracted and checksummed. The paths in `romCatalog.ts` are the verified live mirror paths; Genesis titles live under `SEGA/Mega Drive - Genesis` on that mirror.

| Slug | Game | System | ROM CRC32 |
| --- | --- | --- | --- |
| `chrono-trigger` | Chrono Trigger | SNES | `2D206BF7` |
| `earthbound` | EarthBound | SNES | `DC9BB451` |
| `final-fantasy-vi` | Final Fantasy VI | SNES | `A27F1C7A` |
| `secret-of-mana` | Secret of Mana | SNES | `D0176B24` |
| `phantasy-star-iv` | Phantasy Star IV | Mega Drive | `FE236442` |
| `shining-force-ii` | Shining Force II | Mega Drive | `4815E075` |
| `beyond-oasis` | Beyond Oasis | Mega Drive | `C4728225` |
| `final-fantasy-iv-advance` | Final Fantasy IV Advance | GBA | `FEEEBDE4` |
| `breath-of-fire` | Breath of Fire | GBA | `F06422A8` |
| `lufia-ruins-of-lore` | Lufia: The Ruins of Lore | GBA | `DE5FFCBC` |

### Emulator controls (EmulatorJS defaults)

- Arrow keys: D-pad
- `Z` / `X`: confirm / cancel (RetroArch buttons 1 / 2)
- `A` / `S`: buttons 3 / 4
- `Enter`: Start · `V`: Select
- `Q` / `E`: shoulder buttons
- The in-emulator toolbar at the bottom of the stage also exposes save/load, fast-forward, volume, settings and fullscreen.
- `Esc` closes the session and frees the emulator.
- A denied screen Wake Lock notice is treated as non-fatal, because emulation keeps running with audio and video; genuine boot errors still show the retry/download screen.

## Getting started

```bash
bun install
bun run dev      # Vite dev server + local /api/rom relay
bun run build    # production build -> dist/
bun run preview  # preview the production build (with /api/rom middleware)
bun run typecheck
```

## Cover art

Client entry point: `src/services/gameArt/index.ts`

```ts
import { fetchGameArt, getCachedGameArt } from './services/gameArt';

const art = await fetchGameArt({ title: 'Chrono Trigger', console: 'SNES' });
// -> { url, source: 'wikimedia', fromCache, title? }
```

- `GameCoverImage` (`src/components/GameCoverImage.tsx`) resolves every cover through the Wikipedia pipeline on mount. There is no bundled artwork and no AI-generated imagery - covers come from the Wikipedia API and are cached in `localStorage` (`cover_wikimedia:<title>:<core>`).
- `wikimedia.ts` queries `action=query&prop=pageimages&pilicense=any` for the game's article title. Concurrent lookups (the whole grid mounting at once) are batched into **one** request; misses fall back to Wikipedia search, then to the infobox image via `action=parse`.
- The library grid (`LibraryStage.tsx`) derives one uniform card size from the stage height so whole rows fill it top to bottom, with no blank band and no OS scrollbar. Each wheel gesture or touch swipe snaps exactly one row, and keyboard navigation turns the page when the selected card crosses a row edge. Covers use `object-fit: cover` to zoom/crop to every frame edge, with a blurred copy behind them.
- The inspector rail shows the active cover only once: a slightly blurred top backdrop masked into the rail color, with the title and subtitles over it. Their colors are picked from the brightness of the art band directly behind them, with a matching light or dark scrim so every cover stays readable. There is no second framed thumbnail.
- `Breath of Fire` and `Final Fantasy IV Advance` carry a `wikiTitle` hint (`Breath of Fire (video game)`, `Final Fantasy IV`) because their exact catalogue titles are a series page / redirect.
- The Wikipedia API is called directly from the browser (`origin=*`), so it needs no keys or serverless functions.
- Game emulation aside, the site ships no raster image assets: console line-art and the favicon are inline SVG drawn in code.
- Catalog console ids (`SNES`, `GBA`, `GEN`, plus legacy `SAT`, `DC`, `PSX`, `NES`) are mapped to platform slugs automatically.

## Deploying to Vercel

One repository, one Vercel project - the frontend and the serverless relay deploy together:

```bash
vercel          # preview deployment
vercel --prod   # production deployment
```

`vercel.json`:

- Framework preset: `vite`
- Install command: `npm install` · Build command: `npm run build` · Output directory: `dist`
- `api/rom.ts` is auto-detected as a Node.js Vercel Function (`maxDuration: 30`)
- All non-function paths rewrite to `/index.html` (SPA routing); `/api/rom` is served by the function
- Hashed assets under `/assets/*` are cached immutably

If Vercel's servers are ever blocked from reaching the upstream mirror, the relay returns a clear `502`/`504` JSON error and the launch overlay offers retry + direct download; the catalogue and relay can then be re-pointed at a mirror or second storage repository without touching the UI.
