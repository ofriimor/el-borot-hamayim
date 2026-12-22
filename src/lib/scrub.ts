/**
 * The height graph and the map of the same page speak to each other here: a finger on the graph moves a point along
 * the line on the map. Kept outside React, so the map is not re-rendered for every pixel.
 */
type Listener = (part: number | null) => void;
const listeners = new Set<Listener>();

/** `part`: how far along the route, 0 to 1; null when nobody is touching the graph. */
export const scrub = (part: number | null) => listeners.forEach((l) => l(part));
export function onScrub(l: Listener): () => void {
  listeners.add(l);
  return () => void listeners.delete(l);
}
