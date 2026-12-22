import { playPool, type Pool, type PoolSize } from "../lib/pool";

let pool: Pool | null = null;
const say = (m: string) => (self as unknown as Worker).postMessage(m);

self.onmessage = (e: MessageEvent<{ canvas: OffscreenCanvas; size: PoolSize; label: ImageBitmap } | { open: { x: number; y: number } }>) => {
  if ("open" in e.data) return pool?.open(e.data.open.x, e.data.open.y);
  try {
    pool = playPool(e.data.canvas, e.data.size, e.data.label, say);
  } catch {
    pool = null;
  }
  if (!pool) say("failed");
};
