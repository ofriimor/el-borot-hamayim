# Naomi: how the trip assistant works

Naomi is a chat inside the app. She is named in honour of Naomi Shemer, who wrote the song the app is named after. She is an AI assistant, says so, and does not speak for the songwriter.

## The rule behind the design

**Gemini talks. The app knows.**

A language model is good at conversation and poor at being a source of truth. A hiking app cannot afford a trail that does not exist, a wrong length, or a canyon recommended on a day of floods. So the two jobs are kept apart:

| | Gemini | The app |
|---|---|---|
| Understands speech and free text | ✓ | simple requests, as a fallback |
| Holds the conversation and phrases answers | ✓ | |
| Knows the routes | only those the app hands it | ✓ |
| Filters, scores and ranks routes | | ✓ |
| Checks weather and flood risk | | ✓ |
| Has the last word on a fact | | ✓ |

## One turn of the conversation

```mermaid
sequenceDiagram
  actor U as Hiker
  participant A as App
  participant F as Edge function
  participant G as Gemini
  U->>A: writes or speaks
  A->>F: conversation, what is known, routes already shown
  F->>F: rate limit, size and format checks
  F->>G: rules, JSON schema, conversation
  G-->>F: reply, action, structured wishes
  F-->>A: cleaned result
  alt just talking
    A->>A: check facts
    A-->>U: reply
  else a route is needed
    A->>A: filter, weather check, rank
    A->>F: the chosen routes, as records
    F->>G: phrase an answer from these only
    G-->>A: answer
    A->>A: check facts
    A-->>U: answer and route cards
  end
```

### 1. Understanding
Gemini reads the whole conversation and fills a fixed JSON schema: a reply, an action, and any wishes the last message states or changes.

```json
{ "act": "find", "place": "כפר יונה", "day": "2026-12-26", "likes": ["view"], "say": "…" }
```

| Action | Meaning |
|---|---|
| `talk` | Answer or ask something. The reply is shown as it is, after the fact check. |
| `find` | Look for routes with everything known so far. |
| `more` | Show other suggestions. |
| `about` | Look up a route the person named, with its story. |
| `plan` | Plan several days: divide a long trail, or string day routes of one area together. |

The edge function rebuilds the object field by field. Regions, grades and preferences come from closed lists, numbers are clamped, dates must be dates, and unknown fields are dropped. The town is looked up in a local list of 1,263 localities, and if it is not there Naomi asks again instead of guessing.

### 2. Choosing
`match()` in `match.ts` is a plain function over the 403 day routes.

- **Hard conditions**: grade, region, children, dogs, fear of heights, loop, and season. Army ground is never suggested: entering it needs coordination on any day.
- **Score**: how well the route answers the preferences, how close the grade and the length are, the drive, and whether it was already walked.
- **Variety**: neighbours and variants of a route already suggested move down the list.
- **When nothing fits**, preferences give way first, then length, then distance, and the app says which. Grade, children and region never give way.

### Trips of several days
`plan.ts` divides a long trail by its own segments: days of a like walking time, ending where a camp is mapped when there is one. When the trail does not fit the days asked for, it plans as much as does and says so. Length, time, climb and taps come from the segments; camps and guest houses within 2 km of a segment's end come from OpenStreetMap (`scripts/compile/nights.py`, `data/compiled/nights.json`). Whether a camp is open is not known, and Naomi says to check.

The plan stays in the chat and is sent with every message, so "where do we sleep on the third night" is answered from it, and "shorter days" or "the other way" recalculates it. The packing list is general hiking advice, fitted to the days, the season and the days without a tap. A long reply loses only the lines that fail the fact check, and advice to camp just anywhere is dropped too.

### 3. Weather and floods
The forecast and warnings come from the Israel Meteorological Service, through two cached server routes. A route is held back when:

- it runs along a stream bed and a flood warning is in force for its area on that day;
- it runs along a stream bed and rain is expected. In the desert this means 1 mm or more within 50 km, that day or the day before, because desert floods arrive from far away. Elsewhere it means 5 mm or more nearby;
- a storm, snow, a dust storm or very heavy rain is expected.

When the forecast or the warnings cannot be read, or the day is beyond the forecast, the app says that it was not checked. These notes are written by the app, not by the model.

### 4. Answering
The second call contains only the records of the chosen routes and the app's notes. Before any reply is shown, `madeUp()` looks for numbers with a unit, and for named streams, springs, canyons, waterfalls, ruins and reserves. If one does not appear in the data or the conversation, the reply is replaced by a plain answer from the app.

This check catches the common and dangerous inventions. It cannot verify every sentence, so the cards, which come straight from the records, are always shown next to the words.

## When something fails

| What fails | What happens |
|---|---|
| A model is slow or overloaded | The light model is asked first, the next after 3.5 seconds or at once on an error, and the first answer wins. The app tries once more before falling back. |
| No API key, or Gemini is down | `local.ts` and `understand.ts` keep a typed conversation going in Hebrew: requests, follow-ups (yes, further, shorter, another day), refusals (`not.ts`: "not near Jerusalem", "anywhere but the Negev", "not on Saturday", "I've been there"), and questions about the routes on the screen, answered from their records. A refused region or town never gives way, and holds until the person asks for it by name. The same choice and weather check apply. The microphone is hidden when there is no key. |
| The second call fails | The routes are shown with a plain sentence from the app. |
| A recording cannot be sent | Naomi says so and offers to type. |
| Forecast or warnings unavailable | Routes are shown with a clear note that the weather was not checked. |
| Town not recognised | Naomi asks for a nearby one. |

## Privacy and limits
- The API key lives in Supabase secrets and never reaches the browser.
- The conversation and recordings go to Gemini. The app does not store them on a server; the chat stays in the open tab.
- Location stays on the device. When someone sets out from where they stand, Gemini is told only that the place is known, and driving times are left out, since they would hint at it.
- 90 requests an hour per address and 1,500 a day in total. Only a salted hash of the address is kept, and rows older than a day are removed on the next request.
- Recordings are limited to 50 seconds and converted on the device to 16 kHz mono WAV.
- Messages are passed as content, not as instructions, and are rendered as plain text. A successful prompt injection would reach only the person who wrote it.

## Tests
`tests/guide.test.ts` runs whole conversations with a stand-in for Gemini, without a network or a key: talking, finding, follow-up questions, invented facts, a missing location, emergencies, and an AI that does not answer. It also covers the choice itself, army ground, desert rain the day before, a flood warning under a dry forecast, and the parsing of the service's files.

## Known limits
- Driving times are estimated from distance and ignore roads and traffic.
- The flood rule is deliberately cautious and holds back some routes that would have been fine. It does not replace the official warnings.
- Closures, reservations and opening hours are not checked.
