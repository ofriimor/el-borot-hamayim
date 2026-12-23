# Nomi: how the trip assistant works

Nomi is named after Naomi Shemer, who wrote the song the app is named after.

You tell Nomi what you feel like, in Hebrew, by typing or by voice:

> "I live in Kfar Yona, up to an hour's drive, nice views, on Saturday."

She asks only for what is missing, checks the weather for that day, and offers three routes with the reasons they fit.

## The rule behind the design

**Gemini understands the request. The app chooses the route.**

A language model is good at free speech and poor at being a source of truth. A hiking app cannot afford a trail that does not exist, a wrong length, or a canyon recommended on a day of floods. So the two jobs are kept apart:

| | Gemini | The app |
|---|---|---|
| Turns speech or text into structured wishes | ✓ | fallback parser, for text |
| Decides which question comes next | | ✓ |
| Knows the routes | | ✓ |
| Filters, scores and ranks | | ✓ |
| Checks weather and flood risk | | ✓ |
| States facts about a route | never | ✓, from its record |

Gemini is never sent the list of routes and is never asked to recommend one. It cannot invent a route, because nothing it returns is a route.

## One request, end to end

```mermaid
sequenceDiagram
  actor U as Hiker
  participant A as App
  participant F as Edge function
  participant G as Gemini
  participant W as Weather routes
  U->>A: speaks or types
  A->>F: text or audio, wishes so far
  F->>F: rate limit, size and format checks
  F->>G: instructions, JSON schema, request
  G-->>F: structured wishes
  F->>F: drop anything outside the allowed values
  F-->>A: wishes and one short sentence
  A->>W: forecast and warnings
  A->>A: filter, safety check, rank
  A-->>U: next question, or three routes with reasons
```

### 1. Understanding
The model fills a fixed JSON schema and nothing else:

```json
{
  "place": "כפר יונה",
  "driveMin": 60,
  "day": "2026-12-26",
  "likes": ["view"],
  "say": "…"
}
```

The edge function then rebuilds the object field by field. Regions, grades and preferences must come from closed lists, numbers are clamped, dates must be dates, and unknown fields are discarded. The town is looked up in a local list of 1,263 localities; if it is not there Nomi asks again instead of guessing.

`say` is the only free text that reaches the screen. The instructions forbid facts about trails, weather or safety in it, it is capped at 160 characters, and it is rendered as plain text.

### 2. Asking
`nextAsk()` in `wishes.ts` picks the next question: where from, how far, which day, what level, how long, what to see. Anything already said is not asked. Answers offered as buttons are handled on the device, with no AI call. Every detail Nomi understood is shown and can be removed with one tap.

### 3. Choosing
`match()` in `match.ts` is a plain function over the 403 day routes.

- **Hard conditions**: grade, region, children, dogs, fear of heights, loop, season, and army ground on days other than Saturday.
- **Score**: how well the route answers the preferences, how close the grade and the length are, the drive, and whether it was already walked.
- **Variety**: neighbours and variants of a route already suggested move down the list.
- **When nothing fits**, preferences give way first, then length, then distance, and Nomi says which. Grade, children and region never give way.

Each reason on a card is a fact from the route's record, such as the name of a spring on the way. Driving time is an estimate from the distance and is always shown as "about".

### 4. Weather and floods
The forecast and warnings come from the Israel Meteorological Service, through two cached server routes.

A route is held back when:
- it runs along a stream bed and a flood warning is in force for its area on that day;
- it runs along a stream bed and rain is expected. In the desert this means 1 mm or more within 50 km, that day or the day before, because desert floods arrive from far away. Elsewhere it means 5 mm or more nearby;
- a storm, snow, a dust storm or very heavy rain is expected.

Nomi says how many routes were held back. When the forecast or the warnings cannot be read, or the day is beyond the forecast, she says that it was not checked. Missing data is never presented as good weather.

## When something fails

| What fails | What happens |
|---|---|
| No API key, or Gemini is down | Typed requests go through a local Hebrew parser. The questions, the choice and the weather check are unchanged. |
| A recording cannot be sent | Nomi says so and offers to type. |
| Forecast or warnings unavailable | Routes are shown with a clear note that the weather was not checked. |
| Town not recognised | Nomi asks for a nearby one. |

## Privacy and limits
- The API key lives in Supabase secrets and never reaches the browser.
- Text and recordings go to Gemini to be understood. The app does not store them.
- Exact location stays on the device: "from where I am" is used only by the local choice.
- 40 requests an hour per address and 1,000 a day in total. Only a salted hash of the address is kept, and rows older than a day are removed on the next request.
- Recordings are limited to 50 seconds and converted on the device to 16 kHz mono WAV.
- What a person writes is passed as data. Even a successful prompt injection could only change that person's own wishes.

## Tests
`tests/guide.test.ts` covers understanding, filtering, the order of giving way, army ground, desert rain the day before, a flood warning under a dry forecast, days outside the forecast, and the parsing of the service's files. It runs without a network or an API key.

## Known limits
- Driving times ignore roads and traffic.
- The flood rule is deliberately cautious and holds back some routes that would have been fine. It does not replace the official warnings, which Nomi links to.
- Closures, reservations and opening hours are not checked.
