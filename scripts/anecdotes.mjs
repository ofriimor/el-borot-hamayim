/**
 * Which stories belong to which walk. A story about a place is told where the line passes within its radius of one of its points, nearest
 * first; a walk with fewer than two of those also gets one about what lives in its region. Every story says what ties it to the walk.
 */
const REGION = {
  golan: "רמת הגולן",
  galilee: "הגליל והכרמל",
  valleys: "העמקים",
  coast: "השרון ומישור החוף",
  jerusalem: "הרי ירושלים",
  shfela: "השפלה וצפון הנגב",
  deadsea: "ים המלח ומדבר יהודה",
  negev: "הנגב",
  arava: "הערבה והרי אילת",
};
const MOST = 5;
const LONG_MOST = 12;

/** Kilometres from a point to a set of lines. */
export function kmTo([lon, lat], lines) {
  const kx = Math.cos((lat * Math.PI) / 180) * 111.32;
  let best = Infinity;
  for (const l of lines) {
    const p = l.map(([x, y]) => [(x - lon) * kx, (y - lat) * 110.9]);
    if (p.length === 1) best = Math.min(best, Math.hypot(...p[0]));
    for (let i = 1; i < p.length; i++) {
      const [ax, ay] = p[i - 1];
      const dx = p[i][0] - ax;
      const dy = p[i][1] - ay;
      const n = dx * dx + dy * dy;
      const t = n ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / n)) : 0;
      best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
    }
  }
  return best;
}

const spread = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

const within = (lines, [w, s, e, n]) => lines.flat().every(([x, y]) => x >= w && x <= e && y >= s && y <= n);

/** Where the story happened, seen from this walk: "ליד המסלול: תל דן", "כ־2 ק״מ מהמסלול: גמלא", "חי באזור: הנגב". */
export function tie(a, km, region) {
  if (a.lives) return `${a.lives} באזור: ${a.place ?? REGION[region]}`;
  if (a.wide) return `באזור המסלול: ${a.place}`;
  if (km <= 1) return `ליד המסלול: ${a.place}`;
  return `כ־${Math.round(km) === 1 ? "קילומטר" : `${Math.round(km)} ק״מ`} מהמסלול: ${a.place}`;
}

/** [story, what ties it to this walk], in the order they are told. */
export function storiesFor(id, lines, region, all) {
  const near = all
    .filter((a) => a.at)
    .map((a) => ({ a, km: Math.min(...a.at.map((p) => kmTo(p, lines))) }))
    .filter((x) => x.km <= x.a.km)
    .sort((x, y) => x.km - y.km)
    .slice(0, MOST)
    .map((x) => [x.a.id, tie(x.a, x.km, region)]);
  if (near.length > 1) return near;
  const around = all.filter((a) => a.regions?.includes(region) && (!a.within || within(lines, a.within)));
  const from = spread(id);
  for (let i = 0; i < Math.min(2, around.length) && near.length < 2; i++) {
    const a = around[(from + i) % around.length];
    near.push([a.id, tie(a, null, region)]);
  }
  return near;
}

/** Everything the app needs: the stories, and the ids told on each day route, segment and long trail. */
export function anecdotesFile(all, { trails, local }, geo) {
  const by = {};
  for (const l of local) by[`osm-${l.id}`] = storiesFor(l.id, geo[l.id].lines, l.reg, all);
  for (const t of trails) {
    const each = t.segments.map((s) => (by[s.id] = storiesFor(s.id, s.lines.length ? s.lines : t.lines, s.region ?? t.region, all)));
    // The whole trail: the first story of every segment, then the second, until there are enough.
    const whole = new Map();
    for (let i = 0; i < MOST && whole.size < LONG_MOST; i++) for (const e of each) if (e[i] && !whole.has(e[i][0]) && whole.size < LONG_MOST) whole.set(...e[i]);
    by[t.id] = [...whole];
  }
  return { stories: Object.fromEntries(all.map((a) => [a.id, [a.title, a.text]])), by };
}
