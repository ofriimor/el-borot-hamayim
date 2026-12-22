import { STORAGE_FULL } from "./store";

/** Why a hike was not saved, in words that say what to do. */
export function saveErrorText(e: unknown): string {
  const m = String((e as Error)?.message ?? "");
  const full = m === STORAGE_FULL || (e as Error)?.name === "QuotaExceededError";
  return full ? "אין מקום פנוי במכשיר, והטיול לא נשמר. פנו מקום ונסו שוב." : "השמירה נכשלה. נסו שוב.";
}
