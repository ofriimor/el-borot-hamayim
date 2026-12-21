# Architecture

## App shell and layering
- `AppShell` renders the page, a full-width bottom navigation docked to the bottom edge (mobile) or a slim top bar (desktop), the achievement toast and the splash.
- One z-index scale in `globals.css`: `--z-map 0 · --z-map-ui 10 · --z-sheet 20 · --z-nav 30 · --z-modal 40 · --z-toast 50 · --z-overlay 60` (`.z-*` classes). No ad-hoc values.
- `--nav-total = nav height + safe-area-inset-bottom`. Scrolling screens get `.page-bottom` so their last item clears the bar; the map sheet and the trail page's primary action dock at `bottom: var(--nav-total)`.
- Modals are portalled to `<body>` (a modal inside the sheet would inherit the sheet's stacking context and sit under the navigation — that was the root cause of hidden buttons).
- Root causes fixed from the screenshots: global `overflow-x:hidden` hid real overflow (removed); trail rows used negative margins with content at the edge (rewritten inside their own padding); the sheet ended under a floating nav (now docked above it); modals in stacking contexts (portalled).

## Map
- `TrailMap` → MapLibre (WebGL2) or `FallbackMap` (Leaflet + OSM raster) when WebGL2 is missing or the style fails, with a retry.
- Two states: `todo` (Eugenia Red) / `done` (Galilee Green). Clusters sum `done` via `clusterProperties`; fully done clusters turn green, mixed clusters get a green core sized by the done share.
- On the map screen only search (with filters inside it) and the backpack counter float; the sheet has peek/half/full with drag, flick velocity and spring settle.

## Data and scoring
- Difficulty (`src/lib/difficulty.ts`): a published grade wins; otherwise effort km = distance + climb / 100. Four grades: under 8, 8–16, 16–25, 25 and up. It measures effort only, not exposure or water.
- Climb: elevation profiles sampled along each line (`scripts/lib/elevation.mjs`), summed per segment and per trail. An official total replaces the computed one when it exists.
- The Golan Trail is cut into its 13 official segments at catalogued boundary points (`scripts/lib/split.mjs`, by Rani Giterman).
- Build-time pipeline `scripts/ingest.mjs` (OSM, Wikimedia, OpenTopoData) → `public/data/trails.json` + per-route geometry; committed snapshots in `data/snapshot/` when sources are down.
- New per-route fields: `end` (linear routes), `description` (OSM `description:he`), `wiki` (Hebrew Wikipedia summary + link), fragments under 300 m excluded and reported.
- Scoring v3 (`src/lib/rewards.ts`): `(km×5 + estHours×6 + gain/50) × terrain`; provisional when data is missing; awards stored on the activity with inputs and version; first completion only.
- Completion: `CompletionSheet` (date, optional duration/notes/photos, expected reward, whole-trail mode). Journal naming in `src/lib/journal.ts` — the segment is the unit of completion.

## Social
- Supabase project `el-borot-hamayim-db` (separate from other apps). Tables: `profiles`, `profile_stats`, `shared_activities`, `friendships`, `rooms`, `room_members`; RLS on all; relationship helpers in a non-exposed `private` schema; RPCs `find_by_handle`, `friend_cards`, `join_room`.
- Stored: the profile, aggregate stats, explicitly shared hikes, and a private journal backup only its owner can read (`src/lib/sync.ts`: newest edit wins, deletions are kept as tombstones). Photos and GPS tracks never leave the device. Profiles are visible to friends by default.
- See `docs/social-setup.md`.
