<div align="center">

<img src="public/brand/pack-512.png" width="148" alt="A red hiking backpack, the app's logo" />

# El Borot HaMayim

**אל בורות המים**

Israel's hiking passport: marked trails on one map, a stamp for each one you walk,<br />and an assistant to plan the day with.

[**Open the app**](https://el-borot-hamayim.vercel.app)

[Meet Naomi](#naomi-the-trip-assistant) · [Architecture](#architecture) · [Data](#data-you-can-trust) · [Security](#security-and-privacy) · [Run it](#run-it-locally)

</div>

<br />

## Overview

Planning a hike in Israel means jumping between a map, a few trail sites, a weather forecast and a flood warning page. El Borot HaMayim brings them together in one Hebrew web app that installs to the home screen, and keeps what you have opened available with no signal.

| | |
|---|---|
| **403** day routes | length, climb, walking time, grade, height graph and the order of trail marks |
| **18** long trails | the Israel Trail among them, divided into **142** segments that each have a full page |
| **Naomi** | an assistant to talk with, who finds routes that fit you, the drive and the weather |
| **Passport** | a stamp for every route walked, achievements, and a map of Israel that lights up as you go |
| **Journal** | a private timeline of hikes, with share cards ready for a story or a post |
| **Follow the marks** | the whole screen becomes the trail mark to look for now, and changes along the way |
| **Friends** | compare passports with the people you approve |

The app is named after a song by Naomi Shemer, and the assistant is named in her honour.

## Naomi, the trip assistant

> *"I live in Kfar Yona. Where should we go this Saturday? Something with a view."*

Naomi is a real conversation in Hebrew, typed or spoken. She can answer a question about equipment, compare the routes she has just shown, tell the story of a place, or find a hike that fits the people, the drive and the weather.

### Gemini talks. The app knows.

Gemini understands what a person means and phrases the answer. It does not choose routes and is not a source of facts. When a route is needed, ordinary, tested code selects it from the app's own data, and only then does Gemini hear about it, so that it can talk about it.

```mermaid
flowchart LR
  U([Voice or text]) --> G1[Gemini<br/>understands]
  G1 -->|conversation| O([Reply])
  G1 -->|structured wishes| M[App<br/>filter · score · rank]
  R[(403 checked routes)] --> M
  W[(Israel Meteorological<br/>Service)] --> M
  M -->|chosen routes only| G2[Gemini<br/>phrases the answer]
  G2 --> C{Facts match<br/>the data?}
  C -->|yes| O
  C -->|no| P[Plain answer<br/>from the app] --> O
```

What this separation gives:

- **Routes come only from the data.** Suggestions are drawn as cards from the app's records. The model cannot add one.
- **Answers are checked.** A distance, a time, or a named stream or spring that appears in nothing Naomi was given is caught before it reaches the screen, and the app answers in its own words.
- **Safety stays in code.** Stream-bed routes are held back when rain or a flood warning is expected. In the desert that includes rain up to 50 km away and on the day before.
- **Honest gaps.** If the forecast cannot be read, the app says the weather was not checked.
- **A fallback without AI.** If Gemini does not answer, a local parser still handles simple typed requests.

The full design, including failure modes and limits, is in [docs/naomi.md](docs/naomi.md).

## Architecture

```mermaid
flowchart LR
  subgraph Sources
    OSM[(OpenStreetMap)]
    DEM[(SRTM heights)]
    PUB[(Published trail<br/>descriptions)]
  end
  subgraph Ahead of time
    C[scripts/compile<br/>cross-check · measure · divide]
    D[(data/compiled<br/>in this repository)]
  end
  subgraph Vercel
    APP[Next.js app]
    API[Weather and<br/>warnings routes]
  end
  subgraph Supabase
    DB[(Postgres + RLS)]
    FN[Edge functions]
  end
  OSM --> C
  DEM --> C
  PUB --> C
  C --> D --> APP
  IMS[(Meteorological<br/>Service)] --> API --> APP
  APP <--> DEV[(On the device<br/>journal · photos · GPS)]
  APP <--> DB
  APP --> FN --> GEM[Gemini API]
```

| Layer | Built with |
|---|---|
| App | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Map | MapLibre GL with OpenFreeMap vector tiles, and Leaflet where WebGL is missing |
| Offline | A service worker for pages, scripts and trail data |
| Accounts and social | Supabase: Auth, Postgres with Row Level Security, Edge Functions |
| AI | Gemini, behind an edge function that holds the key, validates and limits |
| Delivery | GitHub Actions for lint, tests, build and types; Vercel deploys `main` |

### Decisions worth knowing

- **Data is compiled ahead of time.** The build downloads nothing, so a release never depends on an outside server and every number can be traced in Git.
- **The journal lives on the device first.** The app is useful with no account and no signal. Signing in adds a private backup.
- **The model sits at the edge of the system.** Replacing Gemini, or losing it, leaves the logic that picks a route untouched.

## Data you can trust

Wrong information on a trail is a safety problem, so accuracy comes before coverage.

- Lengths and climbs are measured on the line that is drawn on the map.
- A published grade is used only when the published length agrees with that line. Without one, effort is calculated as `km + climb in metres / 100`.
- What each route rests on, and what was left out and why, is recorded in [`checked.json`](data/compiled/checked.json).
- What is not known is left out, not guessed.

| Easy | Moderate | Hard | Experienced hikers |
|:---:|:---:|:---:|:---:|
| under 8 | 8 to 16 | 16 to 25 | 25 and up |

The grade measures effort only. It does not account for cliffs, ladders, water or heat, and does not replace checking conditions before setting out.

## Security and privacy

- Row Level Security on every personal table, with narrow grants beneath it.
- A Content Security Policy, and no secret ever shipped to the browser.
- Photos, GPS tracks and exact location stay on the device.
- Friends see totals and the hikes you chose to share. The journal backup can be read only by its owner.
- Public endpoints that cost money or create accounts are rate limited by a salted hash of the address.
- No advertising and no tracking. Deleting an account is immediate and includes the backup.

## Run it locally

```bash
npm install
cp .env.example .env.local   # Supabase details, optional
npm run dev
```

| Command | |
|---|---|
| `npm test` | Unit and data tests (Vitest) |
| `npm run typecheck` · `npm run lint` | Types and style |
| `npm run build` | Production build |

The tests check the data as well as the code: that no route lies where it should not, that the segments of the Israel Trail join up, and that Naomi never suggests a stream bed on a rainy desert day.

## Documentation

| | |
|---|---|
| [Naomi](docs/naomi.md) | How the assistant understands, chooses and fails safely |
| [Architecture](docs/architecture.md) | Structure, map, scoring and sync |
| [Data sources](docs/data-sources.md) | Where each fact comes from, and its licence |
| [Brand](docs/brand.md) | Logo, typeface, colour and motion |
| [Accounts and services](docs/social-setup.md) | Supabase, sign-in, email and the Gemini key |

## Credits

Code, design and texts © Ofri Mor, all rights reserved ([LICENSE](LICENSE)). Trail data is open under the ODbL ([data/LICENSE](data/LICENSE)). Open source packages: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Trails © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL). Map by [OpenFreeMap](https://openfreemap.org) and OpenMapTiles. Forecast and warnings by the [Israel Meteorological Service](https://ims.gov.il). Photos from [Wikimedia Commons](https://commons.wikimedia.org) under open licences, credited one by one [in the app](https://el-borot-hamayim.vercel.app/credits). Numerals in [Montserrat](https://github.com/JulietaUla/Montserrat) (SIL OFL).

Thanks to Rani Giterman for the Golan Trail segments and the idea of a height profile ([#1](https://github.com/ofriimor/el-borot-hamayim/pull/1)).

<br />

<div align="center">
<sub>Designed and built by Ofri Mor</sub>
</div>
