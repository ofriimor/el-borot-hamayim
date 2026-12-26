#!/usr/bin/env node
/**
 * Finds a real, openly licensed photo for every route by searching Wikimedia Commons
 * for photos taken near the route itself (start, middle and end points).
 *
 * Input:  the compiled routes (data/compiled/trails.json, geo.json).
 * Output: { [key]: photo | null } — written to data/photos.json and committed, so the
 *         Vercel build never depends on Commons being reachable.
 *
 * Only CC BY / CC BY-SA / CC0 / public-domain JPEGs pass. Signs, maps, museum
 * objects, portraits and tiny images are rejected; landscape photos close to the
 * route win. Nothing is copied from commercial sites.
 *
 * usage: node scripts/geo-photos.mjs   (FORCE=1 to redo routes already in data/photos.json)
 */
import fs from "node:fs/promises";

const ROOT = new URL("..", import.meta.url).pathname;
const outFile = process.argv[2] || ROOT + "data/photos.json";
const UA = "hiking-site-builder/1.0";
const REJECT =
  /(sign|signpost|שלט|\bmap\b|maps|מפה|memorial|אנדרטה|monument|plaque|לוח|board|panel|poster|כרזה|logo|סמל|emblem|blaze|diagram|locator|chart|screenshot|stamp|בול|coat[_ ]of[_ ]arms|flag|דגל|city[_ ]?hall|עירייה|portrait|selfie|museum|מוזיאון|pottery|sherd|potsherd|\bcoins?\b|מטבע|\bjars?\b|vessel|figurine|statue|פסל|skull|\bbones?\b|inscription|כתובת|artifact|artefact|exhibit|\bvases?\b|\blamps?\b|tomb ?stone|gravestone|מצבה|\bgraves?\b|cemetery|בית קברות|interior|ceiling|church interior|altar|\bicons?\b|\bcars?\b|\bbuss?\b|truck|train|vehicle|\btanks?\b|aircraft|airplane|helicopter|\binsects?\b|beetle|spider|butterfly|moth|\bbees?\b|wasp|\bants?\b|lizard|gecko|snake|\bbirds?\b|\bnests?\b|\beggs?\b|mushroom|fungus|macro|close[- ]?up|specimen|herbarium|wedding|\bpeoples?\b|crowd|protest|demonstration|soldier|military|ceremony|concert|festival|\bfoods?\b|restaurant|hotel|\brooms?\b|office|school|\bshops?\b|\bstores?\b|mall|parking|highway interchange|traffic|aerial view of town|document|\bletters?\b|\bpages?\b|\btexts?\b|scan)/i;
// Stricter rules learnt from the first run: organisms (Latin names, iNaturalist uploads), towns, vehicles, events.
const REJECT_NAME =
  /(masadacat|_in_israel(_\d+)?\.jpg|plants_of|_male|empusa|eremiaphila|melitaea|mantis|satellite|ספלולים|avney_moreshet|נרקיס|חלמוני|חניון_|באר_ממשית|שביל_בטון|פיצול_|ihm_ruins|טבח_|הנצחה|commemoration|hebrew_community|boundary_stone|national_carriers|givat_tom|ihm_star|ihm_tint|hangers|mapeak_|geography_of_israel|פתח_בור|מערת_הנטיפים|soreq_cave|hospital|conference|plenar|airstrip|airport|subaru|toyota|forester|at_night|roads_system|kikar|square|market|police|kibbutz|ulpana|group|church|kirche|temple_mount|mosque|factory|amfert|industr|water_plant|calendar|\bgate|highway|route_\d|road_\d|scorpion|ibex|deer|onager|gazelle|female|\bmale|fishermen|alma_mater|visit|entrance|_hot_|street|downtown|neighborhood|campus|stadium|\bmall\b|cycleway|pavement|vegetarian|integrated|winery|synagogue|monastery|studio|rehabilitation|center|centre|club|dorms|technion|spectrum|iss\d|view_of_earth|herzl|pubs|_sole|batch|meeting|ישיבת|19\d\d\.jpe?g$|city_center|barn|menorah)/i;
