"use client";
import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import Badge from "@/components/Badge";
import { Avatar, RegionBars } from "@/components/SocialBits";
import { Backpack } from "@/components/brand";
import { openStages } from "@/lib/achievements";
import { useProgress, useTrailData } from "@/lib/data";
import { formatKm } from "@/lib/geo";
import { heDate } from "@/lib/shareCard";
import { friendCards, keptFriends, useSession, type FriendCard } from "@/lib/social";
import { regionTotals } from "@/lib/sync";
import InstallRow from "@/components/InstallRow";
import AvatarPicker from "@/components/AvatarPicker";
import CountryDots from "@/components/CountryDots";
import StampPage from "@/components/StampPage";
import { stampsOf } from "@/lib/stamps";
import { useAppState } from "@/lib/store";

/** The passport: what you've collected, six achievements at a time, and where in the country you walk. */
export default function ProfilePage() {
  const { data } = useTrailData();
  const { activities } = useAppState();
  const trails = useMemo(() => data?.trails ?? [], [data]);
  const p = useProgress(trails, activities);
  const achievements = useMemo(() => openStages(trails, p).at(-1)!, [trails, p]);
  const session = useSession();
  const name = session.profile?.display_name || "הדרכון שלי";

  const regions = useMemo(() => regionTotals(trails, p), [trails, p]);
  const stamps = useMemo(() => stampsOf(trails, p), [trails, p]);
  const routesDone = [...p.byTrail.values()].filter((b) => b.done > 0).length;
  const earned = achievements.filter((a) => a.earned).length;

  return (
    <div className="mx-auto max-w-3xl px-[var(--page-x)] lg:max-w-6xl lg:px-8 pt-[calc(var(--safe-top)+1.25rem)] lg:pt-8">
      <header className="flex items-center gap-3">
        <AvatarPicker userId={session.user?.id} url={session.profile?.avatar_url ?? null} />
        <div className="min-w-0 flex-1">
          <h1 className="text-[2rem] leading-none text-slate">הדרכון</h1>
          <p className="mt-1 truncate text-[14px] text-mute">{name}</p>
        </div>
        <Link href="/social" className="shrink-0 rounded-full bg-white px-4 min-h-[44px] inline-flex items-center text-[14px] font-semibold text-slate shadow-[0_1px_2px_rgba(37,60,64,.06),inset_0_0_0_1px_rgba(37,60,64,.08)]">
          {session.user ? "מוצ׳ילרים" : "התחברות"}
        </Link>
      </header>

      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-10">
      <div className="min-w-0 lg:col-start-1 lg:row-start-1">
      {/* What you've collected */}
      <section aria-label="סיכום" className="relative mt-5 overflow-hidden rounded-[32px] tile-deep p-5">
        <svg aria-hidden="true" viewBox="0 0 400 120" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-24 w-full">
          <path d="M0 80 C60 50 110 95 170 70 S280 40 400 72 V120 H0Z" fill="#C6E3F1" opacity=".12" />
          <path d="M0 100 C80 80 140 112 220 92 S330 80 400 98 V120 H0Z" fill="#C6E3F1" opacity=".16" />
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

      <FriendsRow />
      </div>

      <StampPage stamps={stamps} className="mt-9 min-w-0 lg:order-last lg:col-span-2 lg:mt-4" />

      {/* Achievements — always six pictures. Finishing them brings six new ones, with no word about how many there are */}
      <section className="mt-8 min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-5" aria-labelledby="ach-h">
        <div className="flex items-baseline justify-between">
          <h2 id="ach-h" className="text-[1.45rem] text-slate">
            הישגים
          </h2>
          <span className="text-[13px] text-mute">
            <span className="num">{earned}</span> מתוך {achievements.length}
          </span>
        </div>
        <ul key={achievements[0].id} className="mt-4 grid grid-cols-3 gap-x-3 gap-y-6 rise sm:grid-cols-6 lg:grid-cols-3">
          {achievements.map((a) => (
            <li key={a.id} className="flex flex-col items-center text-center" title={a.requirement}>
              <Badge a={a} size={92} />
              <div className={`mt-2.5 text-[14px] font-bold leading-tight ${a.earned ? "text-slate" : "text-mute"}`}>{a.title}</div>
              <div className="mt-0.5 text-[12px] text-mute">{a.earned ? (a.date ? heDate(a.date) : "הושג") : a.target > 1 ? `${Math.min(a.current, a.target).toLocaleString("he-IL")}/${a.target.toLocaleString("he-IL")}` : a.requirement}</div>
            </li>
          ))}
        </ul>
      </section>

      {/* Where you walk */}
      <section className="mt-9 mb-4 min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-2 lg:mt-8" aria-labelledby="where-h">
        <h2 id="where-h" className="text-[1.45rem] text-slate">
          איפה טיילתם
        </h2>
        <div className="mt-3 flex gap-5 rounded-[28px] tile-deep p-5">
          <CountryDots trails={trails} segments={p.completedSegments} walked={new Set([...p.byTrail.entries()].filter(([, b]) => b.done > 0).map(([id]) => id))} />
          <div className="min-w-0 flex-1 py-1">
            {regions.length ? (
              <RegionBars regions={regions} />
            ) : (
              <div className="grid h-full content-center gap-4">
                <p className="text-[15.5px] leading-relaxed text-cream/90">כל נקודה היא מסלול. סמנו טיול ראשון והמפה תתחיל להידלק.</p>
                <Link href="/trails" className="btn btn-primary min-h-[46px] justify-self-start">
                  למסלולים
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="min-w-0 lg:col-start-2 lg:row-start-3">
      <InstallRow />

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
          <p className="mt-2">ואז כפול רמת הקושי: קל ×1, בינוני ×1.15, קשה ×1.35, למיטיבי לכת ×1.55. מוצ׳ילות ניתנות רק בפעם הראשונה שמסמנים מסלול.</p>
          <p className="mt-4 text-[13px] text-mute">
            נתוני המסלולים מ־OpenStreetMap, הגבהים ממודל גובה לווייני.
          </p>
        </div>
      </details>
      <nav aria-label="מידע על האתר" className="mt-4 flex flex-wrap justify-center gap-x-4 text-[13px] text-mute">
        {ABOUT.map(([href, l]) => (
          <Link key={href} href={href} className="inline-flex min-h-[44px] items-center">
            {l}
          </Link>
        ))}
      </nav>
      </div>
      </div>

    </div>
  );
}

const ABOUT: [string, string][] = [
  ["/terms", "תנאי שימוש"],
  ["/privacy", "פרטיות"],
  ["/accessibility", "נגישות"],
  ["/credits", "קרדיטים"],
  ["/contact", "יצירת קשר"],
];

function Pill({ v, l }: { v: string; l: string }) {
  return (
    <div className="rounded-[18px] bg-white/10 px-3 py-3 text-center shadow-[inset_0_0_0_1px_rgba(255,255,255,.12)]">
      <dd className="num text-[1.4rem] leading-none text-cream">{v}</dd>
      <dt className="mt-1.5 text-[12.5px] text-cream/75">{l}</dt>
    </div>
  );
}

/** Friends right under your numbers, each with their backpacks; or an invitation when there are none yet. */
function FriendsRow() {
  const session = useSession();
  const [all, setAll] = useState<FriendCard[] | null>(null);
  const id = session.user?.id;
  // What was here last time is drawn with the page itself; the fresh answer quietly takes its place.
  useLayoutEffect(() => setAll(keptFriends()), []);
  useEffect(() => {
    if (session.loading) return;
    if (!id) return setAll([]);
    let alive = true;
    friendCards()
      .then((x) => alive && setAll(x))
      .catch(() => alive && setAll((x) => x ?? []));
    return () => void (alive = false);
  }, [id, session.loading]);
  if (all === null) return <div className="mt-3 h-[76px] rounded-[24px] bg-cream" aria-hidden="true" />;
  const friends = all.filter((f) => f.status === "accepted");
  const asks = all.filter((f) => f.status === "pending" && f.incoming).length;
  const Arrow = <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>;
  return (
    <section className="mt-3 grid gap-3" aria-label="מוצ׳ילרים">
      {asks > 0 && (
        <Link href="/social" className="flex min-h-[60px] items-center gap-3 rounded-[22px] bg-red px-5 text-white shadow-[0_12px_24px_-14px_rgba(211,76,91,.9)]">
          <span className="flex-1 text-[15.5px] font-bold">{asks === 1 ? "מוצ׳ילר/ית חדש/ה מחכה לאישור" : `${asks} מוצ׳ילרים מחכים לאישור`}</span>
          {Arrow}
        </Link>
      )}
      {!friends.length ? (
        <Link href="/social" className="flex min-h-[76px] items-center gap-3.5 rounded-[24px] bg-olive px-5 py-3 text-white shadow-[0_12px_24px_-16px_rgba(126,144,106,.9)]">
          <span className="min-w-0 flex-1">
            <span className="block text-[16.5px] font-bold">{session.user ? "הזמינו מוצ׳ילרים" : "התחברו"}</span>
            <span className="mt-0.5 block text-[13.5px] text-white">{session.user ? "וראו כמה מוצ׳ילות הם אספו" : "לשמור הכול ולראות כמה אספו המוצ׳ילרים שלכם"}</span>
          </span>
          {Arrow}
        </Link>
      ) : (
        <div className="rounded-[26px] bg-cream py-4">
          <div className="flex items-baseline justify-between px-5">
            <h2 className="text-[1.1rem] text-slate">מוצ׳ילרים</h2>
            <Link href="/social" className="-my-3 inline-flex min-h-[44px] items-center text-[13.5px] font-semibold text-red-ink">
              לכולם
            </Link>
          </div>
          <ul className="mt-2 flex gap-4 overflow-x-auto scroll-x px-5 pb-1">
            {friends.map((f) => (
              <li key={f.friendship_id} className="shrink-0">
                <Link href={`/social/p/${f.other}`} className="flex w-[72px] flex-col items-center">
                  <Avatar id={f.other} url={f.avatar_url} size={60} />
                  <span className="mt-1.5 w-full truncate text-center text-[13px] font-semibold text-slate">{f.display_name || "מוצ׳ילר/ית"}</span>
                  {f.total_points != null && (
                    <span className="flex items-center gap-0.5">
                      <span className="num text-[12.5px] text-mute">{f.total_points.toLocaleString("he-IL")}</span>
                      <Backpack size={15} />
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
