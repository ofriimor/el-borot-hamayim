# Architecture

## App shell and layering
- `AppShell` renders the page, a full-width bottom navigation docked to the bottom edge (mobile) or a slim top bar (desktop), the achievement toast and the splash.
- One z-index scale in `globals.css`: `--z-map 0 · --z-map-ui 10 · --z-sheet 20 · --z-nav 30 · --z-modal 40 · --z-toast 50 · --z-overlay 60` (`.z-*` classes). No ad-hoc values.
- `--nav-total = nav height + safe-area-inset-bottom`. Scrolling screens get `.page-bottom` so their last item clears the bar; the map sheet and the trail page's primary action dock at `bottom: var(--nav-total)`.
- Modals are portalled to `<body>` (a modal inside the sheet would inherit the sheet's stacking context and sit under the navigation — that was the root cause of hidden buttons).
- Root causes fixed from the screenshots: global `overflow-x:hidden` hid real overflow (removed); trail rows used negative margins with content at the edge (rewritten inside their own padding); the sheet ended under a floating nav (now docked above it); modals in stacking contexts (portalled).

## Map
- `TrailMap` → MapLibre (WebGL2) or `FallbackMap` (Leaflet + OSM raster) when WebGL2 is missing or the style fails, with a retry.
- The map opens with start points only: one per day route and one per segment, red until walked and green after. Nearby points gather into clusters. A line is drawn once its trail is chosen.
- On the map screen only search (with filters inside it) and the backpack counter float; the sheet has peek/half/full with drag, flick velocity and spring settle.

## Data and scoring
- Difficulty (`src/lib/difficulty.ts`): a published grade wins; otherwise effort km = distance + climb / 100. Four grades: under 8, 8–16, 16–25, 25 and up. It measures effort only, not exposure or water.
- Data is compiled ahead of time by `scripts/compile` and committed in `data/compiled`; `scripts/publish-data.mjs` copies it to `public/data` before a build. No network at build time.
- `trails.json` holds every trail with light lines; the exact line of a day route or a segment is in `geo/<id>.json` and `geo/seg-<segment id>.json`, loaded when its page opens.
- **Segments**: each of the long trails is divided. `/trails/[id]/[n]` shows one as a route of its own through `segmentTrail()`, so the day-route components are reused, and `/walk/[id]/[n]` follows it. Rules for each trail's division are at the top of `scripts/compile/segments.py`.
- A trail that used to be one record keeps that id in `wholeId`. Old journal entries with it count as all its segments, with the backpacks they earned then.
- Scoring v3 (`src/lib/rewards.ts`): `(km×5 + estHours×6 + gain/50) × terrain`; provisional when data is missing; awards stored on the activity with inputs and version; first completion only.
- Completion: `CompletionSheet` (date, optional duration/notes/photos, expected reward, whole-trail mode). Journal naming in `src/lib/journal.ts` — the segment is the unit of completion.

## Naomi, the trip assistant
- `/naomi` is the chat; `src/lib/guide` holds the logic: `chat.ts` (one turn of the conversation), `match.ts` (selection), `weather.ts` (forecast, warnings, flood rule), `understand.ts` and `wishes.ts` (the local fallback). The AI part is one edge function, `supabase/functions/guide`.
- `/api/weather` (cached 30 minutes) and `/api/warnings` (cached 5 minutes) read the Israel Meteorological Service. If any warnings file is missing the answer is "unknown", never "no warnings".
- `data/compiled/traits.json` says what lies along each route: springs, viewpoints, historic sites, caves, forest, stream bed. Made by `scripts/compile/traits.py`.
- Full design: `docs/naomi.md`.

## Social
- Supabase project `el-borot-hamayim-db` (separate from other apps). Tables: `profiles`, `profile_stats`, `shared_activities`, `friendships`, `rooms`, `room_members` (the last two are unused since 0.16.0); RLS on all; relationship helpers in a non-exposed `private` schema; RPCs `request_friend`, `friend_cards`, `join_room`.
- `/contact` writes to `reports` through the RPC `send_report` (at most 30 an hour). Nobody can read that table through the API; the owner reads it in the Supabase table editor. The daily `alive` call also deletes hashed addresses older than a day and reports older than a year.
- Stored: the profile, aggregate stats, explicitly shared hikes, and a private journal backup only its owner can read (`src/lib/sync.ts`: newest edit wins, deletions are kept as tombstones). Photos and GPS tracks never leave the device. Profiles are visible to friends by default.
- See `docs/social-setup.md`.
