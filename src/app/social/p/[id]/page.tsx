"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import Badge from "@/components/Badge";
import { Backpack } from "@/components/brand";
import CountryDots from "@/components/CountryDots";
import { ActivityList, Avatar, RegionBars } from "@/components/SocialBits";
import { computeAchievements } from "@/lib/achievements";
import { computeProgress, useTrailData } from "@/lib/data";
import { formatKm } from "@/lib/geo";
import { friendCards, getProfileWithStats, removeFriend, useAsync, useSession } from "@/lib/social";
import { REGION_TONE } from "@/lib/regions";
import type { Region } from "@/lib/types";

/** A friend's passport, laid out like your own. Only what their privacy setting allows (enforced on the server). */
export default function FriendProfile() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const s = useSession();
  const { data } = useTrailData();
  const trails = useMemo(() => data?.trails ?? [], [data]);
  const q = useAsync(() => (s.user ? getProfileWithStats(id) : Promise.resolve(null)), [id, s.user?.id]);
  const link = useAsync(() => (s.user ? friendCards().then((l) => l.find((f) => f.other === id && f.status === "accepted") ?? null) : Promise.resolve(null)), [id, s.user?.id]);
  const [asking, setAsking] = useState(false);
  const d = q.data;
  const st = d?.stats;
  const regions = useMemo(
    () =>
      Object.entries(st?.regions ?? {})
        .filter(([r]) => r in REGION_TONE)
        .map(([r, v]) => ({ r: r as Region, routes: v!.routes, km: Number(v!.km) }))
        .sort((a, b) => b.routes - a.routes || b.km - a.km),
    [st],
  );
  const medals = useMemo(() => computeAchievements([], [], computeProgress([], [])).filter((a) => st?.achievements?.includes(a.id)).map((a) => ({ ...a, earned: true, progress: 1 })), [st]);
  const name = d?.profile.display_name || "מטייל/ת";

  return (
    <div className="mx-auto max-w-3xl px-[var(--page-x)] lg:px-8">
      <header className="flex items-center gap-3 pt-[calc(var(--safe-top)+1.25rem)] lg:pt-8">
        <Link href="/social" aria-label="חזרה לחברים" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-cream text-slate">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </Link>
        {d && (
          <>
            <Avatar name={name} url={d.profile.avatar_url} size={64} />
            <div className="min-w-0">
              <h1 className="truncate text-[1.9rem] leading-tight text-slate">{name}</h1>
              <p className="text-[14.5px] text-mute">הדרכון</p>
            </div>
          </>
        )}
      </header>

      {q.loading || s.loading ? (
        <div className="skeleton mt-5 h-64 rounded-[32px]" />
      ) : !s.user ? (
        <Note text="כדי לראות דרכון של חברים צריך להתחבר." href="/social" cta="התחברות" />
      ) : !d ? (
        <Note text="הדרכון הזה פרטי, או שעוד לא אישרתם חברות." href="/social" cta="לחברים" />
      ) : (
        <>
          {st ? (
            <section aria-label="סיכום" className="relative mt-5 overflow-hidden rounded-[32px] tile-deep p-5">
              <div className="flex items-center gap-4">
                <Backpack size={92} className="drop-shadow-[0_10px_14px_rgba(0,0,0,.35)]" />
                <div>
                  <div className="num text-[3rem] leading-none text-cream">{st.total_points.toLocaleString("he-IL")}</div>
                  <div className="mt-1 text-[15px] text-cream/80">מוצ׳ילות</div>
                </div>
              </div>
              <dl className="mt-5 grid grid-cols-3 gap-2">
                {[
                  [formatKm(Number(st.km), 0), "ק״מ"],
                  [String(st.trails_done), "מסלולים"],
                  [String(regions.length), "אזורים"],
                ].map(([v, l]) => (
                  <div key={l} className="flex flex-col-reverse rounded-[18px] bg-white/10 px-3 py-3 text-center">
                    <dt className="mt-1.5 text-[12.5px] text-cream/80">{l}</dt>
                    <dd className="num text-[1.4rem] leading-none text-cream">{v}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : (
            <Note text={`${name} עוד לא סימנ/ה טיולים.`} />
          )}

          {regions.length > 0 && (
            <section className="mt-9" aria-labelledby="w-h">
              <h2 id="w-h" className="text-[1.45rem] text-slate">
                איפה מטיילים
              </h2>
              <div className="mt-3 flex gap-5 rounded-[28px] tile-deep p-5">
                <CountryDots trails={trails} regions={new Set(regions.map((x) => x.r))} />
                <div className="min-w-0 flex-1 py-1">
                  <RegionBars regions={regions} />
                </div>
              </div>
            </section>
          )}

          {medals.length > 0 && (
            <section className="mt-9" aria-labelledby="m-h">
              <h2 id="m-h" className="text-[1.45rem] text-slate">
                הישגים
              </h2>
              <ul className="mt-4 grid grid-cols-3 gap-x-3 gap-y-6">
                {medals.map((a) => (
                  <li key={a.id} className="flex flex-col items-center text-center">
                    <Badge a={a} size={88} />
                    <div className="mt-2 text-[13.5px] font-semibold leading-tight text-slate">{a.title}</div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {d.activities.length > 0 && (
            <section className="mt-9" aria-labelledby="h-h">
              <h2 id="h-h" className="text-[1.45rem] text-slate">
                טיולים ששותפו
              </h2>
              <div className="mt-3">
                <ActivityList items={d.activities} />
              </div>
            </section>
          )}

          {link.data &&
            (asking ? (
              <div className="mt-10 rounded-[24px] bg-cream p-5" role="alertdialog" aria-label="הסרת חבר">
                <p className="text-[15.5px] font-semibold text-slate">להסיר את {name} מהחברים?</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button className="btn btn-primary min-h-[48px]" onClick={() => removeFriend(link.data!.friendship_id).then(() => router.replace("/social"))}>
                    הסרה
                  </button>
                  <button className="btn min-h-[48px] bg-white text-slate" onClick={() => setAsking(false)}>
                    ביטול
                  </button>
                </div>
              </div>
            ) : (
              <button className="mx-auto mt-10 block min-h-[44px] px-4 text-[14.5px] font-semibold text-mute" onClick={() => setAsking(true)}>
                הסרה מהחברים
              </button>
            ))}
        </>
      )}
    </div>
  );
}

function Note({ text, href, cta }: { text: string; href?: string; cta?: string }) {
  return (
    <div className="mt-5 rounded-[28px] tile-deep p-6">
      <p className="text-[17px] leading-relaxed text-cream">{text}</p>
      {href && (
        <Link href={href} className="btn btn-primary mt-4 min-h-[48px]">
          {cta}
        </Link>
      )}
    </div>
  );
}
