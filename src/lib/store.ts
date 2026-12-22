"use client";
import { useSyncExternalStore } from "react";
import type { Activity, AppState } from "./types";

const KEY = "ebh:state:v1";

export const initialState: AppState = { version: 1, onboarded: false, profileName: "", activities: [] };

let state: AppState = initialState;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
    if (raw) state = migrate(JSON.parse(raw));
  } catch {
    // Unreadable: start clean rather than crash, and keep a copy instead of overwriting it.
    try {
      if (raw) localStorage.setItem(`${KEY}:unreadable`, raw);
    } catch {
      /* storage blocked */
    }
  }
}

export function migrate(raw: unknown): AppState {
  const r = (raw ?? {}) as Partial<AppState>;
  return {
    version: 1,
    onboarded: !!r.onboarded,
    profileName: str(r.profileName, 60),
    activities: cleanActivities(r.activities),
    deleted: cleanDeleted(r.deleted),
  };
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null);
const strings = (v: unknown, max: number) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && x.length < 200))].slice(0, max) : []);

/** A day that exists in the calendar. */
export function validDate(d: unknown): d is string {
  if (typeof d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const t = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
}

/** One hike from storage, a backup or a file, with every field in the shape the screens expect. Null when it can't be one. */
export function cleanActivity(raw: unknown): Activity | null {
  const x = raw as Partial<Activity> | null;
  if (!x || typeof x !== "object" || typeof x.id !== "string" || !x.id || !validDate(x.date) || !Array.isArray(x.segmentIds)) return null;
  const created = num(x.createdAt, 0, 1e14) ?? 0;
  const track = Array.isArray(x.track) ? x.track.filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) : null;
  const awards = Array.isArray(x.awards) ? x.awards.filter((w) => typeof w?.segmentId === "string" && num(w.breakdown?.total, 0, 1e5) != null) : undefined;
  return {
    id: x.id.slice(0, 80),
    createdAt: created,
    updatedAt: num(x.updatedAt, 0, 1e14) ?? created,
    date: x.date,
    title: str(x.title, 120) || null,
    segmentIds: strings(x.segmentIds, 500),
    durationMin: num(x.durationMin, 0, 60 * 24 * 90),
    distanceKm: num(x.distanceKm, 0, 3000),
    notes: str(x.notes, 5000),
    rating: num(x.rating, 1, 5) == null ? null : Math.round(x.rating!),
    companions: str(x.companions, 300),
    photoIds: strings(x.photoIds, 100),
    source: x.source === "quick" || x.source === "gps" || x.source === "gpx" ? x.source : "manual",
    track: track?.length ? track : null,
    ...(typeof x.wholeTrailId === "string" ? { wholeTrailId: x.wholeTrailId } : {}),
    ...(awards ? { awards } : {}),
  };
}
export const cleanActivities = (v: unknown): Activity[] => (Array.isArray(v) ? v.map(cleanActivity).filter((x): x is Activity => !!x) : []);
export const cleanDeleted = (v: unknown): Record<string, number> => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([, at]) => typeof at === "number" && Number.isFinite(at))) : {});

export const STORAGE_FULL = "storage-full";

function persist(next: AppState): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

/** A hike that could not be written must not look saved, so those changes are refused with an error. */
function setSaved(next: AppState) {
  if (!persist(next)) throw new Error(STORAGE_FULL);
  state = next;
  listeners.forEach((l) => l());
}

function set(next: AppState) {
  state = next;
  persist(next);
  listeners.forEach((l) => l());
}

export function getState(): AppState {
  load();
  return state;
}

function subscribe(l: () => void) {
  load();
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY && e.newValue) {
      try {
        state = migrate(JSON.parse(e.newValue));
      } catch {
        return;
      }
      listeners.forEach((x) => x());
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, getState, () => initialState);
}

/** True once the client store has been read (avoids onboarding flash). */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// ---------- actions ----------
export const actions = {
  completeOnboarding(name?: string) {
    set({ ...getState(), onboarded: true, profileName: name?.trim() || getState().profileName });
  },
  resetOnboarding() {
    set({ ...getState(), onboarded: false });
  },
  setName(profileName: string) {
    set({ ...getState(), profileName: profileName.slice(0, 60) });
  },
  addActivity(a: Omit<Activity, "id" | "createdAt" | "updatedAt">): Activity {
    const now = Date.now();
    const act: Activity = { ...a, segmentIds: [...new Set(a.segmentIds)], id: uid(), createdAt: now, updatedAt: now };
    setSaved({ ...getState(), activities: [...getState().activities, act] });
    // Ask the browser not to clear this site's storage when the phone runs low.
    if (typeof navigator !== "undefined") navigator.storage?.persist?.().catch(() => {});
    return act;
  },
  updateActivity(id: string, patch: Partial<Activity>) {
    setSaved({
      ...getState(),
      activities: getState().activities.map((a) =>
        a.id === id
          ? { ...a, ...patch, segmentIds: [...new Set(patch.segmentIds ?? a.segmentIds)], id, updatedAt: Date.now() }
          : a,
      ),
    });
  },
  deleteActivity(id: string) {
    const s = getState();
    set({ ...s, activities: s.activities.filter((a) => a.id !== id), deleted: { ...s.deleted, [id]: Date.now() } });
  },
  /** Result of merging with the cloud backup. */
  setJournal(activities: Activity[], deleted: Record<string, number>) {
    set({ ...getState(), activities: cleanActivities(activities), deleted });
  },
};
