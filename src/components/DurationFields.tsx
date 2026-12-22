"use client";
import type { DurationParts } from "@/lib/geo";

const FIELDS = [
  { k: "d", label: "ימים", max: 3 },
  { k: "h", label: "שעות", max: 4 },
  { k: "m", label: "דקות", max: 5 },
] as const;

/** Days, hours and minutes; every field is optional and takes any number. */
export default function DurationFields({ value, onChange, className = "", input = "" }: { value: DurationParts; onChange: (v: DurationParts) => void; className?: string; input?: string }) {
  return (
    <div className={`grid grid-cols-3 gap-2 ${className}`} role="group" aria-label="משך">
      {FIELDS.map((f) => (
        <label key={f.k} className="min-w-0 text-center">
          <input aria-label={f.label} inputMode="numeric" autoComplete="off" className={`w-full min-w-0 text-center ${input}`} placeholder="0" value={value[f.k]} onChange={(e) => onChange({ ...value, [f.k]: e.target.value.replace(/\D/g, "").slice(0, f.max) })} />
          <span className="mt-1 block text-[13px] text-mute" aria-hidden="true">
            {f.label}
          </span>
        </label>
      ))}
    </div>
  );
}
