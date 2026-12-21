"use client";
import { useState } from "react";
import { authErrorText, sendReset, setPassword, signIn, signUp } from "@/lib/social";
import { Backpack } from "./brand";

type Mode = "in" | "up" | "reset";

/** Sign in, sign up, or get a "new password" link. */
export default function AuthCard({ invited }: { invited?: boolean }) {
  const [mode, setMode] = useState<Mode>(invited ? "up" : "in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const go = (m: Mode) => (setMode(m), setErr(null), setNote(null));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setNote(null);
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
      <h2 className="max-w-[62%] text-[2rem] leading-[1.08] text-cream">{invited ? "חבר מחכה לכם" : mode === "reset" ? "סיסמה חדשה" : "שומרים הכול"}</h2>
      <p className="mt-2 max-w-[64%] text-[15.5px] leading-snug text-cream/85">
        {mode === "reset" ? "נשלח לכם קישור למייל." : "התחברו כדי לשמור את כל הטיולים ולראות כמה מוצ׳ילות החברים אספו."}
      </p>

      {mode !== "reset" && (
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
      </form>
      <button type="button" className="mt-1.5 min-h-[44px] w-full text-[14.5px] font-semibold text-cream/85" onClick={() => go(mode === "reset" ? "in" : "reset")}>
        {mode === "reset" ? "חזרה לכניסה" : "שכחתי סיסמה"}
      </button>
    </section>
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
