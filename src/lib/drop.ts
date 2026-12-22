/**
 * The liquid of the tab bar: a drop whose two edges are springs. The edge in front is quick, the one behind it is
 * slower, so the drop is drawn out while it travels, gathers again on arrival and gives a little.
 * All frames are worked out up front, so the browser can play them without the page's main thread.
 */
export type Edges = { l: number; r: number; vl: number; vr: number };
export type Flow = { frames: Edges[]; ms: number };

const STEP = 1000 / 60;
const FRONT = { k: 420, c: 33 };
const BACK = { k: 210, c: 25 };

/** From any moment of an earlier flow (with its speed) to a new resting place. */
export function flow(from: Edges, to: { l: number; r: number }): Flow {
  const right = to.l + to.r > from.l + from.r;
  const kl = right ? BACK : FRONT;
  const kr = right ? FRONT : BACK;
  const s = { ...from };
  const frames: Edges[] = [{ ...s }];
  const sub = 4;
  const h = STEP / 1000 / sub;
  for (let i = 0; i < 90; i++) {
    for (let j = 0; j < sub; j++) {
      s.vl += (kl.k * (to.l - s.l) - kl.c * s.vl) * h;
      s.vr += (kr.k * (to.r - s.r) - kr.c * s.vr) * h;
      s.l += s.vl * h;
      s.r += s.vr * h;
    }
    frames.push({ ...s });
    if (Math.abs(s.l - to.l) + Math.abs(s.r - to.r) < 0.15 && Math.abs(s.vl) + Math.abs(s.vr) < 4) break;
  }
  frames.push({ ...to, vl: 0, vr: 0 });
  return { frames, ms: (frames.length - 1) * STEP };
}

/** Where the drop is `ms` after a flow began. */
export function during(f: Flow, ms: number): Edges {
  const x = Math.min(Math.max(ms / STEP, 0), f.frames.length - 1);
  const a = f.frames[Math.floor(x)];
  const b = f.frames[Math.ceil(x)];
  const t = x - Math.floor(x);
  return { l: a.l + (b.l - a.l) * t, r: a.r + (b.r - a.r) * t, vl: a.vl + (b.vl - a.vl) * t, vr: a.vr + (b.vr - a.vr) * t };
}

/** A drop keeps its volume: the longer it is, the lower. */
export const squash = (width: number, rest: number) => Math.max(0.8, Math.min(1.05, 1 - 0.2 * Math.max(-0.25, width / rest - 1)));
