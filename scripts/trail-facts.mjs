#!/usr/bin/env node
/**
 * Climb, descent, height range and height profile for every route.
 *
 * Heights: SRTM-derived 1-arc-second terrain tiles (AWS Open Data "Terrain Tiles", no key).
 * Each line is walked in 30 m steps, heights are read with bilinear interpolation, smoothed over
 * ~210 m to remove terrain-model noise, and summed with a 5 m threshold.
 * The result is committed in data/trail-facts.json, so builds need no network for it.
 *
 *   node scripts/trail-facts.mjs            # uses the snapshots in data/snapshot
 */
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { gainLoss } from "./lib/elevation.mjs";
import { splitAtBoundaries } from "./lib/split.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const CACHE = process.env.HGT_DIR || path.join(os.tmpdir(), "hgt");
const N = 3601;
const tiles = new Map();

async function tile(lat, lon) {
  const name = `N${String(lat).padStart(2, "0")}E${String(lon).padStart(3, "0")}`;
  if (tiles.has(name)) return tiles.get(name);
  const file = path.join(CACHE, `${name}.gz`);
  let gz = await fs.readFile(file).catch(() => null);
  if (!gz) {
    const r = await fetch(`https://elevation-tiles-prod.s3.amazonaws.com/skadi/${name.slice(0, 3)}/${name}.hgt.gz`);
    if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`);
    gz = Buffer.from(await r.arrayBuffer());
    await fs.mkdir(CACHE, { recursive: true });
    await fs.writeFile(file, gz);
  }
  const buf = gunzipSync(gz);
  tiles.set(name, buf);
  return buf;
}

async function height([lon, lat]) {
  const la = Math.floor(lat),
    lo = Math.floor(lon);
  const b = await tile(la, lo);
  const x = (lon - lo) * (N - 1),
    y = (la + 1 - lat) * (N - 1);
  const x0 = Math.min(N - 2, Math.floor(x)),
    y0 = Math.min(N - 2, Math.floor(y));
  const at = (i, j) => b.readInt16BE(2 * (j * N + i));
  const q = [at(x0, y0), at(x0 + 1, y0), at(x0, y0 + 1), at(x0 + 1, y0 + 1)];
  if (q.some((v) => v < -500)) return null;
  const fx = x - x0,
    fy = y - y0;
  return (q[0] * (1 - fx) + q[1] * fx) * (1 - fy) + (q[2] * (1 - fx) + q[3] * fx) * fy;
}

const metres = (a, b) => {
  const k = Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180);
  return Math.hypot((b[0] - a[0]) * k, b[1] - a[1]) * 111_195;
};

function densify(line, step = 30) {
  const out = [line[0]];
  for (let i = 1; i < line.length; i++) {
    const n = Math.max(1, Math.round(metres(line[i - 1], line[i]) / step));
    for (let j = 1; j <= n; j++) out.push([line[i - 1][0] + ((line[i][0] - line[i - 1][0]) * j) / n, line[i - 1][1] + ((line[i][1] - line[i - 1][1]) * j) / n]);
  }
  return out;
}

const smooth = (h, r = 3) => h.map((_, i) => {
  const w = h.slice(Math.max(0, i - r), i + r + 1);
  return w.reduce((a, b) => a + b, 0) / w.length;
});

export async function facts(lines) {
  let gain = 0,
    loss = 0;
  const all = [];
  for (const l of lines) {
    if (l.length < 2) continue;
    const h = [];
    for (const p of densify(l)) {
      const v = await height(p);
      if (v != null) h.push(v);
    }
    if (h.length < 2) continue;
    const s = smooth(h);
    const g = gainLoss(s, 5);
    gain += g.gain;
    loss += g.loss;
    all.push(...s);
  }
  if (all.length < 4) return null;
  const n = Math.min(64, all.length);
  const profile = Array.from({ length: n }, (_, i) => Math.round(all[Math.round((i * (all.length - 1)) / (n - 1))]));
  return { gain, loss, min: Math.round(all.reduce((a, b) => Math.min(a, b))), max: Math.round(all.reduce((a, b) => Math.max(a, b))), profile };
}

const read = async (f) => JSON.parse(await fs.readFile(path.join(ROOT, "data", "snapshot", f), "utf8"));
const catalog = JSON.parse(await fs.readFile(path.join(ROOT, "data", "catalog.json"), "utf8"));
const out = {};
for (const t of (await read("trails.json")).trails) {
  const f = await facts(t.lines);
  if (f) out[t.id] = f;
  const bounds = catalog.trails.find((c) => c.id === t.id)?.official?.segmentBoundaries;
  if (bounds) console.log(`[facts] ${t.id}: ${splitAtBoundaries(t, bounds)}`);
  if (t.segments.length > 1)
    for (const s of t.segments) {
      const sf = await facts(s.lines);
      if (sf) out[s.id] = sf;
    }
}
for (const l of await read("local.json")) {
  const f = l.shape?.length ? await facts(l.shape) : null;
  // A day route's climb was measured on its full line; the light outline only supplies the profile and range.
  if (f) out[`osm-${l.id}`] = { ...f, gain: l.gain ?? f.gain, loss: l.gain != null ? null : f.loss };
}
await fs.writeFile(path.join(ROOT, "data", "trail-facts.json"), JSON.stringify(out));
console.log(`[facts] ${Object.keys(out).length} routes`);
