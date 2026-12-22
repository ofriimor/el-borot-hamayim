/**
 * Which stories belong to which walk. A story about a place is told where the line passes within its radius of one of its points, nearest
 * first; a walk with fewer than two of those also gets one about what lives in its region.
 */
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

export function storiesFor(id, lines, region, all) {
  const near = all
    .filter((a) => a.at)
    .map((a) => ({ id: a.id, km: Math.min(...a.at.map((p) => kmTo(p, lines))), max: a.km }))
    .filter((a) => a.km <= a.max)
    .sort((a, b) => a.km - b.km)
    .slice(0, MOST)
    .map((a) => a.id);
  if (near.length > 1) return near;
  const around = all.filter((a) => a.regions?.includes(region));
  const from = spread(id);
  for (let i = 0; i < Math.min(2, around.length) && near.length < 2; i++) near.push(around[(from + i) % around.length].id);
  return near;
}

/** Everything the app needs: the stories, and the ids told on each day route, segment and long trail. */
export function anecdotesFile(all, { trails, local }, geo) {
  const by = {};
  for (const l of local) by[`osm-${l.id}`] = storiesFor(l.id, geo[l.id].lines, l.reg, all);
  for (const t of trails) {
    const each = t.segments.map((s) => (by[s.id] = storiesFor(s.id, s.lines.length ? s.lines : t.lines, s.region ?? t.region, all)));
    // The whole trail: the first story of every segment, then the second, until there are enough.
    const whole = new Set();
    for (let i = 0; i < MOST && whole.size < LONG_MOST; i++) for (const e of each) if (e[i] && whole.size < LONG_MOST) whole.add(e[i]);
    by[t.id] = [...whole];
  }
  return { stories: Object.fromEntries(all.map((a) => [a.id, [a.title, a.text]])), by };
}
