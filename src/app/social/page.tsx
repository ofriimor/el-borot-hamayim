"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import AuthCard, { AskName, NewPassword } from "@/components/AuthCard";
import AvatarPicker from "@/components/AvatarPicker";
import { Backpack } from "@/components/brand";
import PhoneForm from "@/components/PhoneForm";
import { Avatar } from "@/components/SocialBits";
import { heDate } from "@/lib/shareCard";
import { showPhone } from "@/lib/phone";
import { useProgress, useTrailData } from "@/lib/data";
import { formatKm } from "@/lib/geo";
import {
  acceptFriend,
  authMethods,
  createRoom,
  friendCards,
  joinRoom,
  myRooms,
  removeFriend,
  requestFriend,
  REQUEST_TEXT,
  saveProfile,
  signOut,
  addPasskey,
  cancelled,
  deleteAccount,
  myPasskeys,
  removePasskey,
  socialConfigured,
  useAsync,
  useSession,
  type FriendCard,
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
  const invited = !!useSearchParams().get("add");
  return (
    <div className="mx-auto max-w-2xl px-[var(--page-x)] lg:px-8">
      <header className="flex items-center gap-3 pt-[calc(var(--safe-top)+1.25rem)] lg:pt-8">
        <Link href="/profile" aria-label="חזרה לדרכון" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-cream text-slate">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </Link>
        <h1 className="text-[2.2rem] leading-none text-slate">המוצ׳ילרים</h1>
      </header>
      {!socialConfigured ? (
        <p className="mt-6 text-mute">החלק החברתי עוד לא מחובר בסביבה הזו.</p>
      ) : s.recovery && s.user ? (
        <NewPassword />
      ) : s.loading ? (
        <div className="skeleton mt-5 h-[380px] rounded-[34px]" />
      ) : !s.user ? (
        <AuthCard invited={invited} badLink={s.badLink} />
      ) : s.profile && !s.profile.display_name ? (
        <AskName />
      ) : (
        <SignedIn />
      )}
    </div>
  );
}

