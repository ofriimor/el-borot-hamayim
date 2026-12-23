# How `data/compiled` was made

These scripts turned an OpenStreetMap extract, published route descriptions and SRTM heights into the files the app
ships. They are kept so that every number can be traced; the site build never runs them, and it downloads nothing.

1. `net.py`, `core.py`: hiking relations, their ways in walking order, paint colours, heights, simplification.
2. `mm.py`: matches a known walk onto mapped paths, so its line and its mark sequence come from the map.
3. `notes.py`: safety notes, written for this app.
4. `final.py`: names, regions, filters (at least about half an hour of walking; nothing in Judea and Samaria or Gaza) and output.
5. `areas.py`: the outlines `tests/data.test.ts` uses to prove the last rule.
6. `segment_places.py`, `segments.py`: the springs, peaks, camps and ruins along the long trails, and the division of each
   long trail into segments. The Israel Trail follows the published 56; the Golan, Ramon, Sea to Sea and Sanhedrin trails
   their published ones; the others are cut about a day apart by us. Lengths and heights are always measured.
7. `m2.py`, `select_new.py`, `names2.py`, `add.py`: the second round, 142 more day routes. A better matcher, stricter
   checks (length within 7%, at least 95% of the line on mapped paths, never 200 m away), names and safety notes.
   `add.py` only adds; it does not touch the routes already there.

They expect the intermediate extracts in `work/` (not committed, over 1 GB). What each route rests on, and why routes
were left out, is in `data/compiled/checked.json`.
6. `traits.py`: what lies along each route (water, views, history, caves, forest, stream bed), for Naomi.
