#!/usr/bin/env node
/**
 * Writes the app's trail data from the compiled, checked files in data/compiled. No network:
 * a build can never pick up a line, a name or a number that was not reviewed and committed.
 *
 * data/compiled/trails.json   long trails and day routes, without the day routes' lines
 * data/compiled/geo.json      the line of every day route and trail segment, by id
 * data/anecdotes.json         short stories about places, with where each is told and what it rests on
 * data/compiled/traits.json   what each day route offers (water, views, history, shade) and its stream beds
 * data/compiled/nights.json   camps and guest houses mapped near the ends of long-trail segments
 * data/places.json            towns and villages with coordinates, for "how far is it from home"
 * data/covers.json            the empty journal's photos
 */
import fs from "node:fs";
import { anecdotesFile } from "./anecdotes.mjs";

const ROOT = new URL("..", import.meta.url).pathname;
const read = (f) => JSON.parse(fs.readFileSync(ROOT + f, "utf8"));
const data = read("data/compiled/trails.json");
const geo = read("data/compiled/geo.json");
const missing = data.local.filter((l) => !geo[l.id]?.lines?.length);
if (missing.length) throw new Error(`no line for: ${missing.map((l) => l.n).join(", ")}`);

const out = ROOT + "public/data/";
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out + "geo", { recursive: true });
fs.writeFileSync(out + "trails.json", JSON.stringify({ ...data, covers: read("data/covers.json") }));
for (const l of data.local) fs.writeFileSync(`${out}geo/${l.id}.json`, JSON.stringify(geo[l.id]));
const segs = data.trails.flatMap((t) => (t.wholeId || t.segments.length > 1 ? t.segments : []));
for (const s of segs) {
  if (!geo[`seg-${s.id}`]?.lines?.length) throw new Error(`no line for segment: ${s.nameHe}`);
  fs.writeFileSync(`${out}geo/seg-${s.id}.json`, JSON.stringify(geo[`seg-${s.id}`]));
}
const told = anecdotesFile(read("data/anecdotes.json"), data, geo);
fs.writeFileSync(out + "anecdotes.json", JSON.stringify(told));
fs.writeFileSync(out + "guide.json", JSON.stringify({ traits: read("data/compiled/traits.json"), nights: read("data/compiled/nights.json"), places: read("data/places.json") }));
console.log(`[data] ${data.trails.length} long trails, ${segs.length} segments, ${data.local.length} day routes`);
