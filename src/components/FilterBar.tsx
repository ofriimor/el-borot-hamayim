"use client";
import { useState } from "react";
import { REGION_LABEL } from "@/lib/data";
import { activeFilterCount, EMPTY_FILTERS, type Filters } from "@/lib/filters";
import { DIFFICULTY_LABEL } from "@/lib/rewards";
import type { Region } from "@/lib/types";

type Opt<T> = { v: T; l: string };

function Group<T extends string>({ title, value, opts, onChange }: { title: string; value: T | ""; opts: Opt<T>[]; onChange: (v: T | "") => void }) {
  return (
    <fieldset>
      <legend className="eyebrow mb-2">{title}</legend>
      <div className="flex flex-wrap gap-2">
        {opts.map((o) => (
          <button key={o.v} type="button" className="chip" aria-pressed={value === o.v} onClick={() => onChange(value === o.v ? "" : o.v)}>
            {o.l}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export default function FilterBar({
  value,
  onChange,
  regions,
  resultCount,
  compact = false,
}: {
  value: Filters;
  onChange: (f: Filters) => void;
  regions: Region[];
  resultCount: number;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const n = activeFilterCount(value);
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => onChange({ ...value, [k]: v });

  return (
    <div>
      {/* Search and filters are one control: the filter switch lives inside the search field. */}
      <div className={`flex items-center rounded-full ${compact ? "bg-white/90 shadow-[0_2px_12px_rgba(41,62,67,.12)]" : "bg-white shadow-[inset_0_0_0_1px_rgba(41,62,67,.1)]"} ps-4 pe-1.5 min-h-[48px]`}>
        <label className="sr-only" htmlFor={compact ? "q-map" : "q-list"}>
          חיפוש שביל
        </label>
        <input
          id={compact ? "q-map" : "q-list"}
          type="search"
          className="min-w-0 flex-1 bg-transparent text-[16px] text-ink placeholder:text-faint outline-none"
          placeholder="חיפוש שביל, מקטע או אזור"
          value={value.q}
          onChange={(e) => set("q", e.target.value)}
          enterKeyHint="search"
        />
        <button
          type="button"
          className={`shrink-0 rounded-full px-3.5 min-h-[38px] text-[13px] font-bold transition-colors ${open || n ? "bg-slate text-white" : "text-slate/70"}`}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          סינון{n ? ` · ${n}` : ""}
        </button>
      </div>

      {open && (
        <div className={`mt-2 grid gap-5 rise ${compact ? "rounded-[22px] bg-paper/95 p-4 shadow-[0_8px_30px_rgba(41,62,67,.16)] max-h-[60dvh] overflow-y-auto" : "mt-4"}`}>
          <Group
            title="אזור"
            value={value.region}
            onChange={(v) => set("region", v as Region | "")}
            opts={regions.map((r) => ({ v: r, l: REGION_LABEL[r] }))}
          />
          <Group
            title="דרגת קושי (רשמית)"
            value={value.difficulty}
            onChange={(v) => set("difficulty", v as Filters["difficulty"])}
            opts={(Object.keys(DIFFICULTY_LABEL) as (keyof typeof DIFFICULTY_LABEL)[]).map((d) => ({ v: d, l: DIFFICULTY_LABEL[d] }))}
          />
          <Group
            title="אורך"
            value={value.dist}
            onChange={(v) => set("dist", v as Filters["dist"])}
            opts={[
              { v: "xs", l: "עד 5 ק״מ" },
              { v: "short", l: "5–15 ק״מ" },
              { v: "mid", l: "15–60 ק״מ" },
              { v: "long", l: "מעל 60 ק״מ" },
            ]}
          />
          <Group
            title="סוג מסלול"
            value={value.type}
            onChange={(v) => set("type", v as Filters["type"])}
            opts={[
              { v: "loop", l: "מעגלי" },
              { v: "linear", l: "קווי" },
            ]}
          />
          <Group
            title="עונה מומלצת"
            value={value.season}
            onChange={(v) => set("season", v as Filters["season"])}
            opts={(["סתיו", "חורף", "אביב", "קיץ"] as const).map((s) => ({ v: s, l: s }))}
          />
          <div className="flex items-center justify-between">
            <span className="text-sm text-mute">
              <span className="num">{resultCount}</span> שבילים
            </span>
            {n > 0 && (
              <button type="button" className="link text-sm font-bold" onClick={() => onChange({ ...EMPTY_FILTERS, q: value.q })}>
                ניקוי סינון
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