// "Genus_species…" (case-sensitive) and long numeric suffixes are species photos (iNaturalist).
const ORGANISM = /^[A-Z][a-z]+_[a-z]{5,}(\.|_\d|_kz\d)|_\d{9}\.jpe?g$|[Bb]uthus|[Oo]rthochirus|_kz\d/;
/** Photos a person looked at and turned down. */
const REFUSED = new Set(JSON.parse(await fs.readFile(ROOT + "data/photos-refused.json", "utf8")));
export const badName = (file) => {
  const f = String(file).replace(/^File:/, "").replace(/ /g, "_"); // API titles use spaces, file pages underscores
  return REFUSED.has(f) || REJECT_NAME.test(f) || ORGANISM.test(f);
};
const REJECT_CAT = /(^|\|)\s*(signs|road signs|trail signs|signposts|maps|plaques|memorials|monuments|logos|flags|coats of arms|diagrams|information boards|museum|archaeological artefacts|pottery|coins|insects|birds|reptiles|portraits|people|interiors|cemeteries|vehicles)\b/i;
const NATURE = /(landscape|view|panorama|nature|reserve|national park|trail|hik|path|wadi|nahal|נחל|stream|spring|עין|waterfall|מפל|river|lake|sea|coast|beach|cliff|mountain|hill|הר|valley|עמק|forest|יער|wood|oak|pine|flower|bloom|anemone|כלנית|desert|crater|מכתש|canyon|gorge|cave|מערה|ruin|חורבה|fortress|מצד|meadow|field|spring|pool|lookout|תצפית|sunset|sunrise)/i;
const LICENCE_OK = /^(cc[ -]?by(-sa)?|cc0|public domain|pd|attribution$)/i;
const strip = (h) => String(h || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
let failed = false;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
import { createHash } from "node:crypto";
/** Direct CDN thumbnail (standard Wikimedia widths only), no redirect. */
export function thumb(name, w) {
  const n = name.replace(/ /g, "_");
  const h = createHash("md5").update(n).digest("hex");
  const e = encodeURIComponent(n);
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${h[0]}/${h.slice(0, 2)}/${e}/${w}px-${e}`;
}
const fp = (name, w) => thumb(name, w === 1280 ? 960 : 500);
const km = (a, b) => {
  const R = 6371, toR = Math.PI / 180;
  const dLat = (b[1] - a[1]) * toR, dLon = (b[0] - a[0]) * toR;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * toR) * Math.cos(b[1] * toR) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
};
const stats = { queries: 0, found: 0, none: 0, rejected: {} };
const rej = (w) => ((stats.rejected[w] = (stats.rejected[w] || 0) + 1), null);

async function get(url) {
  for (let i = 0; i < 8; i++) {
    await sleep(4000);
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA } });
      if (r.status === 429 || r.status >= 500) {
        // Asked to slow down: wait as long as the server says.
        await sleep(1000 * Math.min(120, 1 + (Number(r.headers.get("retry-after")) || 30)));
        continue;
      }
      return await r.json();
    } catch {}
  }
  failed = true;
  return null;
}

/** Everything photographed around a walk, nearest to its line first: one request, however long the walk is. */
async function around(pts) {
  stats.queries++;
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const mid = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const r = Math.min(10000, Math.round(Math.max(...pts.map((p) => km(mid, p))) * 1000 + 4000));
  const j = await get(`https://commons.wikimedia.org/w/api.php?action=query&format=json&list=geosearch&gscoord=${mid[1]}|${mid[0]}&gsradius=${r}&gsnamespace=6&gslimit=500`);
  return (j?.query?.geosearch ?? [])
    .filter((p) => /\.jpe?g$/i.test(p.title) && !badName(p.title))
    .map((p) => ({ id: p.pageid, title: p.title, d: Math.min(...pts.map((q) => km(q, [p.lon, p.lat]))) }))
    .sort((x, y) => x.d - y.d);
}

async function details(ids) {
  stats.queries++;
  const j = await get(`https://commons.wikimedia.org/w/api.php?action=query&format=json&pageids=${ids.join("|")}&prop=imageinfo|coordinates&colimit=50&iiprop=size|mime|extmetadata&iiextmetadatafilter=LicenseShortName|ImageDescription|ObjectName|Categories|Artist`);
  return Object.values(j?.query?.pages ?? {});
}

function vet(p, pts) {
  const name = p.title.replace(/^File:/, "");
  const info = p.imageinfo?.[0];
  if (!info) return rej("missing");
  if (!/\.(jpe?g)$/i.test(name) || !/image\/jpeg/.test(info.mime || "")) return rej("type");
  const md = info.extmetadata || {};
  const licence = strip(md.LicenseShortName?.value);
  if (!LICENCE_OK.test(licence)) return rej("licence");
  if ((info.width || 0) < 1000 || (info.height || 0) < 600) return rej("small");
  const ratio = info.width / info.height;
  if (ratio < 1.15 || ratio > 2.6) return rej("shape"); // landscape frames only
  const desc = `${strip(md.ImageDescription?.value)} ${strip(md.ObjectName?.value)}`.slice(0, 500);
  const cats = strip(md.Categories?.value);
  if (REJECT.test(name.replace(/_/g, " ")) || badName(name)) return rej("name");
  if (REJECT.test(desc)) return rej("description");
  if (REJECT_CAT.test(cats)) return rej("category");
  const c = p.coordinates?.[0];
  const d = c ? Math.min(...pts.map((q) => km(q, [c.lon, c.lat]))) : 5;
  const text = `${name} ${desc} ${cats}`;
  let score = -d * 1.2;
  if (NATURE.test(text)) score += 4;
  if (ratio >= 1.3 && ratio <= 1.8) score += 0.6;
  if (info.width >= 2000) score += 0.4;
  const artist = strip(md.Artist?.value).replace(/^Own work\s*/i, "").slice(0, 60);
  return {
    score,
    file: name,
    photo: {
      url: fp(name, 1280),
      small: fp(name, 480),
      credit: [artist || "Wikimedia Commons", licence].filter(Boolean).join(" · "),
      ratio: +ratio.toFixed(3),
      page: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(name.replace(/ /g, "_"))}`,
      distanceKm: +d.toFixed(2),
    },
  };
}

function sample(lines, k = 3) {
  const pts = (lines || []).flat();
  if (!pts.length) return [];
  return [...new Set(Array.from({ length: k }, (_, i) => Math.round((i * (pts.length - 1)) / (k - 1))))].map((i) => pts[i]);
}
const read = async (f) => JSON.parse(await fs.readFile(ROOT + "data/compiled/" + f, "utf8"));
const { trails: long, local } = await read("trails.json");
const geo = await read("geo.json");
const items = [];
for (const r of local) items.push({ key: String(r.id), points: sample(geo[r.id]?.lines, 40) });
for (const t of long) {
  items.push({ key: "trail:" + t.id, points: sample(t.lines, t.segments.length < 3 ? 5 : 3) });
  for (const s of t.segments) if (s.lines?.length) items.push({ key: "seg:" + s.id, points: sample(s.lines) });
}
const out = JSON.parse(await fs.readFile(outFile, "utf8").catch(() => "{}"));
const used = new Map(Object.values(out).filter(Boolean).map((p) => [p.url, 1]));
// Two passes, because Commons allows only a few requests a minute: what was photographed around each walk (one request
// a walk), then the details of the nearest photos of all walks together, fifty to a request.
// A photo that is already there was looked at by a person: it stays.
const todo = items.filter((it) => process.env.FORCE || !(it.key in out));
// CACHE=<file> keeps what the first pass found, for a run that has to be repeated.
const found = process.env.CACHE ? JSON.parse(await fs.readFile(process.env.CACHE, "utf8").catch(() => "{}")) : {};
for (const [n, it] of todo.entries()) {
  it.near = found[it.key] ?? (await around(it.points));
  if (failed) console.log("no answer", it.key);
  else if (!found[it.key]) {
    found[it.key] = it.near.slice(0, 120);
    if (process.env.CACHE) await fs.writeFile(process.env.CACHE, JSON.stringify(found));
  }
  it.skip = failed; // not answered is not "no photo": the next run asks again
  failed = false;
  if (n % 20 === 19) console.log(`${n + 1}/${todo.length} searched`);
}
const known = new Map();
for (const [from, to] of [[0, 14], [14, 50], [50, 120]]) {
  const open = todo.filter((it) => !it.skip && !out[it.key]);
  const ids = [...new Set(open.flatMap((it) => it.near.slice(from, to).map((p) => p.id)))].filter((i) => !known.has(i));
  for (let i = 0; i < ids.length; i += 50) for (const p of await details(ids.slice(i, i + 50))) known.set(p.pageid, p);
  for (const it of open) {
    const cands = it.near.slice(from, to).flatMap(({ id }) => (known.has(id) ? [vet(known.get(id), it.points)].filter(Boolean) : []));
    for (const c of cands) if (used.has(c.photo.url)) c.score -= 3; // prefer a photo no other route uses
    cands.sort((a, b) => b.score - a.score);
    if (!cands[0]) continue;
    out[it.key] = cands[0].photo;
    used.set(cands[0].photo.url, 1);
    stats.found++;
  }
  await fs.writeFile(outFile, JSON.stringify(out, null, 1));
  console.log(`nearest ${to}: ${stats.found} found`);
}
for (const it of failed ? [] : todo.filter((x) => !x.skip && !out[x.key])) {
  out[it.key] = null;
  stats.none++;
}
await fs.writeFile(outFile, JSON.stringify(out, null, 1));
console.log("DONE", JSON.stringify(stats));
