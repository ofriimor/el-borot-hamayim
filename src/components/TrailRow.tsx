"use client";
import Link from "next/link";
import { formatKm } from "@/lib/geo";
import { trailDifficulties, trailKm } from "@/lib/filters";
import { DIFFICULTY_LABEL, potentialPoints, trailValue } from "@/lib/rewards";
import type { Trail } from "@/lib/types";
import { HeartCount } from "./Heart";
import { Backpack } from "./brand";
import { regionText, TrailArt } from "./bits";

export function kmText(t: Trail) {
  const km = trailKm(t);
  return km == null ? null : formatKm(km, km < 20 ? 1 : 0);
}

export function difficultyOf(t: Trail): string | null {
  const d = t.official.difficulty ? [t.official.difficulty] : trailDifficulties(t);
  return d.length ? (d.length > 1 ? `${DIFFICULTY_LABEL[d[0]]} עד ${DIFFICULTY_LABEL[d[d.length - 1]]}` : DIFFICULTY_LABEL[d[0]]) : null;
}

/**
 * Compact trail card: photo or route outline, name, region, distance, difficulty,
 * reward and completion. All content sits inside the row's own padding — nothing
 * relies on negative margins or page-level overflow clipping.
 */
export default function TrailRow({ t, p, completed, onClick, href }: { t: Trail; p?: { done: number; total: number }; completed?: Set<string>; onClick?: () => void; href?: string }) {
  const km = kmText(t);
  const diff = difficultyOf(t);
  const done = !!p && p.total > 0 && p.done === p.total;
  const value = completed ? potentialPoints(t, completed) : trailValue(t);
  const meta = [regionText(t), km ? `${km} ק״מ` : null, diff].filter(Boolean) as string[];
  const inner = (
    <>
      <TrailArt t={t} className="h-[74px] w-[74px] shrink-0" rounded="rounded-[18px]" sizes="80px" />
      <div className="min-w-0 flex-1">
        <div className="truncate font-display text-[1.05rem] font-semibold leading-tight text-slate">{t.nameHe}</div>
        <div className="mt-1 truncate text-[13px] text-mute">{meta.join(" · ")}</div>
        {p && p.done > 0 && !done && (
          <div className="mt-1.5 flex items-center gap-2">
            <div className="h-1 w-24 overflow-hidden rounded-full bg-slate/10">
              <div className="h-full rounded-full bg-olive" style={{ width: `${(p.done / p.total) * 100}%` }} />
            </div>
            <span className="text-[11px] font-bold text-mute">
              {p.done}/{p.total}
            </span>
          </div>
        )}
      </div>
      <div className="shrink-0 flex flex-col items-end gap-1 ps-1">
        <div className="flex items-center gap-1">
        {done ? (
          <span className="rounded-full bg-water/15 px-2.5 py-1 text-[12px] font-semibold text-olive-ink">הושלם</span>
        ) : value > 0 ? (
          <>
            <span className="num signed text-[14px] text-slate">+{value.toLocaleString("he-IL")}</span>
            <Backpack size={22} />
          </>
        ) : null}
        </div>
        <HeartCount trailId={t.id} />
      </div>
    </>
  );
  const cls = "flex w-full items-center gap-3 min-h-[88px] py-2 text-start rounded-[22px] px-2 transition-colors hover:bg-white/60 active:bg-white/80";
  return (
    <li>
      {href ? (
        <Link href={href} className={cls}>
          {inner}
        </Link>
      ) : (
        <button onClick={onClick} className={cls}>
          {inner}
        </button>
      )}
    </li>
  );
}
