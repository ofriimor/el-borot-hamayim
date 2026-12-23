"use client";
import { sb } from "./social";

export type ReportKind = "trail" | "privacy" | "rights" | "access" | "other";

/** A private note to the owner (table `reports`). It can be written by anyone and read only from the dashboard. */
export async function sendReport(r: { kind: ReportKind; trail: string | null; body: string; contact: string }): Promise<"sent" | "full" | "failed"> {
  const c = sb();
  if (!c) return "failed";
  try {
    const { data, error } = await c.rpc("send_report", { kind: r.kind, trail: r.trail, body: r.body.trim(), contact: r.contact.trim() || null });
    return error ? "failed" : data === true ? "sent" : "full";
  } catch {
    return "failed";
  }
}
