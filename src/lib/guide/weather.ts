/**
 * The Israel Meteorological Service forecast and warnings, reduced to what a hiker needs.
 * Our server reads the service's public files and keeps a short-lived copy, so visitors never load them directly.
 */
import { haversineKm } from "../geo";
import type { Region, Trail } from "../types";
import { addDays } from "./wishes";
import type { Trait } from "./match";

/** One day at one place: lowest and highest temperature by day, rain in mm, weather code, heat stress 0-3+. */
export type DayRow = [tMin: number, tMax: number, rain: number, code: number, heat: number];
export interface Forecast {
  issued: string;
  days: string[];
  at: { p: [lon: number, lat: number]; h: number; d: (DayRow | null)[] }[];
}
export type Area = "north" | "center" | "south";
export interface Warning {
  area: Area;
  kind: "flood" | "storm" | "fire";
  title: string;
  text: string;
}
export interface Warnings {
  list: Warning[];
}

/** The service's own names. */
export const CODES: Record<number, string> = {
  1250: "בהיר", 1220: "מעונן חלקית", 1230: "מעונן", 1570: "אביך", 1010: "סופות חול", 1160: "ערפל", 1310: "חם", 1580: "חם מאוד", 1270: "הביל", 1320: "קר", 1590: "קר מאוד", 1300: "קרה",
  1530: "מעונן חלקית, ייתכן גשם", 1540: "מעונן, ייתכן גשם", 1560: "גשם קל", 1140: "גשום", 1020: "סופות רעמים", 1510: "סוער", 1260: "רוחות חזקות", 1080: "שלג מעורב בגשם", 1070: "שלג קל", 1060: "שלג", 1520: "שלג כבד",
};
/** Which of two skies matters more to someone outside. */
const WORSE = [1250, 1220, 1230, 1310, 1320, 1270, 1570, 1160, 1530, 1540, 1590, 1580, 1300, 1560, 1260, 1140, 1010, 1070, 1080, 1510, 1020, 1060, 1520];
const worse = (a: number, b: number) => (WORSE.indexOf(b) > WORSE.indexOf(a) ? b : a);
export const STORM = new Set([1010, 1510, 1020, 1060, 1520]);

const tag = (s: string, t: string) => s.match(new RegExp(`<${t}>([^<]*)</${t}>`))?.[1]?.trim() ?? "";

export function parseForecast(xml: string, today: string): Forecast {
  const at: Forecast["at"] = [];
  // Yesterday too: its rain still runs in the desert streams today.
  const days = Array.from({ length: 10 }, (_, i) => addDays(today, i - 1));
  for (const [loc] of xml.matchAll(/<Location>[\s\S]*?<\/Location>/g)) {
    const lat = Number(tag(loc, "DisplayLat")),
      lon = Number(tag(loc, "DisplayLon"));
    if (!lat || !lon) continue;
    const by: Record<string, { t: number[]; rain: number; code: number; heat: number }> = {};
    for (const [f] of loc.matchAll(/<Forecast>[\s\S]*?<\/Forecast>/g)) {
      const [day, time] = tag(f, "ForecastTime").split(" ");
      const t = tag(f, "Temperature"),
        r = tag(f, "Rain");
      if (!days.includes(day) || t === "" || r === "") continue;
      const b = (by[day] ??= { t: [], rain: 0, code: 0, heat: 0 });
      b.rain += Number(r) || 0;
      const hour = Number(time?.slice(0, 2));
      if (hour < 6 || hour > 18) continue; // the hours people walk
      b.t.push(Number(t));
      const code = Number(tag(f, "WeatherCode"));
      b.code = b.code ? worse(b.code, code) : code;
      b.heat = Math.max(b.heat, Number(tag(f, "HeatStressLevel")) || 0);
    }
    at.push({ p: [lon, lat], h: Number(tag(loc, "DisplayHeight")) || 0, d: days.map((d) => (by[d]?.t.length ? [Math.round(Math.min(...by[d].t)), Math.round(Math.max(...by[d].t)), Math.round(by[d].rain * 10) / 10, by[d].code, by[d].heat] : null)) });
  }
  const n = days.findLastIndex((_, i) => at.some((a) => a.d[i])) + 1;
  return { issued: tag(xml, "IssueDateTime"), days: days.slice(0, n), at: at.map((a) => ({ ...a, d: a.d.slice(0, n) })) };
}

