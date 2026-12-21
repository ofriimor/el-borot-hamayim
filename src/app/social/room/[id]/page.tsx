"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Backpack } from "@/components/brand";
import { ActivityList, Avatar, StatLine } from "@/components/SocialBits";
import { deleteRoom, leaveRoom, roomDetails, socialConfigured, useAsync, useSession } from "@/lib/social";

/** A shared room: members, their backpacks and trails, the group total and shared hikes. Friendly, not a leaderboard. */
export default function RoomPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const s = useSession();
  const q = useAsync(() => (s.user ? roomDetails(id) : Promise.resolve(null)), [id, s.user?.id]);
  if (!socialConfigured || (!s.loading && !s.user))
    return (
      <div className="max-w-2xl mx-auto px-[var(--page-x)] pt-[calc(var(--safe-top)+2rem)]">
        <p className="text-mute">כדי לראות חדר צריך להתחבר.</p>
        <Link className="btn btn-accent mt-4" href="/social">
          התחברות
        </Link>
      </div>
    );
  const d = q.data;
  const total = d ? d.members.reduce((a, m) => a + (m.stats?.total_points ?? 0), 0) : 0;
  const km = d ? d.members.reduce((a, m) => a + Number(m.stats?.km ?? 0), 0) : 0;
  const isOwner = d && s.user && d.room.owner === s.user.id;
  const invite = d ? `${location.origin}/social?join=${d.room.code}` : "";
  return (
    <div className="max-w-2xl mx-auto">
      <header className="tile-sky text-slate rounded-b-[32px] px-[var(--page-x)] pt-[calc(var(--safe-top)+1.25rem)] lg:pt-8 pb-6 lg:rounded-b-[28px]">
        <Link href="/social" className="text-[14px] font-bold text-slate/65 min-h-[44px] inline-flex items-center">
          חברים וחדרים
        </Link>
        {q.loading ? (
          <div className="mt-2 h-10 w-40 rounded-xl bg-white/60" />
        ) : !d ? (
          <p className="mt-2">החדר לא נמצא, או שאינכם חברים בו.</p>
        ) : (
          <>
            <h1 className="text-[2.2rem] leading-tight">{d.room.name}</h1>
            <div className="mt-4 flex items-center gap-4">
              <Backpack size={46} tone="water" />
              <div>
                <div className="num text-[2rem] leading-none">{total.toLocaleString("he-IL")}</div>
                <div className="text-[12px] font-bold text-slate/65">מוצ׳ילות של כל החדר · {Math.round(km)} ק״מ</div>
              </div>
            </div>
            <div className="mt-5 flex items-center gap-2 rounded-2xl bg-white/60 px-4 py-2.5">
              <span className="text-[13px] text-slate/70">קוד הזמנה</span>
              <span className="num flex-1 text-[1.15rem] tracking-widest" dir="ltr">
                {d.room.code}
              </span>
              <button
                className="rounded-full bg-paper px-3.5 min-h-[40px] text-[13px] font-bold text-slate"
                onClick={() => (navigator.share ? navigator.share({ title: d.room.name, url: invite }).catch(() => {}) : navigator.clipboard.writeText(invite))}
              >
                הזמנה
              </button>
            </div>
          </>
        )}
      </header>

      {d && (
        <div className="px-[var(--page-x)] lg:px-8">
          <section className="mt-6">
            <h2 className="text-[1.3rem] text-slate">חברי החדר ({d.members.length})</h2>
            <ul className="mt-3 grid gap-2">
              {[...d.members]
                .sort((a, b) => (b.stats?.total_points ?? -1) - (a.stats?.total_points ?? -1))
                .map((m) => (
                  <li key={m.user_id} className="flex items-center gap-3 rounded-[18px] bg-white px-3.5 py-2.5 shadow-[inset_0_0_0_1px_rgba(41,62,67,.06)]">
                    <Avatar name={m.profile?.display_name || "?"} url={m.profile?.avatar_url ?? null} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-bold text-slate">
                        {m.profile?.display_name || (m.profile ? "מטייל/ת" : "פרופיל פרטי")}
                        {m.user_id === s.user?.id && <span className="text-mute font-normal"> · אני</span>}
                      </div>
                      <StatLine s={m.stats} />
                    </div>
                    {m.stats && (
                      <span className="flex items-center gap-1">
                        <span className="num text-[15px] text-slate">{m.stats.total_points.toLocaleString("he-IL")}</span>
                        <Backpack size={22} />
                      </span>
                    )}
                  </li>
                ))}
            </ul>
            <p className="mt-2 text-[12px] text-mute">חברים שהפרופיל שלהם פרטי מופיעים בלי נתונים. כדי שחברי החדר יראו אתכם, בחרו ״חברים״ בהגדרות הפרופיל.</p>
          </section>

          <section className="mt-8">
            <h2 className="text-[1.3rem] text-slate">טיולים אחרונים</h2>
            <div className="mt-3">
              <ActivityList items={d.activities} />
            </div>
          </section>

          <div className="mt-8 flex gap-3">
            {isOwner ? (
              <button className="min-h-[44px] text-[14px] font-bold text-danger" onClick={() => confirm("למחוק את החדר לכולם?") && deleteRoom(d.room.id).then(() => router.push("/social"))}>
                מחיקת החדר
              </button>
            ) : (
              <button className="min-h-[44px] text-[14px] font-bold text-mute" onClick={() => confirm("לצאת מהחדר?") && leaveRoom(d.room.id).then(() => router.push("/social"))}>
                יציאה מהחדר
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
