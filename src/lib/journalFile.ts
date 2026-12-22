"use client";
import { actions, cleanActivities, cleanDeleted, getState, today } from "./store";
import { mergeJournals } from "./sync";

/** The whole journal as one file the person keeps. Photos stay on the device. */
export function downloadJournal() {
  const { activities, deleted } = getState();
  const blob = new Blob([JSON.stringify({ app: "el-borot-hamayim", version: 1, savedAt: new Date().toISOString(), activities, deleted }, null, 1)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `el-borot-hamayim-${today()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

/** Adds the hikes in such a file to the ones here; nothing already here is lost. Returns how many were added. */
export async function restoreJournal(file: File): Promise<number> {
  if (file.size > 20_000_000) throw new Error("too big");
  const raw = JSON.parse(await file.text());
  const activities = cleanActivities(raw?.activities);
  if (!activities.length) throw new Error("empty");
  const s = getState();
  const known = new Set(s.activities.map((a) => a.id));
  // Restoring is a choice, so a hike deleted here before comes back.
  const back = new Set(activities.map((a) => a.id));
  const deleted = Object.fromEntries(Object.entries(s.deleted ?? {}).filter(([id]) => !back.has(id)));
  const now = Date.now();
  const merged = mergeJournals({ activities: s.activities, deleted }, { activities: activities.map((a) => (known.has(a.id) ? a : { ...a, updatedAt: now })), deleted: cleanDeleted({}) });
  actions.setJournal(merged.activities, merged.deleted);
  return merged.activities.length - s.activities.length;
}
