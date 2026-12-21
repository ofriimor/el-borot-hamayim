"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { Backpack } from "@/components/brand";
import { Avatar } from "@/components/SocialBits";
import { computeAchievements } from "@/lib/achievements";
import { useProgress, useTrailData } from "@/lib/data";
import {
  acceptFriend,
  createRoom,
  friendCards,
  joinRoom,
  myRooms,
  removeFriend,
  requestFriend,
  saveProfile,
  authErrorText,
  signIn,
  signUp,
  signOut,
  socialConfigured,
  syncStats,
  useAsync,
  useSession,
  type Visibility,
} from "@/lib/social";
import { useAppState } from "@/lib/store";

export default function SocialPage() {
  return (
    <Suspense>
      <Social />
    </Suspense>
  );
}

function Social() {
  const s = useSession();
  return (
    <div className="max-w-2xl mx-auto px-[var(--page-x)] lg:px-8">
      <header className="pt-[calc(var(--safe-top)+1.25rem)] lg:pt-8 pb-2">
        <Link href="/profile" className="text-[14px] font-bold text-mute min-h-[44px] inline-flex items-center">
          הדרכון
        </Link>
        <h1 className="text-[2.2rem] leading-none text-slate">חברים וחדרים</h1>
      </header>
      {!socialConfigured ? (
        <p className="mt-6 text-mute">החלק החברתי עוד לא מחובר בסביבה הזו.</p>
      ) : s.loading ? (
        <div className="mt-6 skeleton h-40 rounded-[22px]" />
      ) : !s.user ? (
        <SignIn />
      ) : (
        <SignedIn />
      )}
    </div>
  );
}

function SignIn() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "confirm">("idle");
  const [err, setErr] = useState<string | null>(null);
  return (
    <section className="mt-6 overflow-hidden rounded-[30px] tile-sky p-6">
      <div className="flex items-center gap-3">
        <Backpack size={54} />
        <div>
          <h2 className="text-[1.45rem] leading-tight text-slate">הדרכון שלך, עם חברים</h2>
          <p className="mt-1 text-[14px] leading-snug text-slate/70">חברים, חדרים לקבוצת טיולים והתקדמות משותפת. הפרופיל פרטי עד שתבחרו אחרת.</p>
        </div>
      </div>

      <div role="tablist" className="relative mt-5 grid grid-cols-2 rounded-full bg-white/50 p-1">
        <span aria-hidden="true" className="absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-full bg-white shadow-sm transition-[inset-inline-start] duration-300" style={{ insetInlineStart: mode === "in" ? 4 : "50%" }} />
        {(
          [
            ["in", "התחברות"],
            ["up", "הרשמה"],
          ] as const
        ).map(([v, l]) => (
          <button key={v} role="tab" aria-selected={mode === v} type="button" className={`relative min-h-[42px] rounded-full text-[14.5px] font-semibold ${mode === v ? "text-slate" : "text-slate/55"}`} onClick={() => (setMode(v), setErr(null))}>
            {l}
          </button>
        ))}
      </div>

      {state === "confirm" ? (
        <p className="mt-5 rounded-2xl bg-white/70 px-4 py-3 text-[15px] text-slate">נשלח מייל אימות ל־{email}. אחרי האישור חזרו לכאן והתחברו עם הסיסמה.</p>
      ) : (
        <form
          className="mt-4 grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setErr(null);
            setState("busy");
            try {
              if (mode === "up") setState((await signUp(name, email, password)) === "confirm" ? "confirm" : "idle");
              else {
                await signIn(email, password);
                setState("idle");
              }
            } catch (x) {
              setErr(authErrorText(x));
              setState("idle");
            }
          }}
        >
          {mode === "up" && (
            <>
              <label className="sr-only" htmlFor="name">
                שם
              </label>
              <input id="name" required maxLength={40} autoComplete="nickname" className="field" placeholder="איך לקרוא לך" value={name} onChange={(e) => setName(e.target.value)} />
            </>
          )}
          <label className="sr-only" htmlFor="email">
            אימייל
          </label>
          <input id="email" type="email" required autoComplete="email" dir="ltr" className="field text-start" placeholder="אימייל" value={email} onChange={(e) => setEmail(e.target.value)} />
          <label className="sr-only" htmlFor="password">
            סיסמה
          </label>
          <input id="password" type="password" required minLength={8} autoComplete={mode === "up" ? "new-password" : "current-password"} dir="ltr" className="field text-start" placeholder={mode === "up" ? "סיסמה (8 תווים לפחות)" : "סיסמה"} value={password} onChange={(e) => setPassword(e.target.value)} />
          <button className="btn btn-primary min-h-[52px]" disabled={state === "busy"}>
            {state === "busy" ? "רגע…" : mode === "up" ? "יצירת חשבון" : "כניסה"}
          </button>
          {err && (
            <p className="text-[14px] font-medium text-danger" role="alert">
              {err}
            </p>
          )}
        </form>
      )}
    </section>
  );
}

