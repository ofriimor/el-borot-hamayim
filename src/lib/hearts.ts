"use client";
import { useEffect, useSyncExternalStore } from "react";
import { sb } from "./social";

/**
 * Hearts on routes. Anyone can heart a route (once per device, no sign-in); only the totals are
 * public — the server never exposes who hearted what. Which routes *you* hearted lives only on this device,
 * so the heart can show filled for you.
 */
const MINE_KEY = "ebh:hearts:mine";
const DEVICE_KEY = "ebh:device";

type State = { counts: Map<string, number>; mine: Set<string>; loaded: boolean };
let state: State = { counts: new Map(), mine: new Set(), loaded: false };
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const set = (s: Partial<State>) => {
  state = { ...state, ...s };
  emit();
};

function device(): string {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

let loading: Promise<void> | null = null;
function load() {
  if (loading) return loading;
  try {
    set({ mine: new Set(JSON.parse(localStorage.getItem(MINE_KEY) || "[]")) });
  } catch {
    /* ignore */
  }
  const c = sb();
  loading = c
    ? Promise.resolve(c.rpc("heart_counts")).then(({ data }) => {
        const m = new Map<string, number>();
        for (const r of (data as { trail_id: string; hearts: number }[] | null) ?? []) m.set(r.trail_id, Number(r.hearts));
        set({ counts: m, loaded: true });
      })
    : Promise.resolve(set({ loaded: true }));
  return loading;
}

export async function toggleHeart(trailId: string) {
  const c = sb();
  if (!c) return;
  const on = !state.mine.has(trailId);
  const mine = new Set(state.mine);
  if (on) mine.add(trailId);
  else mine.delete(trailId);
  const counts = new Map(state.counts);
  counts.set(trailId, Math.max(0, (counts.get(trailId) ?? 0) + (on ? 1 : -1)));
  set({ mine, counts });
  try {
    localStorage.setItem(MINE_KEY, JSON.stringify([...mine]));
  } catch {
    /* ignore */
  }
  const { data, error } = await c.rpc("set_heart", { p_trail: trailId, p_device: device(), p_on: on });
  if (!error && typeof data === "number") {
    const fixed = new Map(state.counts);
    fixed.set(trailId, data);
    set({ counts: fixed });
  } else if (error?.code === "54000" || error?.code === "22023") {
    // The server said no: show what is really there.
    const back = new Set(state.mine);
    if (on) back.delete(trailId);
    const fixed = new Map(state.counts);
    fixed.set(trailId, Math.max(0, (fixed.get(trailId) ?? 0) - 1));
    set({ mine: back, counts: fixed });
    try {
      localStorage.setItem(MINE_KEY, JSON.stringify([...back]));
    } catch {
      /* ignore */
    }
  }
}

export function useHearts(): State {
  useEffect(() => {
    load();
  }, []);
  return useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => state,
    () => state,
  );
}

export const heartsAvailable = () => !!sb();
