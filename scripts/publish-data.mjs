#!/usr/bin/env node
/**
 * Writes the app's trail data from the compiled, checked files in data/compiled. No network:
 * a build can never pick up a line, a name or a number that was not reviewed and committed.
 *
 * data/compiled/trails.json   long trails and day routes, without the day routes' lines
 * data/compiled/geo.json      the line of every day route, by id
 * data/covers.json            the empty journal's photos
 */
import fs from "node:fs";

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
console.log(`[data] ${data.trails.length} long trails, ${data.local.length} day routes`);
