<div align="center">

<img src="docs/brand/app-icon.png" width="112" alt="" />

# אל בורות המים

**דרכון הטיולים של ישראל** — מפה של כל השבילים המסומנים בארץ, סימון מסלולים שעשיתם, איסוף מוצ׳ילות והישגים, ויומן טיולים. אפליקציית ווב (PWA) בעברית, מימין לשמאל.

[el-borot-hamayim.vercel.app](https://el-borot-hamayim.vercel.app)

<img src="docs/screens/trails.jpg" width="200" alt="השבילים" /> <img src="docs/screens/trail.jpg" width="200" alt="עמוד מסלול" /> <img src="docs/screens/selected.jpg" width="200" alt="מסלול נבחר על המפה" /> <img src="docs/screens/saved.jpg" width="200" alt="סימון שעשיתי" />
<img src="docs/screens/passport.jpg" width="200" alt="הדרכון" /> <img src="docs/screens/journal.jpg" width="200" alt="יומן" /> <img src="docs/screens/map.jpg" width="200" alt="מפה" /> <img src="docs/screens/social.jpg" width="200" alt="חברים" />

<sub>Screenshots from the preview build. The map shown is the no-WebGL fallback; phones get the styled vector map.</sub>

</div>

## מה יש באפליקציה

| | |
|---|---|
| **מפה** | כל המסלולים המסומנים בישראל, על מפה בגווני תכלת וחום. חום = עוד לא עשיתם, כחול = עשיתם. חיפוש וסינון בשורה אחת, ומונה המוצ׳ילות. גיליון זכוכית צף עם המסלולים שבאזור. |
| **מסלול נבחר** | כרטיס עם תמונה, אורך, עלייה, זמן משוער, דרגת קושי וכמה מוצ׳ילות תקבלו, וכפתור "סימון שעשיתי". |
| **השבילים** | שתי לשוניות בלבד, מסלולי יום ושבילים ארוכים, עם כרטיסי תמונה גדולים וסינון לפי אזור. |
| **עמוד מסלול** | תמונה, נתונים, סימון השבילים, איך מגיעים (Waze / Apple Maps), מפה עם התחלה וסיום, מקטעים, וקישורים ללמטייל, טיולי ורשות הטבע והגנים. |
| **הדרכון** | המוצ׳ילות שנאספו, שישה הישגים עגולים, ומפת "איפה אני מטייל/ת" שמורכבת מהמסלולים עצמם. |
| **יומן** | כל טיול שסימנתם, עם תמונות, הערות וכרטיס שיתוף (סטורי / פוסט / ריבוע). |
| **חברים וחדרים** | הרשמה עם אימייל וסיסמה, חברים, חדרים לקבוצות טיול, ופרטיות לכל פרופיל. מאובטח ב-RLS. |

## Stack
Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · MapLibre GL 6 (Leaflet fallback without WebGL) · Supabase (Auth + Postgres + RLS) · Vercel · PWA.

## Data — what's real
- **Routes**: OpenStreetMap (© OpenStreetMap contributors, ODbL). `scripts/ingest.mjs` runs before every build and pulls every marked hiking route in Israel from Overpass: national/regional trails with their segments, plus about 280 local day routes. Fragments, cycling routes and duplicates are excluded and listed in `public/data/ingest-report.json`. If Overpass is down, committed snapshots in `data/snapshot/` are used.
- **Photos** (297 of 319 routes): `scripts/geo-photos.mjs` searches Wikimedia Commons for photos **taken next to each route** (start, middle and end points). Only CC BY / CC BY-SA / CC0 / public-domain landscape JPEGs pass. Signs, maps, museum objects, people and vehicles are rejected. The result is committed in `data/photos.json`, so builds don't depend on Commons, and every photo carries its author and licence.
- **Elevation**: SRTM through OpenTopoData, labelled "אומדן".
- **Content from Lametayel / Tiuli / the Parks Authority is never copied.** The trail page links out to them.
- Nothing is invented. Unknown values are hidden or marked as an estimate.

## Scoring — מוצ׳ילות (v3)
`(km × 5 + estimated hours × 6 + climb ÷ 50) × difficulty` with multipliers easy 1.00 / moderate 1.15 / hard 1.35 / very hard 1.55, and `hours = km/4 + climb/600`. Points are given once per segment, on its first completion. The calculation is shown on every trail page (`src/lib/rewards.ts`).

## Run locally
```bash
npm install
npm run dev            # uses public/data from the last ingest
npm run ingest         # refresh routes (needs network)
node scripts/geo-photos.mjs   # refresh photos (needs network, ~35 min)
npm test && npm run typecheck && npm run lint
```

## Supabase
Project `el-borot-hamayim-db`. Migrations are in `supabase/migrations/`. Vercel needs `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (the publishable key — no service-role key anywhere). Dashboard steps (Site URL, optional "Confirm email") are in [`docs/social-setup.md`](docs/social-setup.md).

## Docs
[`docs/brand.md`](docs/brand.md) — mark, palette, surfaces · [`docs/architecture.md`](docs/architecture.md) · [`docs/data-sources.md`](docs/data-sources.md) · [`docs/social-setup.md`](docs/social-setup.md)

## Known limitations
- No GPS recording or GPX import (by design).
- Terrain type is not available as verified data, so it isn't shown.
- Walking times are estimates from distance and climb.
- Map credits (OpenStreetMap / OpenFreeMap) are required by the licence and sit behind the small "i" on the map.
