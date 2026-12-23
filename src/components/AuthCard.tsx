"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { authErrorText, authMethods, cancelled, saveProfile, sendReset, setPassword, signIn, signInGoogle, signInPasskey, signUp, type AuthMethods } from "@/lib/social";
import { Backpack } from "./brand";
import PhoneForm from "./PhoneForm";

type Mode = "in" | "up" | "reset";

/**
 * Email and password always work. Ways that need no password (the phone's own face or fingerprint check, Google)
 * and phone codes appear above them once the project has them switched on.
 */
export default function AuthCard({ invited, badLink }: { invited?: boolean; badLink?: boolean }) {
  const [m, setM] = useState<AuthMethods | null>(null);
  const [byEmail, setByEmail] = useState(!!badLink);
  useEffect(() => {
    let alive = true;
    authMethods().then((x) => alive && setM(x));
    return () => {
      alive = false;
    };
  }, []);
  if (m === null) return <div className="mt-5 h-[420px] rounded-[34px] tile-deep" aria-busy="true" />;
  // With a verified way in, a new account can't be opened on an address nobody checked.
  const verified = m.phone || m.google;
  if (!m.phone || byEmail) return <EmailCard invited={invited} badLink={badLink} existingOnly={verified} quick={<Quick m={m} />} onPhone={m.phone ? () => setByEmail(false) : undefined} />;
  return (
    <section className="relative mt-5 overflow-hidden rounded-[34px] tile-deep p-6">
      <Backpack size={112} className="absolute -left-4 -top-2 rotate-[-10deg]" />
      <h2 className="max-w-[64%] text-[2rem] leading-[1.08] text-cream">{invited ? "מוצ׳ילר מחכה לכם" : "שומרים הכול"}</h2>
      <p className="mb-6 mt-2 max-w-[64%] text-[15.5px] leading-snug text-cream/85">מספר טלפון, קוד קצר, ואתם בפנים.</p>
      <Quick m={m} />
      <PhoneForm />
      <button type="button" className="mt-1.5 min-h-[44px] w-full text-[14.5px] font-semibold text-cream/85" onClick={() => setByEmail(true)}>
        נרשמתי עם אימייל
      </button>
    </section>
  );
}

/** One tap, no password. Nothing here when neither is switched on. */
function Quick({ m }: { m: AuthMethods }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!m.google && !m.passkey) return null;
  const run = async (job: () => Promise<void>) => {
    setErr(null);
    setBusy(true);
    try {
      await job();
    } catch (x) {
      if (!cancelled(x)) setErr(authErrorText(x));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mb-4 mt-6 grid gap-2.5">
      {m.google && (
        <button type="button" disabled={busy} className="btn min-h-[54px] bg-white text-[1.02rem] text-slate" onClick={() => run(signInGoogle)}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.3h6a5 5 0 0 1-2.2 3.3v2.8h3.6c2-1.9 3.2-4.7 3.2-8.2Z" />
            <path fill="#34A853" d="M12 23c3 0 5.5-1 7.4-2.6l-3.6-2.8c-1 .7-2.3 1.1-3.8 1.1-2.9 0-5.3-2-6.2-4.6H2.1v2.9A11 11 0 0 0 12 23Z" />
            <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7H2.1a11 11 0 0 0 0 10l3.7-2.9Z" />
            <path fill="#EA4335" d="M12 5.3c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7l3.7 2.9C6.7 7.3 9.1 5.3 12 5.3Z" />
          </svg>
          המשך עם Google
        </button>
      )}
      {m.passkey && (
        <button type="button" disabled={busy} className="btn min-h-[54px] bg-sky text-[1.02rem] text-slate" onClick={() => run(signInPasskey)}>
          כניסה עם פנים או טביעת אצבע
        </button>
      )}
      {err && (
        <p className="rounded-2xl bg-cream px-4 py-3 text-[14.5px] font-semibold text-danger" role="alert">
          {err}
        </p>
      )}
    </div>
  );
}