function SignedIn() {
  const s = useSession();
  const sp = useSearchParams();
  const router = useRouter();
  const friends = useAsync(friendCards, []);
  const [notice, setNotice] = useState<string | null>(null);

  // Invitation links: /social?add=<handle> · /social?join=<CODE>. Handled once, then dropped from the address.
  const add = sp.get("add"),
    join = sp.get("join");
  useEffect(() => {
    if (add) {
      requestFriend(add)
        .then((r) => (setNotice(REQUEST_TEXT[r]), friends.reload()))
        .catch(() => setNotice("הבקשה לא נשלחה. בדקו את החיבור ונסו שוב."))
        .finally(() => router.replace("/social"));
    }
    if (join)
      joinRoom(join)
        .then((id) => router.replace(`/social/room/${id}`))
        .catch(() => setNotice("לא מצאנו חדר עם הקוד הזה."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [add, join]);

  return (
    <div className="mt-5 grid gap-9">
      <div className="grid gap-3">
        <Me />
        {s.profile?.visibility === "private" && <Closed />}
        {notice && (
          <p className="rounded-[22px] bg-cream px-5 py-3.5 text-[15.5px] font-semibold text-slate" role="status">
            {notice}
          </p>
        )}
      </div>
      <Friends q={friends} onNotice={setNotice} />
      <Rooms />
      {s.profile && <Settings key={s.profile.id} />}
    </div>
  );
}

/** Your own card, with the one thing you usually come here to do: invite. */
function Me() {
  const { profile } = useSession();
  const { data } = useTrailData();
  const { activities } = useAppState();
  const trails = useMemo(() => data?.trails ?? [], [data]);
  const p = useProgress(trails, activities);
  const [copied, setCopied] = useState(false);
  async function invite() {
    const url = `${location.origin}/social?add=${profile!.handle}`;
    try {
      if (navigator.share) await navigator.share({ title: "אל בורות המים", text: "בואו לראות איפה טיילתי, ונשווה מוצ׳ילות", url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      }
    } catch {
      /* dismissed */
    }
  }
  return (
    <section aria-label="אני" className="rounded-[30px] tile-deep p-5">
      <div className="flex items-center gap-4">
        <AvatarPicker userId={profile?.id} url={profile?.avatar_url ?? null} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-[1.45rem] font-extrabold leading-tight text-cream">{profile?.display_name || "אני"}</div>
          <div className="mt-0.5 text-[14px] text-cream/80">
            <span className="num">{formatKm(p.completedKm, 0)}</span> ק״מ
          </div>
        </div>
        <span className="flex shrink-0 items-center gap-1.5">
          <span className="num text-[1.7rem] leading-none text-cream">{p.totalPoints.toLocaleString("he-IL")}</span>
          <Backpack size={34} />
        </span>
      </div>
      <button className="btn btn-primary mt-5 min-h-[54px] w-full text-[1.05rem]" onClick={invite} disabled={!profile?.handle}>
        {copied ? "הקישור הועתק" : "הזמנת מוצ׳ילרים"}
      </button>
    </section>
  );
}

function Friends({ q, onNotice }: { q: { data: FriendCard[] | null; error: string | null; loading: boolean; reload: () => void }; onNotice: (m: string) => void }) {
  const [handle, setHandle] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const list = q.data ?? [];
  const incoming = list.filter((f) => f.status === "pending" && f.incoming);
  const friends = list.filter((f) => f.status === "accepted");
  const outgoing = list.filter((f) => f.status === "pending" && !f.incoming);
  const act = (id: string, fn: () => Promise<void>) => {
    setBusy(id);
    fn()
      .then(q.reload)
      .catch(() => onNotice("הפעולה לא הצליחה. נסו שוב."))
      .finally(() => setBusy(null));
  };
  return (
    <section aria-labelledby="fr-h">
      <h2 id="fr-h" className="text-[1.5rem] text-slate">
        מי איתי
      </h2>
      {q.loading && !q.data && <div className="skeleton mt-3 h-[76px] rounded-[24px]" />}
      {q.error && (
        <p className="mt-3 text-[15px] text-danger" role="alert">
          לא הצלחנו לטעון את המוצ׳ילרים.{" "}
          <button className="font-bold underline underline-offset-4" onClick={q.reload}>
            ניסיון נוסף
          </button>
        </p>
      )}
      <ul className="mt-3 grid gap-2.5">
        {incoming.map((f) => (
          <li key={f.friendship_id} className="rounded-[24px] bg-olive p-4 text-white">
            <div className="flex items-center gap-3">
              <Avatar id={f.other} url={f.avatar_url} size={48} />
              <span className="min-w-0 flex-1 text-[16px] leading-snug">
                <b>{f.display_name || "מטייל/ת"}</b> רוצה להיות מוצ׳ילר/ית שלכם
              </span>
            </div>
            <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
              <button className="btn min-h-[46px] bg-cream text-slate" disabled={busy === f.friendship_id} onClick={() => act(f.friendship_id, () => acceptFriend(f.friendship_id))}>
                אישור
              </button>
              <button className="btn min-h-[46px] text-white" disabled={busy === f.friendship_id} onClick={() => act(f.friendship_id, () => removeFriend(f.friendship_id))}>
                לא עכשיו
              </button>
            </div>
          </li>
        ))}
        {friends.map((f) => (
          <li key={f.friendship_id}>
            <Link href={`/social/p/${f.other}`} className="flex min-h-[76px] items-center gap-3.5 rounded-[24px] bg-cream px-4 py-3 transition-transform active:scale-[.98]">
              <Avatar id={f.other} url={f.avatar_url} size={52} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] font-bold text-slate">{f.display_name || "מטייל/ת"}</span>
                <span className="block truncate text-[13.5px] text-mute">
                  {f.total_points == null ? "הדרכון פרטי" : `${formatKm(Number(f.km ?? 0), 0)} ק״מ · ${f.trails_done === 1 ? "מסלול אחד" : `${f.trails_done ?? 0} מסלולים`}`}
                </span>
              </span>
              {f.total_points != null && (
                <span className="flex shrink-0 items-center gap-1">
                  <span className="num text-[1.25rem] text-slate">{f.total_points.toLocaleString("he-IL")}</span>
                  <Backpack size={26} />
                </span>
              )}
            </Link>
          </li>
        ))}
        {outgoing.map((f) => (
          <li key={f.friendship_id} className="flex min-h-[68px] items-center gap-3.5 rounded-[24px] bg-white/45 px-4 py-2.5">
            <Avatar id={f.other} url={f.avatar_url} size={44} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[16px] font-bold text-slate">{f.display_name || "מטייל/ת"}</span>
              <span className="block text-[13.5px] text-mute">מחכה לאישור</span>
            </span>
            <button className="min-h-[44px] px-2 text-[14px] font-semibold text-red-ink" disabled={busy === f.friendship_id} onClick={() => act(f.friendship_id, () => removeFriend(f.friendship_id))}>
              ביטול
            </button>
          </li>
        ))}
      </ul>
      {!q.loading && !q.error && !list.length && <p className="text-[15.5px] leading-relaxed text-mute">שלחו קישור הזמנה. מי שיפתח אותו יופיע כאן עם המוצ׳ילות שלו.</p>}
      <form
        className="mt-3 flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!handle.trim()) return;
          setBusy("add");
          onNotice(await requestFriend(handle).then((r) => REQUEST_TEXT[r]).catch(() => "הבקשה לא נשלחה. בדקו את החיבור ונסו שוב."));
          setBusy(null);
          setHandle("");
          q.reload();
        }}
      >
        <input aria-label="כינוי של מוצ׳ילר/ית" className="field flex-1" dir={handle ? "ltr" : "rtl"} autoCapitalize="none" autoCorrect="off" placeholder="או לפי כינוי" value={handle} onChange={(e) => setHandle(e.target.value)} />
        <button className="btn btn-dark shrink-0" disabled={busy === "add"}>
          הוספה
        </button>
      </form>
    </section>
  );
}

const VIS: { v: Visibility; l: string; d: string }[] = [
  { v: "friends", l: "מוצ׳ילרים", d: "המוצ׳ילרים שלכם ומי שאיתכם בחדר" },
  { v: "public", l: "כולם", d: "כל מי שמחובר ויש לו קישור" },
  { v: "private", l: "רק אני", d: "אף אחד לא רואה" },
];

/** Friends see a closed door while the passport is private: say so, and open it in one tap. */
function Closed() {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function open() {
    setBusy(true);
    setFailed(false);
    try {
      await saveProfile({ visibility: "friends" });
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }
  return (
    <div className="rounded-[26px] bg-cream p-5">
      <p className="text-[1.1rem] font-bold text-slate">הדרכון שלכם סגור</p>
      <p className="mt-1 text-[15px] text-mute">המוצ׳ילרים שלכם לא רואים אותו כרגע.</p>
      <button className="btn btn-dark mt-4 min-h-[50px] w-full" onClick={open} disabled={busy}>
        {busy ? "פותחים…" : "פתיחה למוצ׳ילרים שלי"}
      </button>
      {failed && (
        <p className="mt-3 text-center text-[14.5px] font-semibold text-slate" role="alert">
          לא נשמר. בדקו את החיבור ונסו שוב.
        </p>
      )}
    </div>
  );
}

function Settings() {
  const { profile, user } = useSession();
  const [name, setName] = useState(profile?.display_name ?? "");
  const [handle, setHandle] = useState(profile?.handle ?? "");
  const [vis, setVis] = useState<Visibility>(profile?.visibility ?? "friends");
  const [acts, setActs] = useState(profile?.show_activities ?? true);
  useEffect(() => setVis(profile?.visibility ?? "friends"), [profile?.visibility]);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function save() {
    setMsg(null);
    if (!name.trim()) return setMsg("צריך שם, כדי שהמוצ׳ילרים יזהו אתכם.");
    if (handle.length < 3) return setMsg("הכינוי צריך לפחות 3 תווים.");
    setBusy(true);
    try {
      await saveProfile({ display_name: name.trim(), handle, visibility: vis, show_activities: acts });
      setMsg("נשמר");
    } catch (e) {
      setMsg((e as { code?: string }).code === "23505" ? "הכינוי תפוס. נסו אחר." : "השמירה נכשלה. נסו שוב.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="group rounded-[26px] bg-cream px-5">
      <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between text-[1.1rem] font-bold text-slate">
        הפרופיל והפרטיות שלי
        <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="transition-transform duration-300 group-open:rotate-180">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <div className="grid gap-4 pb-5">
        <div>
          <label className="label" htmlFor="dn">
            שם
          </label>
          <input id="dn" className="field !bg-white" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="hd">
            כינוי באנגלית
          </label>
          <input id="hd" className="field !bg-white text-start" dir="ltr" autoCapitalize="none" autoCorrect="off" maxLength={24} value={handle} onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))} />
        </div>
        <fieldset>
          <legend className="label">מי רואה את הדרכון שלי</legend>
          <div className="grid gap-2">
            {VIS.map((o) => (
              <label key={o.v} className={`flex min-h-[52px] cursor-pointer items-center gap-3 rounded-2xl px-4 focus-within:ring-2 focus-within:ring-olive ${vis === o.v ? "bg-slate text-cream" : "bg-white text-slate"}`}>
                <input type="radio" name="vis" className="sr-only" checked={vis === o.v} onChange={() => setVis(o.v)} />
                <span className="font-bold">{o.l}</span>
                <span className={`text-[13.5px] ${vis === o.v ? "text-cream/80" : "text-mute"}`}>{o.d}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="flex min-h-[44px] items-center justify-between gap-3">
          <span className="text-[15.5px] text-ink">להציג גם טיולים ששיתפתי</span>
          <input type="checkbox" className="h-6 w-6 accent-[#D34C5B]" checked={acts} onChange={(e) => setActs(e.target.checked)} />
        </label>
        <button className="btn btn-dark min-h-[50px]" onClick={save} disabled={busy}>
          {busy ? "שומר…" : "שמירה"}
        </button>
        {msg && (
          <p className="text-center text-[14.5px] font-semibold text-slate" role="status">
            {msg}
          </p>
        )}
        <PasskeyRow />
        <PhoneRow />
        <button className="min-h-[44px] text-[14.5px] font-semibold text-red-ink" onClick={() => signOut()}>
          התנתקות
        </button>
        <p className="-mt-3 text-center text-[13px] text-mute" dir="ltr">
          {user?.email || (user?.phone ? showPhone(user.phone) : "")}
        </p>
        <DeleteRow />
      </div>
    </details>
  );
}

/** Next time: a look or a finger instead of a password. */
function PasskeyRow() {
  const { data: m } = useAsync(authMethods, []);
  return m?.passkey ? <Passkeys /> : null;
}
function Passkeys() {
  const { data, reload } = useAsync(myPasskeys, []);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const run = async (job: () => Promise<void>, done: string) => {
    setBusy(true);
    setMsg(null);
    try {
      await job();
      setMsg(done);
      reload();
    } catch (e) {
      if (!cancelled(e)) setMsg("לא הצלחנו. נסו שוב.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="rounded-2xl bg-white p-4">
      <p className="text-[15.5px] font-bold text-slate">כניסה בלי סיסמה</p>
      <p className="mt-0.5 text-[14px] text-mute">{data?.length ? "במכשירים האלה נכנסים עם פנים או טביעת אצבע." : "בפעם הבאה תיכנסו עם פנים או טביעת אצבע."}</p>
      {!!data?.length && (
        <ul className="mt-2 divide-y divide-rule">
          {data.map((k) => (
            <li key={k.id} className="flex min-h-[48px] items-center justify-between gap-3 text-[14.5px] text-slate">
              <span className="min-w-0 truncate">
                {k.name || "מפתח כניסה"} <span className="text-mute">· {heDate(k.at.slice(0, 10))}</span>
              </span>
              <button className="min-h-[44px] shrink-0 px-2 font-semibold text-red-ink" disabled={busy} onClick={() => run(() => removePasskey(k.id), "הוסר")}>
                הסרה
              </button>
            </li>
          ))}
        </ul>
      )}
      <button className="btn mt-3 min-h-[48px] w-full bg-sky text-slate" disabled={busy} onClick={() => run(addPasskey, "מוכן. בפעם הבאה לא צריך סיסמה.")}>
        {data?.length ? "הוספת מכשיר נוסף" : "הפעלה"}
      </button>
      {msg && (
        <p className="mt-2 text-center text-[14px] font-semibold text-slate" role="status">
          {msg}
        </p>
      )}
    </div>
  );
}

/** Two steps, because it can't be undone. */
function DeleteRow() {
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  if (!ask)
    return (
      <div className="-mt-2 flex justify-center gap-5 text-[14px] text-mute">
        <Link href="/privacy" className="inline-flex min-h-[44px] items-center underline underline-offset-4">
          מה אנחנו שומרים
        </Link>
        <button className="min-h-[44px] underline underline-offset-4" onClick={() => setAsk(true)}>
          מחיקת החשבון
        </button>
      </div>
    );
  return (
    <div className="rounded-2xl bg-blush p-4" role="alertdialog" aria-label="אישור מחיקת החשבון">
      <p className="text-[15px] font-semibold text-slate">למחוק את החשבון?</p>
      <p className="mt-1 text-[14px] leading-snug text-ink">הפרופיל, המוצ׳ילרים, החדרים והגיבוי יימחקו לתמיד. היומן שבמכשיר הזה יישאר.</p>
      {err && (
        <p className="mt-2 text-[14px] font-semibold text-danger" role="alert">
          המחיקה נכשלה. נסו שוב.
        </p>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          className="btn btn-primary min-h-[48px]"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setErr(false);
            await deleteAccount().catch(() => (setErr(true), setBusy(false)));
          }}
        >
          {busy ? "מוחקים…" : "מחיקה"}
        </button>
        <button className="btn min-h-[48px] bg-white text-slate" disabled={busy} onClick={() => setAsk(false)}>
          ביטול
        </button>
      </div>
    </div>
  );
}

/** An account opened with an email can add a phone number, so both ways lead to the same passport. */
function PhoneRow() {
  const { user } = useSession();
  const { data } = useAsync(authMethods, []);
  const [open, setOpen] = useState(false);
  if (!data?.phone || !user || user.phone) return null;
  return open ? (
    <PhoneForm link onDone={() => setOpen(false)} />
  ) : (
    <button className="btn min-h-[50px] bg-white text-slate" onClick={() => setOpen(true)}>
      כניסה גם עם מספר טלפון
    </button>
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
      <h2 id="rm-h" className="text-[1.5rem] text-slate">
        חדרים
      </h2>
      <p className="mt-1 text-[14.5px] text-mute">קבוצה אחת, וכולם רואים את ההתקדמות של כולם.</p>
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
          <button className="btn btn-dark shrink-0">יצירה</button>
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
          <button className="btn btn-olive shrink-0">הצטרפות</button>
        </form>
      </div>
      {err && <p className="mt-2 text-[14px] text-danger">{err}</p>}
    </section>
  );
}