function SignedIn() {
  const s = useSession();
  const sp = useSearchParams();
  const router = useRouter();
  const { data } = useTrailData();
  const { activities } = useAppState();
  const trails = useMemo(() => data?.trails ?? [], [data]);
  const p = useProgress(trails, activities);

  // Publish aggregate numbers only (backpacks, counts, km, achievement ids).
  useEffect(() => {
    if (!trails.length) return;
    const ach = computeAchievements(trails, activities, p).filter((a) => a.earned).map((a) => a.id);
    syncStats({ total_points: p.totalPoints, trails_done: p.completedTrails.length, segments_done: p.completedSegments.size, km: +p.completedKm.toFixed(1), achievements: ach }).catch(() => {});
  }, [trails, activities, p]);

  // Invitation links: /social?add=<handle> · /social?join=<CODE>
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    const add = sp.get("add"),
      join = sp.get("join");
    if (add)
      requestFriend(add).then((r) => setNotice(r === "sent" ? "בקשת החברות נשלחה." : r === "exists" ? "כבר יש ביניכם בקשה או חברות." : r === "self" ? "זה הקישור שלכם." : "לא נמצא משתמש עם הקישור הזה."));
    if (join)
      joinRoom(join)
        .then((id) => router.replace(`/social/room/${id}`))
        .catch(() => setNotice("לא מצאנו חדר עם הקוד הזה."));
  }, [sp, router]);

  return (
    <div className="mt-5 grid gap-8">
      {notice && <p className="rounded-2xl bg-spring/45 px-4 py-3 text-[15px] text-slate" role="status">{notice}</p>}
      <ProfileEditor />
      <Friends onNotice={setNotice} />
      <Rooms />
      <button className="justify-self-start min-h-[44px] text-[14px] font-bold text-mute" onClick={() => signOut()}>
        התנתקות ({s.user?.email})
      </button>
    </div>
  );
}

const VIS: { v: Visibility; l: string; d: string }[] = [
  { v: "private", l: "פרטי", d: "רק אני" },
  { v: "friends", l: "חברים", d: "חברים ושותפים לחדר" },
  { v: "public", l: "ציבורי", d: "כל מי שמחובר ויש לו את הקישור" },
];