/** Sign in, sign up, or get a "new password" link. */
function EmailCard({ invited, badLink, existingOnly, quick, onPhone }: { invited?: boolean; badLink?: boolean; existingOnly?: boolean; quick?: React.ReactNode; onPhone?: () => void }) {
  const [mode, setMode] = useState<Mode>(badLink ? "reset" : invited && !existingOnly ? "up" : "in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(badLink ? "הקישור כבר נוצל או שפג תוקפו. אפשר לקבל חדש." : null);
  const go = (m: Mode) => (setMode(m), setErr(null), setNote(null));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setNote(null);
    if (busy) return;
    setBusy(true);
    try {
      if (mode === "reset") {
        await sendReset(email);
        setNote(`אם יש חשבון עם ${email.trim()}, נשלח אליו קישור לבחירת סיסמה חדשה.`);
      } else if (mode === "up") {
        if ((await signUp(name, email, password)) === "confirm") setNote(`שלחנו קישור אישור ל־${email.trim()}. אחרי האישור חזרו לכאן והתחברו.`);
      } else await signIn(email, password);
    } catch (x) {
      setErr(authErrorText(x));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="relative mt-5 overflow-hidden rounded-[34px] tile-deep p-6">
      <Backpack size={128} className="absolute -left-5 -top-3 rotate-[-10deg]" />
      <h2 className="max-w-[62%] text-[2rem] leading-[1.08] text-cream">{invited ? "מוצ׳ילר מחכה לכם" : mode === "reset" ? "סיסמה חדשה" : "שומרים הכול"}</h2>
      <p className="mt-2 max-w-[64%] text-[15.5px] leading-snug text-cream/85">
        {mode === "reset" ? "נשלח לכם קישור למייל." : "התחברו כדי לשמור את כל הטיולים ולראות כמה אספו המוצ׳ילרים שלכם."}
      </p>

      {mode !== "reset" && quick}

      {mode !== "reset" && !existingOnly && (
        <div role="tablist" aria-label="כניסה או הרשמה" className="relative mt-6 grid grid-cols-2 rounded-full bg-white/12 p-1">
          <span aria-hidden="true" className="absolute bottom-1 top-1 w-[calc(50%-4px)] rounded-full bg-cream transition-[inset-inline-start] duration-300" style={{ insetInlineStart: mode === "in" ? 4 : "50%" }} />
          {(
            [
              ["in", "כניסה"],
              ["up", "הרשמה"],
            ] as const
          ).map(([v, l]) => (
            <button key={v} role="tab" aria-selected={mode === v} type="button" className={`relative min-h-[44px] rounded-full text-[15px] font-semibold transition-colors ${mode === v ? "text-slate" : "text-cream/85"}`} onClick={() => go(v)}>
              {l}
            </button>
          ))}
        </div>
      )}

      <form className="mt-4 grid gap-2.5" onSubmit={submit}>
        {mode === "up" && <input required maxLength={40} autoComplete="nickname" aria-label="שם" className="field !min-h-[52px] !bg-cream" placeholder="איך לקרוא לכם" value={name} onChange={(e) => setName(e.target.value)} />}
        <input type="email" required autoComplete="email" aria-label="אימייל" dir={email ? "ltr" : "rtl"} className="field !min-h-[52px] !bg-cream" placeholder="אימייל" value={email} onChange={(e) => setEmail(e.target.value)} />
        {mode !== "reset" && (
          <input type="password" required minLength={mode === "up" ? 8 : 1} maxLength={72} autoComplete={mode === "up" ? "new-password" : "current-password"} aria-label="סיסמה" dir={password ? "ltr" : "rtl"} className="field !min-h-[52px] !bg-cream" placeholder={mode === "up" ? "סיסמה, לפחות 8 תווים" : "סיסמה"} value={password} onChange={(e) => setPw(e.target.value)} />
        )}
        {err && (
          <p className="rounded-2xl bg-cream px-4 py-3 text-[14.5px] font-semibold text-danger" role="alert">
            {err}
          </p>
        )}
        {note && (
          <p className="rounded-2xl bg-sky px-4 py-3 text-[14.5px] leading-snug text-slate" role="status">
            {note}
          </p>
        )}
        <button className="btn btn-primary min-h-[54px] text-[1.05rem]" disabled={busy}>
          {busy ? "רגע…" : mode === "up" ? "יוצרים חשבון" : mode === "reset" ? "שליחת קישור" : "כניסה"}
        </button>
        {mode === "up" && (
          <p className="text-balance text-center text-[13px] leading-snug text-cream/85">
            בפתיחת חשבון אתם מסכימים ל
            <Link href="/terms" className="underline underline-offset-4">
              תנאי השימוש
            </Link>{" "}
            ול
            <Link href="/privacy" className="underline underline-offset-4">
              מה שאנחנו שומרים
            </Link>
            . מתחת לגיל 18, באישור הורה.
          </p>
        )}
      </form>
      <button type="button" className="mt-1.5 min-h-[44px] w-full text-[14.5px] font-semibold text-cream/85" onClick={() => go(mode === "reset" ? "in" : "reset")}>
        {mode === "reset" ? "חזרה לכניסה" : "שכחתי סיסמה"}
      </button>
      {onPhone && (
        <button type="button" className="min-h-[44px] w-full text-[14.5px] font-semibold text-cream/85" onClick={onPhone}>
          כניסה עם טלפון
        </button>
      )}
    </section>
  );
}

/** Someone who came in with a phone number has no name yet; friends need one. */
export function AskName() {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  return (
    <form
      className="mt-5 rounded-[34px] tile-deep p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!name.trim()) return;
        setBusy(true);
        setErr(false);
        await saveProfile({ display_name: name.trim() }).catch(() => setErr(true));
        setBusy(false);
      }}
    >
      <h2 className="text-[1.9rem] leading-tight text-cream">איך לקרוא לכם?</h2>
      <p className="mt-1.5 text-[15.5px] text-cream/85">כך המוצ׳ילרים יזהו אתכם.</p>
      <input required maxLength={40} autoComplete="nickname" aria-label="שם" className="field mt-4 !min-h-[52px] !bg-cream" placeholder="שם" value={name} onChange={(e) => setName(e.target.value)} />
      {err && <p className="mt-2.5 rounded-2xl bg-cream px-4 py-3 text-[14.5px] font-semibold text-danger" role="alert">השמירה נכשלה. נסו שוב.</p>}
      <button className="btn btn-primary mt-2.5 min-h-[54px] w-full text-[1.05rem]" disabled={busy}>
        {busy ? "רגע…" : "ממשיכים"}
      </button>
    </form>
  );
}

/** Shown after opening a "reset password" link. */
export function NewPassword() {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="mt-5 rounded-[34px] tile-deep p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr(null);
        try {
          await setPassword(pw);
        } catch (x) {
          setErr(authErrorText(x));
          setBusy(false);
        }
      }}
    >
      <h2 className="text-[1.9rem] leading-tight text-cream">בחרו סיסמה חדשה</h2>
      <input type="password" required minLength={8} maxLength={72} autoComplete="new-password" aria-label="סיסמה חדשה" dir={pw ? "ltr" : "rtl"} className="field mt-4 !min-h-[52px] !bg-cream" placeholder="לפחות 8 תווים" value={pw} onChange={(e) => setPw(e.target.value)} />
      {err && <p className="mt-2.5 rounded-2xl bg-cream px-4 py-3 text-[14.5px] font-semibold text-danger" role="alert">{err}</p>}
      <button className="btn btn-primary mt-2.5 min-h-[54px] w-full text-[1.05rem]" disabled={busy}>
        {busy ? "רגע…" : "שמירה"}
      </button>
    </form>
  );
}