const decode = (s: string) =>
  s
    .replace(/<!\[CDATA\[|\]\]>/g, "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const plain = (s: string) => decode(decode(s)).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

export function parseWarnings(rss: string, area: Area, kind: Warning["kind"]): Warning[] {
  return [...rss.matchAll(/<item>([\s\S]*?)<\/item>/g)]
    .map(([, i]) => ({ area, kind, title: plain(i.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? ""), text: plain(i.match(/<description>([\s\S]*?)<\/description>/)?.[1] ?? "") }))
    .filter((w) => !/תעופה|חיתחות|התקרחות|לספנות|לחקלאות/.test(w.text)); // pilots, ships and farmers
}

const AREA: Record<Region, Area[]> = {
  golan: ["north"], galilee: ["north"], valleys: ["north"], coast: ["center", "north"], jerusalem: ["center"], shfela: ["center", "south"], deadsea: ["center", "south"], negev: ["south"], arava: ["south"], national: ["north", "center", "south"],
};

/** Does a warning speak of this day? Its dates are in its text; with none to read, it counts. */
export function speaksOf(w: Warning, day: string): boolean {
  const y = Number(day.slice(0, 4));
  const found = [...w.text.matchAll(/(\d{1,2})[/.](\d{1,2})(?!\d)/g)].filter((m) => +m[2] >= 1 && +m[2] <= 12 && +m[1] <= 31).map((m) => {
    const md = `${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    return day.slice(5, 7) === "01" && m[2] === "12" ? `${y - 1}-${md}` : day.slice(5, 7) === "12" && +m[2] === 1 ? `${y + 1}-${md}` : `${y}-${md}`;
  }).sort();
  if (!found.length) return true;
  return day >= found[0] && day <= found[found.length - 1];
}

const DRY: Region[] = ["negev", "arava", "deadsea"];
/** Walks along a stream bed: where rain, even far away, can turn into a flood. */
export function inStreamBed(t: Trail, tr: Trait | undefined): boolean {
  if (/שי?טפו/.test(t.safety ?? "")) return true;
  const r = tr?.r ?? 0;
  return r >= 0.25 || (r >= 0.1 && /נחל|קניון|גבי|גב |גיא|ואדי|מפל|סדק/.test(t.nameHe));
}

export interface Outlook {
  /** What is expected at the route; null when the day is not in the forecast. */
  row: DayRow | null;
  /** Reasons not to go, strongest first. */
  stop: "flood-warning" | "flood-risk" | "storm" | null;
  hot: boolean;
  warnings: Warning[];
}

/** The weather for one route on one day. */
export function outlook(t: Trail, tr: Trait | undefined, day: string, f: Forecast | null, w: Warnings | null): Outlook {
  const c = t.center ?? t.start;
  const i = f ? f.days.indexOf(day) : -1;
  const bed = inStreamBed(t, tr);
  const mine = (w?.list ?? []).filter((x) => t.region && AREA[t.region].includes(x.area) && speaksOf(x, day));
  const flood = mine.some((x) => x.kind === "flood");
  let row: DayRow | null = null;
  let wet = 0;
  if (f && c && i >= 0) {
    const h = t.hgt ? (t.hgt.min + t.hgt.max) / 2 : null;
    // The nearest place, preferring one at a like height: 100 m apart in height counts as 2 km.
    const near = f.at.map((a) => ({ a, d: haversineKm(c, a.p) })).filter((x) => x.a.d[i]);
    const best = near.reduce<{ a: Forecast["at"][number]; s: number } | null>((b, x) => {
      const s = x.d + (h == null ? 0 : Math.abs(x.a.h - h) / 50);
      return !b || s < b.s ? { a: x.a, s } : b;
    }, null);
    row = best?.a.d[i] ?? null;
    // A desert flood arrives from rain tens of kilometres away, and a day later the stream may still run.
    const reach = t.region && DRY.includes(t.region) ? 50 : 15;
    for (const x of near) if (x.d <= reach || x.a === best?.a) wet = Math.max(wet, x.a.d[i]?.[2] ?? 0, i > 0 ? (x.a.d[i - 1]?.[2] ?? 0) : 0);
  }
  const limit = t.region && DRY.includes(t.region) ? 1 : 5;
  const stop = flood && bed ? "flood-warning" : bed && wet >= limit ? "flood-risk" : row && (STORM.has(row[3]) || row[2] >= 15) ? "storm" : null;
  return { row, stop, hot: !!row && (row[1] >= 34 || row[4] >= 2), warnings: mine };
}

/** "17–21°, מעונן חלקית" */
export function skyText(r: DayRow) {
  const deg = r[0] === r[1] ? `${r[1]}°` : `${r[0]}° עד ${r[1]}°`;
  return `${deg}, ${CODES[r[3]] ?? (r[2] > 0 ? "ייתכן גשם" : "ללא גשם")}`;
}
