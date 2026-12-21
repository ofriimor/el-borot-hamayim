"use client";
import type { SharedActivity, Stats } from "@/lib/social";
import { heDate } from "@/lib/shareCard";
import { Backpack } from "./brand";

export function Avatar({ name, url, size = 44 }: { name: string; url: string | null; size?: number }) {
  if (url)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  return (
    <span className="grid shrink-0 place-items-center rounded-full bg-red font-display text-white" style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden="true">
      {name.trim().charAt(0) || "?"}
    </span>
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
        <li key={a.id} className="flex items-center gap-3 rounded-[18px] bg-white px-4 py-3 shadow-[inset_0_0_0_1px_rgba(41,62,67,.06)]">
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