function ProfileEditor() {
  const { profile } = useSession();
  const [name, setName] = useState(profile?.display_name ?? "");
  const [handle, setHandle] = useState(profile?.handle ?? "");
  const [vis, setVis] = useState<Visibility>(profile?.visibility ?? "private");
  const [acts, setActs] = useState(profile?.show_activities ?? false);
  const [msg, setMsg] = useState<string | null>(null);
  const link = profile?.handle ? `${typeof location !== "undefined" ? location.origin : ""}/social?add=${profile.handle}` : null;
  return (
    <section aria-labelledby="pr-h" className="rounded-[24px] bg-white p-5 shadow-[inset_0_0_0_1px_rgba(41,62,67,.07)]">
      <h2 id="pr-h" className="text-[1.35rem] text-slate">
        הפרופיל שלי
      </h2>
      <div className="mt-4 grid gap-4">
        <div>
          <label className="label" htmlFor="dn">
            שם תצוגה
          </label>
          <input id="dn" className="field" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="hd">
            כינוי לקישור (אותיות באנגלית, ספרות ו־_)
          </label>
          <input id="hd" className="field text-start" dir="ltr" maxLength={24} value={handle} onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))} />
        </div>
        <fieldset>
          <legend className="label">מי רואה את הדרכון שלי</legend>
          <div className="grid gap-2">
            {VIS.map((o) => (
              <label key={o.v} className={`flex items-center gap-3 rounded-2xl px-4 min-h-[52px] cursor-pointer ${vis === o.v ? "bg-slate text-paper" : "bg-sand text-slate"}`}>
                <input type="radio" name="vis" className="sr-only" checked={vis === o.v} onChange={() => setVis(o.v)} />
                <span className="font-bold">{o.l}</span>
                <span className={`text-[13px] ${vis === o.v ? "text-paper/75" : "text-mute"}`}>{o.d}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="flex items-center justify-between gap-3 min-h-[44px]">
          <span className="text-[15px] text-ink">להציג טיולים ששיתפתי</span>
          <input type="checkbox" className="h-6 w-6 accent-[#D34C5B]" checked={acts} onChange={(e) => setActs(e.target.checked)} />
        </label>
        <button
          className="btn btn-primary min-h-[48px]"
          onClick={async () => {
            setMsg(null);
            if (handle && handle.length < 3) return setMsg("הכינוי צריך לפחות 3 תווים.");
            try {
              await saveProfile({ display_name: name.trim(), handle: handle || null, visibility: vis, show_activities: acts });
              setMsg("נשמר.");
            } catch (e) {
              setMsg(String((e as { code?: string }).code) === "23505" ? "הכינוי תפוס — נסו אחר." : "השמירה נכשלה.");
            }
          }}
        >
          שמירה
        </button>
        {msg && <p className="text-[14px] text-mute" role="status">{msg}</p>}
        {link && (
          <div className="rounded-2xl bg-sand px-4 py-3">
            <div className="text-[13px] font-bold text-mute">קישור להזמנת חברים</div>
            <div className="mt-1 flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-[13px] text-slate" dir="ltr">
                {link}
              </span>
              <button
                className="shrink-0 rounded-full bg-white px-3.5 min-h-[40px] text-[13px] font-bold text-slate"
                onClick={() => (navigator.share ? navigator.share({ title: "אל בורות המים", url: link }).catch(() => {}) : navigator.clipboard.writeText(link))}
              >
                שיתוף
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}



function Friends({ onNotice }: { onNotice: (m: string) => void }) {
  const q = useAsync(friendCards, []);
  const [handle, setHandle] = useState("");
  const list = q.data ?? [];
  const incoming = list.filter((f) => f.status === "pending" && f.incoming);
  const friends = list.filter((f) => f.status === "accepted");
  const outgoing = list.filter((f) => f.status === "pending" && !f.incoming);
  return (
    <section aria-labelledby="fr-h">
      <h2 id="fr-h" className="text-[1.35rem] text-slate">
        חברים
      </h2>
      <form
        className="mt-3 flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!handle.trim()) return;
          const r = await requestFriend(handle).catch(() => "error" as const);
          onNotice(r === "sent" ? "בקשת החברות נשלחה." : r === "exists" ? "כבר יש ביניכם בקשה או חברות." : r === "self" ? "זה הכינוי שלכם." : r === "not-found" ? "לא נמצא משתמש עם הכינוי הזה." : "השליחה נכשלה.");
          setHandle("");
          q.reload();
        }}
      >
        <label className="sr-only" htmlFor="fh">
          כינוי של חבר/ה
        </label>
        <input id="fh" className="field flex-1 text-start" dir="ltr" placeholder="@כינוי" value={handle} onChange={(e) => setHandle(e.target.value)} />
        <button className="btn btn-accent shrink-0">הוספה</button>
      </form>
      {q.loading && <div className="mt-3 skeleton h-16 rounded-2xl" />}
      {q.error && <p className="mt-3 text-danger text-[14px]">טעינת החברים נכשלה.</p>}
      <ul className="mt-3 grid gap-2">
        {incoming.map((f) => (
          <li key={f.friendship_id} className="flex items-center gap-3 rounded-[18px] bg-spring/35 px-3.5 py-2.5">
            <Avatar name={f.display_name} url={f.avatar_url} />
            <span className="min-w-0 flex-1 truncate font-bold text-slate">{f.display_name || "מטייל/ת"} רוצה להתחבר</span>
            <button className="rounded-full bg-slate px-3.5 min-h-[40px] text-[13px] font-bold text-paper" onClick={() => acceptFriend(f.friendship_id).then(q.reload)}>
              אישור
            </button>
            <button className="rounded-full px-3 min-h-[40px] text-[13px] font-bold text-mute" onClick={() => removeFriend(f.friendship_id).then(q.reload)}>
              דחייה
            </button>
          </li>
        ))}
        {friends.map((f) => (
          <li key={f.friendship_id} className="flex items-center gap-3 rounded-[18px] bg-white px-3.5 py-2.5 shadow-[inset_0_0_0_1px_rgba(41,62,67,.06)]">
            <Avatar name={f.display_name} url={f.avatar_url} />
            <Link href={`/social/p/${f.other}`} className="min-w-0 flex-1 truncate font-bold text-slate min-h-[44px] flex items-center">
              {f.display_name || "מטייל/ת"}
            </Link>
            <button className="rounded-full px-3 min-h-[40px] text-[13px] font-bold text-mute" onClick={() => confirm("להסיר מהחברים?") && removeFriend(f.friendship_id).then(q.reload)}>
              הסרה
            </button>
          </li>
        ))}
        {outgoing.map((f) => (
          <li key={f.friendship_id} className="flex items-center gap-3 rounded-[18px] bg-sand px-3.5 py-2.5">
            <Avatar name={f.display_name} url={f.avatar_url} />
            <span className="min-w-0 flex-1 truncate text-slate">{f.display_name || "מטייל/ת"} · ממתין לאישור</span>
            <button className="rounded-full px-3 min-h-[40px] text-[13px] font-bold text-mute" onClick={() => removeFriend(f.friendship_id).then(q.reload)}>
              ביטול
            </button>
          </li>
        ))}
        {!q.loading && !list.length && <li className="text-[14px] text-mute">עוד אין חברים. שלחו את הקישור שלכם או הוסיפו לפי כינוי.</li>}
      </ul>
    </section>
  );
}

function Rooms() {
  const q = useAsync(myRooms, []);
  const router = useRouter();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  return (
    <section aria-labelledby="rm-h">
      <h2 id="rm-h" className="text-[1.35rem] text-slate">
        חדרים משותפים
      </h2>
      <p className="mt-1 text-[14px] text-mute">קבוצת טיולים, טיול משותף או אתגר — כל חברי החדר רואים את ההתקדמות של כולם.</p>
      <ul className="mt-3 grid gap-2">
        {(q.data ?? []).map((r) => (
          <li key={r.id}>
            <Link href={`/social/room/${r.id}`} className="card flex items-center gap-3 px-4 min-h-[64px] text-slate">
              <Backpack size={30} tone="water" />
              <span className="flex-1 font-display text-[1.1rem]">{r.name}</span>
              <span className="num text-[13px] text-mute" dir="ltr">
                {r.code}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <form
          className="flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim()) return;
            try {
              const r = await createRoom(name);
              router.push(`/social/room/${r.id}`);
            } catch {
              setErr("יצירת החדר נכשלה.");
            }
          }}
        >
          <label className="sr-only" htmlFor="rn">
            שם החדר
          </label>
          <input id="rn" className="field flex-1" placeholder="שם לחדר חדש" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn btn-primary shrink-0">יצירה</button>
        </form>
        <form
          className="flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const id = await joinRoom(code);
              router.push(`/social/room/${id}`);
            } catch {
              setErr("לא מצאנו חדר עם הקוד הזה.");
            }
          }}
        >
          <label className="sr-only" htmlFor="rc">
            קוד חדר
          </label>
          <input id="rc" className="field flex-1 text-start" dir="ltr" placeholder="קוד חדר" maxLength={8} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          <button className="btn btn-quiet bg-white shrink-0">הצטרפות</button>
        </form>
      </div>
      {err && <p className="mt-2 text-[14px] text-danger">{err}</p>}
    </section>
  );
}
