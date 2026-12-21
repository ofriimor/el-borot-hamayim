# Data sources and licensing

| Data | Source | Licence / terms | Use |
|---|---|---|---|
| Route geometry, names, markings (`osmc:symbol`), start/access nodes, descriptions | OpenStreetMap (Overpass API, OSM API) | ODbL 1.0 — attribution "© OpenStreetMap contributors" | routes, lengths computed from geometry, start/end points, marking |
| Curated long trails (official length, difficulty, segments, seasons, marking) | `data/catalog.json`, from official trail bodies' public pages (cited in the catalog) | facts only, no copied text | official values labelled "רשמי" |
| Photos | Wikimedia Commons, via the route's own Wikipedia article | CC BY / BY-SA / CC0 / PD only; author and licence stored and shown | hero and cards; signs, maps, plaques, memorials and tiny images rejected; OSM-tag photos not used (often signposts) |
| Descriptions | Hebrew Wikipedia summary of the route's own article; OSM `description:he` | CC BY-SA 4.0 (shown with a link); ODbL | "על המסלול" |
| Elevation gain | OpenTopoData SRTM 30 m (keyless, free) | public-domain SRTM | always labelled "אומדן" |
| Vector basemap | OpenFreeMap (OpenMapTiles schema) | OSM ODbL + OpenMapTiles attribution | attribution kept visible |
| Fallback raster tiles | tile.openstreetmap.org | OSMF tile usage policy (light use, attribution) | only on devices without WebGL2 |

Not used: KKL, Tiuli and other commercial or restricted sites (no open licence for republication). Nothing is invented: unknown values show "לא זמין"; estimates are labelled.

## Remaining gaps
- Segment lengths of שביל הגולן: no open, verified per-segment source — shown as "~ (אומדן)", an even split of the official 120 km.
- שביל ישראל: no verified segment list in an open source — one segment.
- Terrain type, parking, public transport, water crossings and technical obstacles: not available from a reliable open source yet — shown as "לא זמין" or omitted.
- Direction of travel and multi-marking sequences: not in verified data — not inferred.
- Elevation profiles: only totals are stored.
- Photos: few routes have their own Wikipedia article with a usable photo; the rest show the route's real outline.
