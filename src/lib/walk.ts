import { haversineKm } from "./geo";
import { MARKS, paint } from "./marks";
import type { Heights, Line, MarkKey, Marking, Trail } from "./types";

/**
 * "לכו לפי הצבע": where you are along a route, what mark you are on, and when it changes.
 * Pure functions, no network: once a route was opened it works with no reception at all.
 */

type P = [number, number];

export interface Step {
  m: MarkKey;
  /** What to draw and say for this stretch. */
  mark: Marking | null;
  from: number;
  to: number;
  line: Line;
}

export interface Route {
  line: Line;
  /** km from the start at every vertex. */
  at: number[];
  km: number;
  loop: boolean;
  steps: Step[];
  h: Heights | null;
  /** Estimated minutes for the whole route. */
  min: number;
}

export function routeOf(t: Trail, loop: boolean, minutes: number): Route | null {
  if (t.lines.length !== 1 || t.lines[0].length < 2) return null;
  const line = t.lines[0];
  const at = [0];
  for (let i = 1; i < line.length; i++) at.push(at[i - 1] + haversineKm(line[i - 1], line[i]));
  const km = at[at.length - 1];
  if (!(km > 0)) return null;
  const parts = paint(t.lines, t.flow);
  const steps: Step[] = parts ? parts.map((p) => ({ ...p, mark: p.m ? MARKS[p.m] : null })) : [{ m: null, mark: t.marking ?? null, from: 0, to: km, line }];
  return { line, at, km, loop, steps, h: t.hgt ?? null, min: minutes };
}

/** The point `d` km from the start. */
export function pointAt(r: Route, d: number): P {
  const x = Math.max(0, Math.min(r.km, d));
  let lo = 0,
    hi = r.at.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (r.at[mid] <= x) lo = mid;
    else hi = mid;
  }
  const span = r.at[hi] - r.at[lo];
  const f = span ? (x - r.at[lo]) / span : 0;
  const [a, b] = [r.line[lo], r.line[hi]];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}

export const heightAt = (r: Route, d: number): number | null => {
  const p = r.h?.p;
  if (!p?.length) return null;
  const x = (Math.max(0, Math.min(r.km, d)) / r.km) * (p.length - 1);
  const i = Math.min(p.length - 2, Math.floor(x));
  return p.length < 2 ? p[0] : p[i] + (p[i + 1] - p[i]) * (x - i);
};

/** Shortest way between two positions along the route (a loop closes on itself). */
const gap = (r: Route, a: number, b: number) => {
  const d = Math.abs(a - b);
  return r.loop ? Math.min(d, r.km - d) : d;
};

/**
 * Nearest place on the route. Where the route passes twice near the same spot (there and back, a figure of eight),
 * `hint` — the last known position — decides which pass you are on.
 */
export function locate(r: Route, p: P, hint: number | null): { d: number; off: number } {
  const kx = 111.32 * Math.cos((p[1] * Math.PI) / 180),
    ky = 110.57;
  let best = { d: 0, off: Infinity },
    score = Infinity;
  for (let i = 1; i < r.line.length; i++) {
    const ax = (r.line[i - 1][0] - p[0]) * kx,
      ay = (r.line[i - 1][1] - p[1]) * ky,
      bx = (r.line[i][0] - p[0]) * kx,
      by = (r.line[i][1] - p[1]) * ky;
    const dx = bx - ax,
      dy = by - ay,
      l2 = dx * dx + dy * dy;
    const f = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
    const off = Math.hypot(ax + dx * f, ay + dy * f);
    const d = r.at[i - 1] + (r.at[i] - r.at[i - 1]) * f;
    // 1 km along the route weighs like 40 m beside it.
    const s = off + (hint == null ? d * 0.0005 : gap(r, d, hint) * 0.04);
    if (s < score) {
      score = s;
      best = { d, off };
    }
  }
  return best;
}

export interface Now {
  step: Step;
  next: Step | null;
  /** km to the change of marking, or to the end. */
  toNext: number;
  left: number;
}

