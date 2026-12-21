"use client";
import Link from "next/link";
import { useMemo } from "react";
import Badge from "@/components/Badge";
import { Backpack } from "@/components/brand";
import { computeAchievements } from "@/lib/achievements";
import { REGION_LABEL, useProgress, useTrailData } from "@/lib/data";
import { formatKm } from "@/lib/geo";
import { REGION_TONE } from "@/lib/regions";
import { heDate } from "@/lib/shareCard";
import { useSession } from "@/lib/social";
import { useAppState } from "@/lib/store";
import type { Region } from "@/lib/types";

/** The passport: what you've collected, your six achievements, and where in the country you walk. */
export default function ProfilePage() {
  const { data } = useTrailData();
  const { activities } = useAppState();
  const trails = useMemo(() => data?.trails ?? [], [data]);
  const p = useProgress(trails, activities);
  const achievements = useMemo(() => computeAchievements(trails, activities, p), [trails, activities, p]);
  const session = useSession();
  const name = session.profile?.display_name || "המטייל/ת";

  // Where you walk: routes and km per region (the national trail is spread over every region, so it's left out).
  const regions = useMemo(() => {
    const m = new Map<Region, { routes: number; km: number }>();
    for (const t of trails) {
      const b = p.byTrail.get(t.id);
      if (!b?.done || !t.region || t.region === "national") continue;
      const v = m.get(t.region) ?? { routes: 0, km: 0 };
      v.routes++;
      v.km += b.km;
      m.set(t.region, v);
    }
    return [...m.entries()].map(([r, v]) => ({ r, ...v })).sort((a, b) => b.routes - a.routes || b.km - a.km);
  }, [trails, p]);
  const routesDone = [...p.byTrail.values()].filter((b) => b.done > 0).length;
  const earned = achievements.filter((a) => a.earned).length;

  return (
    <div className="max-w-3xl mx-auto px-[var(--page-x)] lg:px-8 pt-[calc(var(--safe-top)+1.25rem)] lg:pt-8">
      <header className="flex items-center gap-3">
        <Avatar name={name} url={session.profile?.avatar_url ?? null} />
        <div className="min-w-0 flex-1">
          <h1 className="text-[2rem] leading-none text-slate">הדרכון</h1>
          <p className="mt-1 truncate text-[14px] text-mute">{name}</p>
        </div>
        <Link href="/social" className="shrink-0 rounded-full bg-white px-4 min-h-[44px] inline-flex items-center text-[14px] font-semibold text-slate shadow-[0_1px_2px_rgba(37,60,64,.06),inset_0_0_0_1px_rgba(37,60,64,.08)]">
          {session.user ? "חברים" : "התחברות"}
        </Link>
      </header>

      {/* What you've collected */}
      <section aria-label="סיכום" className="relative mt-5 overflow-hidden rounded-[32px] tile-deep p-5">
        <svg aria-hidden="true" viewBox="0 0 400 120" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-24 w-full">
          <path d="M0 80 C60 50 110 95 170 70 S280 40 400 72 V120 H0Z" fill="#9DCFD0" opacity=".12" />
          <path d="M0 100 C80 80 140 112 220 92 S330 80 400 98 V120 H0Z" fill="#9DCFD0" opacity=".16" />
        </svg>
        <div className="relative flex items-center gap-4">
          <Backpack size={92} className="shrink-0 drop-shadow-[0_10px_14px_rgba(0,0,0,.35)]" />
          <div>
            <div className="num text-[3rem] leading-none text-cream">{p.totalPoints.toLocaleString("he-IL")}</div>
            <div className="mt-1 text-[15px] font-semibold text-cream/70">מוצ׳ילות בדרכון</div>
          </div>
        </div>
        <dl className="relative mt-5 grid grid-cols-3 gap-2">
          <Pill v={formatKm(p.completedKm, 0)} l="ק״מ" />
          <Pill v={String(routesDone)} l="מסלולים" />
          <Pill v={String(regions.length)} l="אזורים" />
        </dl>
      </section>

      {/* Achievements — six medals */}
      <section className="mt-8" aria-labelledby="ach-h">
        <div className="flex items-baseline justify-between">
          <h2 id="ach-h" className="text-[1.45rem] text-slate">
            הישגים
          </h2>
          <span className="text-[13px] text-mute">
            <span className="num">{earned}</span> מתוך {achievements.length}
          </span>
        </div>
        <ul className="mt-4 grid grid-cols-3 gap-x-3 gap-y-6">
          {achievements.map((a) => (
            <li key={a.id} className="flex flex-col items-center text-center" title={a.requirement}>
              <Badge a={a} size={88} />
              <div className={`mt-2 text-[13.5px] font-semibold leading-tight ${a.earned ? "text-slate" : "text-mute"}`}>{a.title}</div>
              <div className="mt-0.5 text-[11.5px] text-faint">{a.earned ? (a.date ? heDate(a.date) : "הושג") : a.target > 1 ? `${Math.min(a.current, a.target).toLocaleString("he-IL")}/${a.target.toLocaleString("he-IL")}` : a.requirement}</div>
            </li>
          ))}
        </ul>
      </section>

      {/* Where you walk */}
      <section className="mt-9 mb-4" aria-labelledby="where-h">
        <h2 id="where-h" className="text-[1.45rem] text-slate">
          איפה את/ה מטייל/ת
        </h2>
        <div className="mt-3 card flex gap-4 p-4">
          <CountryDots trails={trails} walked={new Set([...p.byTrail.entries()].filter(([, b]) => b.done > 0).map(([id]) => id))} top={regions[0]?.r ?? null} />
          <div className="min-w-0 flex-1 py-1">
            {regions.length ? (
              <>
                <div className="text-[12.5px] font-medium text-mute">הכי הרבה ב</div>
                <div className="mt-0.5 text-[1.3rem] font-bold leading-tight text-slate">{REGION_LABEL[regions[0].r]}</div>
                <div className="text-[13px] text-mute">
                  {regions[0].routes} מסלולים · {formatKm(regions[0].km, 0)} ק״מ
                </div>
                <ul className="mt-4 grid gap-2.5">
                  {regions.map(({ r, routes }) => (
                    <li key={r}>
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="font-semibold text-slate">{REGION_LABEL[r]}</span>
                        <span className="num text-mute">{routes}</span>
                      </div>
                      <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-sand">
                        <div className="h-full rounded-full" style={{ width: `${(routes / regions[0].routes) * 100}%`, background: `linear-gradient(90deg, ${REGION_TONE[r].bg}, ${REGION_TONE[r].bg}cc)` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <div className="grid h-full content-center gap-3">
                <p className="text-[15px] leading-relaxed text-slate">כל נקודה במפה היא מסלול. סמנו טיול ראשון — והמפה תתחיל להתמלא בכחול.</p>
                <Link href="/trails" className="btn btn-primary min-h-[46px] justify-self-start">
                  למסלולים
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* How backpacks are counted — explained once, here, instead of on every route */}
      <details className="group mt-8 card px-5 py-1">
        <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between text-[16px] font-semibold text-slate">
          איך מחושבות המוצ׳ילות
          <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="text-mute transition-transform duration-300 group-open:rotate-180"><path d="m6 9 6 6 6-6" /></svg>
        </summary>
        <div className="pb-4 text-[14.5px] leading-relaxed text-ink">
          <p>כל מסלול שווה מוצ׳ילות לפי המאמץ שבו:</p>
          <p className="mt-2 rounded-2xl bg-sand px-4 py-3 text-[14px]">
            ק״מ × 5 + שעות הליכה × 6 + מטרים של עלייה ÷ 50
          </p>
          <p className="mt-2">ואז כפול רמת הקושי: קל ×1, בינוני ×1.15, קשה ×1.35, מאתגר ×1.55. מוצ׳ילות ניתנות רק בפעם הראשונה שמסמנים מסלול.</p>
        </div>
      </details>

      <p className="mt-6 mb-2 text-center">
        <Link href="/credits" className="text-[13px] font-semibold text-slate/60 underline underline-offset-4">
          קרדיטים לתמונות ולמפה
        </Link>
      </p>
    </div>
  );
}

function Pill({ v, l }: { v: string; l: string }) {
  return (
    <div className="rounded-[18px] bg-white/10 px-3 py-2.5 text-center shadow-[inset_0_0_0_1px_rgba(255,255,255,.12)]">
      <dd className="num text-[1.3rem] leading-none text-cream">{v}</dd>
      <dt className="mt-1 text-[12px] font-medium text-cream/65">{l}</dt>
    </div>
  );
}

/** Israel drawn only from the trails themselves: one dot per route, the ones you've walked in water blue. */
function CountryDots({ trails, walked, top }: { trails: import("@/lib/types").Trail[]; walked: Set<string>; top: Region | null }) {
  const lon0 = 34.2,
    lat1 = 33.38,
    k = Math.cos((31.5 * Math.PI) / 180),
    sc = 92 / (1.78 * k); // a true-proportion projection that fits the 100×280 frame
  const pts = trails
    .filter((t) => t.region !== "national")
    .map((t) => ({ t, a: t.start ?? t.center ?? null }))
    .filter((x): x is { t: import("@/lib/types").Trail; a: [number, number] } => !!x.a);
  const X = (lon: number) => 4 + (lon - lon0) * k * sc;
  const Y = (lat: number) => 10 + (lat1 - lat) * sc;
  return (
    <svg viewBox="0 0 100 280" className="h-[300px] w-[108px] shrink-0" aria-label="מפת המסלולים שלך" role="img">
      <rect x="0" y="0" width="100" height="280" rx="22" fill="#E3F1F0" />
      {pts
        .filter((x) => !walked.has(x.t.id))
        .map(({ t, a }) => (
          <circle key={t.id} cx={X(a[0])} cy={Y(a[1])} r="1.9" fill={top && t.region === top ? "#9DCFD0" : "#C9DCDB"} />
        ))}
      {pts
        .filter((x) => walked.has(x.t.id))
        .map(({ t, a }) => (
          <circle key={t.id} cx={X(a[0])} cy={Y(a[1])} r="4" fill="#7E906A" stroke="#fff" strokeWidth="1.5" />
        ))}
    </svg>
  );
}

function Avatar({ name, url }: { name: string; url: string | null }) {
  if (url)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover" />;
  return (
    <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full tile-sky font-display text-[1.5rem] text-slate" aria-hidden="true">
      {name.trim().charAt(0) || "מ"}
    </span>
  );
}
