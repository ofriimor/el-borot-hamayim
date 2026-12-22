export type Difficulty = "easy" | "moderate" | "difficult" | "very-difficult";
export type Region =
  | "golan"
  | "galilee"
  | "valleys"
  | "coast"
  | "jerusalem"
  | "shfela"
  | "deadsea"
  | "negev"
  | "arava"
  | "national";

/** A painted trail mark by its middle stripe; the Israel and Golan trails have their own. null: no marking. */
export type MarkKey = "red" | "blue" | "green" | "black" | "orange" | "purple" | "int" | "golan" | null;
/** One stretch of a route in walking order: [marking, km]. */
export type FlowPart = [MarkKey, number];

export type Line = [number, number][];
export type BBox = [number, number, number, number];

export interface Source {
  label: string;
  url: string;
}

/** Height facts from a terrain model (scripts/trail-facts.mjs): an estimate, never official. */
export interface Heights {
  gain: number;
  /** Unknown for day routes, whose climb was measured without the descent. */
  loss: number | null;
  min: number;
  max: number;
  /** Heights at even steps from start to end. */
  p: number[];
}

export interface Segment {
  id: string;
  n: number;
  nameHe: string;
  difficulty: Difficulty | null;
  difficultyNote: string | null;
  officialKm: number | null;
  computedKm: number | null;
  lines: Line[];
  bbox: BBox | null;
  geometrySource: "osm-relation" | "osm-child-relation" | "split-at-boundaries" | "demo" | null;
  /** "estimate" when the length is a share of the trail total, not measured or published. */
  kmQuality?: "official" | "geometry" | "estimate";
  photo?: Photo | null;
  hgt?: Heights | null;
  region?: Region;
  /** Names of the two ends. */
  from?: string;
  to?: string;
  /** What is on the way: [kind, name, km from the start]. */
  way?: [WayKind, string, number][];
  /** Mapped drinking-water taps; past a handful they are counted here and not listed. */
  taps?: number;
  safety?: string;
  border?: Border;
}
/** A route that crosses the Green Line or runs along it: said plainly, with the distance. */
export interface Border {
  title: string;
  text: string;
}
export type WayKind = "spring" | "pool" | "fall" | "peak" | "cave" | "beach" | "view" | "camp" | "museum" | "site" | "water";

export interface Official {
  distanceKm: number | null;
  distanceNote?: string | null;
  marking?: string | null;
  seasons?: string[] | null;
  difficulty?: Difficulty | null;
  elevationGainM?: number | null;
  elevationLossM?: number | null;
  elevationNote?: string | null;
  circular?: boolean | null;
  start?: string | null;
  end?: string | null;
  durationNote?: string | null;
}

export interface Trail {
  id: string;
  nameHe: string;
  nameEn: string | null;
  kind: "long-distance" | "regional" | "local";
  curated: boolean;
  region: Region | null;
  official: Official;
  sources: Source[];
  safety: string | null;
  /** `id` also names the route's line file. */
  osm: { id: number | string; name: string | null; network: string | null } | null;
  computedKm: number | null;
  bbox: BBox | null;
  lines: Line[];
  segmentsNote: string | null;
  segments: Segment[];
  /** Set when this is one segment of a long trail shown as a route (lib/segmentTrail.ts). */
  part?: { of: string; n: number; total: number };
  border?: Border;
  way?: Segment["way"];
  taps?: number;
  /** Before a long trail was divided, all of it was one record under this id. Old journals still use it. */
  wholeId?: string;
  verifiedAt: string;
  /** First point of the imported line (or null). */
  start?: [number, number] | null;
  /** Representative point for routes whose line loads on demand. */
  center?: [number, number] | null;
  photo?: Photo | null;
  /** Line geometry is fetched on demand. */
  lazy?: boolean;
  /** Trail marking colour from OSM (red, blue, green, black…). Legacy. */
  colour?: string | null;
  /** Parsed trail blaze: stripe colours + Hebrew label. */
  marking?: Marking | null;
  /** More than a day's walk. */
  multiDay?: boolean;
  /** Alternative names (search). */
  alt?: string[];
  /** Cumulative elevation gain estimate (SRTM), metres. */
  gainEstimate?: number | null;
  hgt?: Heights | null;
  /** How `start` was chosen: mapped access point, linear start, or just a point on a loop. */
  startKind?: "access" | "start" | "onroute" | null;
  /** Far end of a linear route, from the mapped geometry. Loops have none. */
  end?: [number, number] | null;
  /** A line or two about the route, in our own words. */
  description?: string | null;
  /** The markings you follow, in walking order. */
  flow?: FlowPart[] | null;
  /** Other ways to walk the same place (trail ids). */
  variants?: string[];
  /** Only part of the trail is marked on the ground or mapped. */
  partial?: { mapped: number; of: number; note?: string } | null;
  dogs?: boolean;
  /** Light outline for thumbnails and low-zoom display. */
  shape?: Line[] | null;
  /** Ids of duplicate records merged into this one. */
  aliases?: string[];
}

export interface Marking {
  s: string[];
  he: string;
}

export interface Photo {
  url: string;
  small?: string;
  credit: string;
  ratio?: number;
  /** Commons file page (licence + author). */
  page?: string;
  /** How far from the route the photo was taken. */
  distanceKm?: number;
}

/** Compact record for a marked local route; its line is fetched on demand. */
export interface LocalRoute {
  id: number | string;
  n: string;
  c: [number, number];
  km: number | null;
  rt: 0 | 1;
  /** v2 fields (build-time processed) */
  alt?: string[];
  sk?: "access" | "start" | "onroute";
  gaps?: number;
  mk?: Marking | null;
  photo?: Photo | null;
  shape?: Line[];
  bbox?: BBox;
  gain?: number | null;
  hgt?: Heights | null;
  reg?: Region;
  dup?: number[];
  e?: [number, number] | null;
  d?: string | null;
  fl?: FlowPart[];
  var?: string[];
  /** Published grade, seasons, starting point and safety note. */
  df?: Difficulty;
  se?: string[];
  st?: string;
  sf?: string;
  bd?: Border;
  /** Dogs are allowed. */
  dog?: 0 | 1;
}

export interface TrailData {
  demo: boolean;
  version?: string;
  trails: Trail[];
  local?: LocalRoute[];
  /** Three views of the country for the empty journal. */
  covers?: (Photo & { name: string })[];
}

/** [lon, lat, unix ms, accuracy m] */
export type TrackPoint = [number, number, number, number?];

export interface Activity {
  id: string;
  createdAt: number;
  updatedAt: number;
  date: string; // YYYY-MM-DD
  title: string | null;
  segmentIds: string[];
  durationMin: number | null;
  distanceKm: number | null;
  notes: string;
  rating: number | null; // 1..5
  companions: string;
  photoIds: string[];
  source: "manual" | "quick" | "gps" | "gpx";
  track: TrackPoint[] | null;
  /** Set when the user recorded a whole long-distance trail in one entry. */
  wholeTrailId?: string;
  /** Backpacks awarded when this hike was saved, with their inputs (scoring v3+). */
  awards?: { segmentId: string; breakdown: import("./rewards").RewardBreakdown }[];
}

export interface AppState {
  version: 1;
  onboarded: boolean;
  profileName: string;
  activities: Activity[];
  /** Deleted hikes (id → when), so a backup from another device doesn't bring them back. */
  deleted?: Record<string, number>;
}
