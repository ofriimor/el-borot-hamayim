"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Backpack } from "@/components/brand";
import { ActivityList, Avatar } from "@/components/SocialBits";
import { ACH_TONE } from "@/components/AchievementToast";
import { getProfileWithStats, useAsync, useSession } from "@/lib/social";

const ACH_NAME: Record<string, string> = {
  first: "הצעד הראשון", km10: "עשרה קילומטרים ראשונים", p100: "מאה מוצ׳ילות", trail1: "שביל שהושלם", km100: "מאה קילומטרים בארץ", p500: "חמש מאות מוצ׳ילות",
  carmel: "חוקרי הכרמל", "north-south": "מהחרמון ועד המדבר", golan: "מגלי הגולן", regions: "בכל אזורי הארץ", p1000: "אלף מוצ׳ילות", km500: "חמש מאות קילומטרים",
};

/** A friend's passport — only what their privacy setting allows (enforced on the server). */
export default function FriendProfile() {
  const { id } = useParams<{ id: string }>();
  const s = useSession();
  const q = useAsync(() => (s.user ? getProfileWithStats(id) : Promise.resolve(null)), [id, s.user?.id]);
  const d = q.data;
  return (
    <div className="max-w-2xl mx-auto">
      <header className="bg-slate text-paper px-[var(--page-x)] pt-[calc(var(--safe-top)+1.25rem)] lg:pt-8 pb-7 lg:rounded-b-[28px]">
        <Link href="/social" className="text-[14px] font-bold text-paper/70 min-h-[44px] inline-flex items-center">
          חברים
        </Link>
        {q.loading ? (
          <div className="mt-2 h-14 w-48 rounded-xl bg-paper/10" />
        ) : !d ? (
          <p className="mt-2 text-paper/85">הדרכון הזה פרטי.</p>
        ) : (
          <>
            <div className="mt-2 flex items-center gap-3.5">
              <Avatar name={d.profile.display_name} url={d.profile.avatar_url} size={60} />
              <h1 className="text-[2rem] leading-tight">{d.profile.display_name || "מטייל/ת"}</h1>
            </div>
            {d.stats && (
              <dl className="mt-5 grid grid-cols-3 gap-3">
                <div>
                  <dd className="flex items-center gap-1.5">
                    <Backpack size={26} />
                    <span className="num text-[1.6rem] leading-none">{d.stats.total_points.toLocaleString("he-IL")}</span>
                  </dd>
                  <dt className="text-[12px] text-paper/70 mt-1">מוצ׳ילות</dt>
                </div>
                <div>
                  <dd className="num text-[1.6rem] leading-none">{d.stats.trails_done}</dd>
                  <dt className="text-[12px] text-paper/70 mt-1">מסלולים</dt>
                </div>
                <div>
                  <dd className="num text-[1.6rem] leading-none">{Math.round(Number(d.stats.km))}</dd>
                  <dt className="text-[12px] text-paper/70 mt-1">ק״מ</dt>
                </div>
              </dl>
            )}
          </>
        )}
      </header>
      {d && (
        <div className="px-[var(--page-x)] lg:px-8">
          {!!d.stats?.achievements?.length && (
            <section className="mt-6">
              <h2 className="text-[1.3rem] text-slate">הישגים</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {d.stats.achievements.map((a) => (
                  <li key={a} className="flex items-center gap-1.5 rounded-full bg-white ps-1.5 pe-3.5 py-1 shadow-[inset_0_0_0_1px_rgba(41,62,67,.07)]">
                    <Backpack size={24} tone={ACH_TONE[a] ?? "red"} />
                    <span className="text-[13px] font-bold text-slate">{ACH_NAME[a] ?? a}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="mt-8">
            <h2 className="text-[1.3rem] text-slate">טיולים ששותפו</h2>
            <div className="mt-3">
              <ActivityList items={d.activities} />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