/** What you follow at `d` km, walking forward (dir 1) or the other way round (dir -1). */
export function nowAt(r: Route, d: number, dir: 1 | -1 = 1): Now {
  const n = r.steps.length;
  let i = r.steps.findIndex((s) => (dir > 0 ? d < s.to - 1e-6 : d <= s.to + 1e-6));
  if (i < 0) i = n - 1;
  const step = r.steps[i];
  const next = r.steps[i + dir] ?? null;
  return { step, next, toNext: Math.max(0, dir > 0 ? step.to - d : d - step.from), left: Math.max(0, dir > 0 ? r.km - d : d) };
}

/** Metres still to climb from here. */
export function climbLeft(r: Route, d: number, dir: 1 | -1 = 1): number | null {
  const p = r.h?.p;
  if (!p || p.length < 2 || r.h!.gain == null) return null;
  const step = (v: number[]) => v.slice(1).reduce((a, x, i) => a + Math.max(0, x - v[i]), 0);
  const all = step(p);
  if (!all) return 0;
  const i = (d / r.km) * (p.length - 1);
  const rest = dir > 0 ? [heightAt(r, d)!, ...p.slice(Math.floor(i) + 1)] : [heightAt(r, d)!, ...p.slice(0, Math.ceil(i)).reverse()];
  const total = dir > 0 ? all : step([...p].reverse());
  // The profile is sampled, so scale it to the climb we state for the whole route.
  return Math.round((step(rest) / (total || 1)) * (dir > 0 ? r.h!.gain : r.h!.loss ?? r.h!.gain));
}

/** Minutes from here to the end, by the same rule as the whole route. */
export function minutesLeft(r: Route, d: number, dir: 1 | -1 = 1): number {
  const { left } = nowAt(r, d, dir);
  const plain = (km: number, up: number) => km * 15 + up / 10;
  return plain(left, climbLeft(r, d, dir) ?? 0) * (r.min / (plain(r.km, r.h?.gain ?? 0) || 1));
}

const DEG = Math.PI / 180;

/** Sunset at a place and day (standard solar equations, within about two minutes in Israel). */
export function sunset(day: Date, [lon, lat]: P): Date {
  const noon = Date.UTC(day.getFullYear(), day.getMonth(), day.getDate(), 12);
  const n = noon / 864e5 + 2440587.5 - 2451545 - lon / 360;
  const M = (357.5291 + 0.98560028 * n) % 360;
  const C = 1.9148 * Math.sin(M * DEG) + 0.02 * Math.sin(2 * M * DEG) + 0.0003 * Math.sin(3 * M * DEG);
  const L = (M + C + 282.9372) % 360;
  const transit = 2451545 + n + 0.0053 * Math.sin(M * DEG) - 0.0069 * Math.sin(2 * L * DEG);
  const dec = Math.asin(Math.sin(L * DEG) * Math.sin(23.4397 * DEG));
  const w = Math.acos((Math.sin(-0.833 * DEG) - Math.sin(lat * DEG) * Math.sin(dec)) / (Math.cos(lat * DEG) * Math.cos(dec))) / DEG;
  return new Date((transit + w / 360 - 2440587.5) * 864e5);
}

/** Be back this long before the sun goes down, and allow a quarter of the walk for rests and pools. */
export const DUSK_MARGIN_MIN = 45;
const RESTS = 1.25;

/** The latest time to set out and still finish in daylight, rounded down to five minutes. */
export function latestStart(day: Date, start: P, minutes: number): Date {
  const t = sunset(day, start).getTime() - (minutes * RESTS + DUSK_MARGIN_MIN) * 6e4;
  return new Date(Math.floor(t / 3e5) * 3e5);
}

export const clock = (d: Date) => d.toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jerusalem" });

/** 1240 m → "1.2 ק״מ", 340 m → "340 מ׳" in steps a walker can feel. */
export function say(km: number): { n: string; u: string } {
  if (km >= 1) return { n: km.toFixed(1), u: "ק״מ" };
  const m = km * 1000;
  return { n: String(m > 100 ? Math.round(m / 50) * 50 : Math.max(10, Math.round(m / 10) * 10)), u: "מ׳" };
}

const WINDS = ["צפון", "צפון־מזרח", "מזרח", "דרום־מזרח", "דרום", "דרום־מערב", "מערב", "צפון־מערב"];
export function bearing(a: P, b: P): number {
  const x = (b[0] - a[0]) * Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180),
    y = b[1] - a[1];
  return ((Math.atan2(x, y) / DEG) + 360) % 360;
}
export const windName = (deg: number) => WINDS[Math.round(deg / 45) % 8];
