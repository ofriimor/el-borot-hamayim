"use client";
import { useEffect, useState } from "react";
import { PlainPage } from "@/components/Plain";
import { useTrailData } from "@/lib/data";
import { sendReport, type ReportKind } from "@/lib/report";

const KINDS: { v: ReportKind; l: string }[] = [
  { v: "trail", l: "טעות במסלול" },
  { v: "privacy", l: "פרטיות" },
  { v: "rights", l: "זכויות יוצרים" },
  { v: "access", l: "נגישות" },
  { v: "other", l: "משהו אחר" },
];

/** A private note to the owner. Nothing here is shown to anyone else. */
export default function ContactPage() {
  const { data } = useTrailData();
  const [kind, setKind] = useState<ReportKind>("trail");
  const [trailId, setTrailId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [back, setBack] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent" | "full" | "failed">("idle");
  useEffect(() => setTrailId(new URLSearchParams(location.search).get("trail")?.slice(0, 80) ?? null), []);
  const trail = trailId ? data?.trails.find((t) => t.id === trailId.split("/")[0]) : undefined;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    setState(await sendReport({ kind, trail: kind === "trail" && trail ? trailId : null, body: text, contact: back }));
  }

  if (state === "sent")
    return (
      <PlainPage title="תודה">
        <p className="rounded-[24px] bg-cream px-5 py-4" role="status">
          הפנייה נשלחה.{back.trim() ? " נחזור אליכם אם צריך." : ""}
        </p>
      </PlainPage>
    );
  return (
    <PlainPage title="יצירת קשר">
      <form onSubmit={submit} className="grid gap-4 rounded-[26px] bg-cream p-5">
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="על מה">
          {KINDS.map((k) => (
            <button key={k.v} type="button" role="radio" aria-checked={kind === k.v} className="chip min-h-[44px] px-4" onClick={() => setKind(k.v)}>
              {k.l}
            </button>
          ))}
        </div>
        {kind === "trail" && trail && <p className="font-semibold text-slate">{trail.nameHe}</p>}
        <div>
          <label className="label" htmlFor="body">
            מה לכתוב לנו
          </label>
          <textarea id="body" required minLength={3} maxLength={2000} rows={5} className="field !bg-white" value={text} onChange={(e) => setText(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="back">
            אימייל או טלפון לתשובה, אם תרצו
          </label>
          <input id="back" maxLength={120} className="field !bg-white" dir={back ? "ltr" : "rtl"} value={back} onChange={(e) => setBack(e.target.value)} />
        </div>
        <button className="btn btn-primary min-h-[52px]" disabled={state === "busy"}>
          {state === "busy" ? "שולחים…" : "שליחה"}
        </button>
        {(state === "failed" || state === "full") && (
          <p className="text-center text-[14.5px] font-semibold text-danger" role="alert">
            {state === "full" ? "יש עכשיו עומס בפניות. נסו שוב בעוד שעה." : "הפנייה לא נשלחה. בדקו את החיבור ונסו שוב."}
          </p>
        )}
        <p className="text-[13.5px] text-mute">הפנייה פרטית. במקרה חירום לא כותבים כאן, מתקשרים 100 או 101.</p>
      </form>
    </PlainPage>
  );
}
