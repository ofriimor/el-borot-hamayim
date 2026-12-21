"use client";
import { useEffect, useRef, useState } from "react";
import { israeliMobile, showPhone } from "@/lib/phone";
import { authErrorText, sendCode, verifyCode } from "@/lib/social";

/** Number, then the code that arrived by SMS. `link` adds the number to the account that is already signed in. */
export default function PhoneForm({ link = false, onDone }: { link?: boolean; onDone?: () => void }) {
  const [raw, setRaw] = useState("");
  const [phone, setPhone] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const box = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!wait) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);
  useEffect(() => {
    if (phone) box.current?.focus();
  }, [phone]);

  async function run(job: () => Promise<void>) {
    setErr(null);
    setBusy(true);
    try {
      await job();
    } catch (x) {
      setErr(authErrorText(x));
    } finally {
      setBusy(false);
    }
  }
  const send = (to: string) =>
    run(async () => {
      await sendCode(to, link);
      setPhone(to);
      setCode("");
      setWait(60);
    });
  const check = (c: string) =>
    run(async () => {
      try {
        await verifyCode(phone!, c, link);
        onDone?.();
      } catch (x) {
        setCode("");
        throw x;
      }
    });

  const problem = err && (
    <p className="rounded-2xl bg-cream px-4 py-3 text-[14.5px] font-semibold text-danger" role="alert">
      {err}
    </p>
  );
  if (!phone)
    return (
      <form
        className="grid gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          const to = israeliMobile(raw);
          if (!to) return setErr("צריך מספר נייד ישראלי, למשל 0501234567.");
          send(to);
        }}
      >
        <input type="tel" inputMode="tel" required autoComplete="tel" maxLength={20} aria-label="מספר טלפון" dir={raw ? "ltr" : "rtl"} className="field !min-h-[56px] !bg-cream text-[1.1rem]" placeholder="מספר טלפון" value={raw} onChange={(e) => setRaw(e.target.value)} />
        {problem}
        <button className="btn btn-primary min-h-[54px] text-[1.05rem]" disabled={busy}>
          {busy ? "שולחים…" : "שלחו לי קוד"}
        </button>
      </form>
    );
  return (
    <form
      className="grid gap-2.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.length === 6 && !busy) check(code);
      }}
    >
      <p className={`text-[15px] ${link ? "text-ink" : "text-cream/85"}`}>
        שלחנו קוד בן 6 ספרות אל <bdi dir="ltr" className="font-semibold">{showPhone(phone)}</bdi>
      </p>
      <input
        ref={box}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        required
        maxLength={6}
        aria-label="קוד מההודעה"
        dir="ltr"
        className="field num !min-h-[62px] !bg-cream text-center !text-[1.8rem] tracking-[.3em]"
        value={code}
        disabled={busy}
        onChange={(e) => {
          const c = e.target.value.replace(/\D/g, "").slice(0, 6);
          setCode(c);
          if (c.length === 6) check(c);
        }}
      />
      {problem}
      <button className="btn btn-primary min-h-[54px] text-[1.05rem]" disabled={busy || code.length < 6}>
        {busy ? "רגע…" : "כניסה"}
      </button>
      <div className={`flex justify-between text-[14.5px] font-semibold ${link ? "text-slate" : "text-cream/85"}`}>
        <button type="button" className="min-h-[44px]" onClick={() => (setPhone(null), setErr(null))}>
          מספר אחר
        </button>
        <button type="button" className="min-h-[44px] disabled:opacity-60" disabled={busy || wait > 0} onClick={() => send(phone)}>
          {wait ? `קוד חדש בעוד ${wait}` : "שלחו קוד חדש"}
        </button>
      </div>
    </form>
  );
}
