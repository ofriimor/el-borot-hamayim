# Data sources and licensing

| Data | Source | Licence / terms | Use |
|---|---|---|---|
| Route lines, names, marks (`osmc:symbol`), places on the way | OpenStreetMap | ODbL 1.0, "© OpenStreetMap contributors" | lines, lengths, order of marks, springs, peaks, camps, water |
| Names of streams, springs, peaks, caves, viewpoints; army training areas; roads | Overture Maps, release 2026-12-16.0 (base and transportation themes, made from OpenStreetMap) | ODbL 1.0, covered by the OpenStreetMap credit | naming marked trails that have no name, notes about training areas, checking that a start can be reached |
| Which walk is a route, its name, loop or linear, grade, division into segments | published descriptions by the trails' own bodies and hiking sites | facts only, no copied text | checked against the mapped line; listed per route in `data/compiled/checked.json` |
| Heights | SRTM 30 m | public domain | climb, descent and the height graph |
| Photos | Wikimedia Commons | CC BY / BY-SA / CC0 / PD; author and licence on the photo itself (a tap), on the share image and on `/credits` | routes, segments, the empty journal |
| Vector map | OpenFreeMap (OpenMapTiles schema) | ODbL + OpenMapTiles attribution, always readable in the corner of the map | the map |
| Forecast and warnings | Israel Meteorological Service, public XML and RSS files | source and disclaimer beside the forecast and on `/credits`; read by our server and cached, never by visitors directly | Naomi: weather and flood checks for the chosen day |
| Towns and their coordinates | npm `israel-geolocation` 1.0.1 (akivaschiff) | MIT | Naomi: where a drive starts |
| Fallback tiles | tile.openstreetmap.org | OSMF tile policy | devices without WebGL2 |

## Rules
- A length is measured on the line that is drawn. A published grade is kept only when the published length agrees with it.
- A route needs about half an hour of walking or more. Shorter ones were removed.
- No route lies in Judea and Samaria or Gaza (`tests/data.test.ts`, `tests/segments.test.ts`). The one exception is the official Israel Trail, which crosses the Green Line for about 0.5 km near Latrun, up to 170 m beyond it, and runs along it before Meitar. The pages of those segments say so (`scripts/compile/border.py`).
- What is not known is left out, not guessed.
- A marked trail without a name of its own is called after what it passes. `checkedAgainst` in `checked.json` then points to its OpenStreetMap relation: such a route was checked against the map only, and has no published grade or season.
- A training area on the map is a reason to check, not proof that a trail is closed, and no note is not proof that it is open.

## Segments of the long trails
- **Israel Trail**: the 56 segments published by the Society for the Protection of Nature in Israel.
- **Golan, Ramon, Sea to Sea, Sanhedrin**: their published segments or days.
- **The others**: no division was published. They are cut about a day apart, at a place a car can reach where there is one.
- Heights and lengths of all segments are measured the same way as for day routes.

## Known limits
- Some long trails are mapped only in part. The app says so on their page and measures only what is mapped.
- Heights come from a 30 m grid: in narrow canyons the climb is approximate.
- Water taps are as mapped. The app always advises carrying enough water.

## Photos
`scripts/geo-photos.mjs` looks for a photo taken near each route and rejects signs, maps, objects, people and close-ups. A route without one shows its own line.

Every segment of a long trail has a photo taken on or near it: usually within 2 km of its line, chosen by eye from Commons files with a camera location. `distanceKm` in `data/photos.json` is the distance from the line.
