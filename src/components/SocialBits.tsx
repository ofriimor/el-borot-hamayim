"use client";
import { REGION_LABEL } from "@/lib/data";
import { formatKm } from "@/lib/geo";
import { REGION_TONE } from "@/lib/regions";
import { heDate } from "@/lib/shareCard";
import type { SharedActivity, Stats } from "@/lib/social";
import type { Region } from "@/lib/types";
import { Backpack } from "./brand";

const TONES = ["#D34C5B", "#56663F", "#253C40", "#9A6A44", "#3E7596"];

export function Avatar({ name, url, size = 44 }: { name: string; url: string | null; size?: number }) {
  if (url)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  return (
    <span className="grid shrink-0 place-items-center rounded-full font-display font-extrabold text-white" style={{ width: size, height: size, fontSize: size * 0.42, background: TONES[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % TONES.length] }} aria-hidden="true">
      {name.trim().charAt(0) || "?"}
    </span>
  );
}

/** Regions by routes walked, on a dark tile. */
export function RegionBars({ regions }: { regions: { r: Region; routes: number; km: number }[] }) {
  const max = Math.max(1, ...regions.map((x) => x.routes));
  return (
    <ul className="grid gap-3.5">
      {regions.map(({ r, routes, km }) => (
        <li key={r}>
          <div className="text-[14.5px] font-semibold leading-tight text-cream">{REGION_LABEL[r]}</div>
          <div className="mt-0.5 text-[12.5px] text-cream/75">
            {routes === 1 ? "מסלול אחד" : `${routes} מסלולים`} · {formatKm(km, 0)} ק״מ
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/12">
            <div className="h-full rounded-full" style={{ width: `${(routes / max) * 100}%`, background: REGION_TONE[r].bg === "#5C6B40" ? "#7E906A" : REGION_TONE[r].bg }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function StatLine({ s }: { s: Stats | null }) {
  if (!s) return <span className="text-[13px] text-mute">הנתונים פרטיים</span>;
  return (
    <span className="text-[13px] text-mute">
      <span className="num">{s.trails_done}</span> מסלולים · <span className="num">{Math.round(Number(s.km))}</span> ק״מ
    </span>
  );
}

export function ActivityList({ items }: { items: (SharedActivity & { who?: string })[] }) {
  if (!items.length) return <p className="text-[14px] text-mute">עוד לא שותפו טיולים.</p>;
  return (
    <ul className="grid gap-2">
      {items.map((a) => (
        <li key={a.id} className="flex items-center gap-3 min-h-[64px] rounded-[22px] bg-cream px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="truncate font-display text-[1.02rem] text-slate">{a.title}</div>
            <div className="truncate text-[13px] text-mute">{[a.who, a.sub, a.km != null ? `${a.km} ק״מ` : null, heDate(a.date)].filter(Boolean).join(" · ")}</div>
          </div>
          {a.points ? (
            <span className="flex items-center gap-1">
              <span className="num signed text-[14px] text-slate">+{a.points}</span>
              <Backpack size={20} />
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
