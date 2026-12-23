"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { LoadFailed } from "@/components/bits";
import Composer from "@/components/guide/Composer";
import MatchCard from "@/components/guide/MatchCard";
import { useProgress, useTrailData } from "@/lib/data";
import { askGuide, GuideError, guideOn, mergeWishes, type Reply } from "@/lib/guide/ask";
import { match } from "@/lib/guide/match";
import { understand } from "@/lib/guide/understand";
import { useGuideData, useSky } from "@/lib/guide/useWorld";
import { addDays, choices, dayText, HERE, nextAsk, nextDay, QUESTION, summary, todayIL, type Ask, type Choice, type Wishes } from "@/lib/guide/wishes";
import { useHearts } from "@/lib/hearts";
import { useAppState } from "@/lib/store";

interface Talk {
  w: Wishes;
  asked: Ask[];
  /** The person's last words, and one line in answer. */
  said: string | null;
  say: string | null;
  show: boolean;
  from: number;
}
const START: Talk = { w: {}, asked: [], said: null, say: null, show: false, from: 0 };
/** Coming back from a route finds the same answers. */
let memory: Talk = START;
const STEP = 3;
const EXAMPLES = ["אני מכפר יונה, רוצה טיול עד שעה נסיעה עם נופים יפים בשבת", "משהו קל עם ילדים באזור ירושלים מחר", "יום שלם במדבר, למיטיבי לכת"];

export default function MatchPage() {
  const router = useRouter();
  const { data, error, retry } = useTrailData();
  const g = useGuideData();
  const sky = useSky();
  const { activities } = useAppState();
  const trails = useMemo(() => data?.trails ?? [], [data]);
  const progress = useProgress(trails, activities);
  const { mine } = useHearts();
  const [today] = useState(() => todayIL());
  const [t, setT] = useState<Talk>(memory);
  const [ai, setAi] = useState(false);
  const [busy, setBusy] = useState(false);
  const turn = useRef(0);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => void (memory = t), [t]);
  useEffect(() => {
    let alive = true;
    guideOn().then((x) => alive && setAi(x));
    return () => void (alive = false);
  }, []);

  const { w } = t;
  const began = t.said != null || t.asked.length > 0 || Object.keys(w).length > 0;
  const ask = t.show || !began ? null : nextAsk(w, t.asked);
  const done = began && !ask;
  const labels = summary(w, today);
  const found = useMemo(
    () => (g.d && trails.length && began ? match(w, { trails, traits: g.d.traits, forecast: sky?.f ?? null, warnings: sky?.w ?? null, today, done: progress.completedSegments, loved: mine }) : null),
    [g.d, trails, began, w, sky, today, progress.completedSegments, mine],
  );
  const picks = found?.picks ?? [];
  const at = t.from < picks.length ? t.from : 0;
  const shown = picks.slice(at, at + STEP);

  // The next question (or the answer) is what matters now: bring it to the top and to a screen reader.
  const stage = done ? "done" : ask;
  const before = useRef(stage);
  useEffect(() => {
    if (before.current === stage) return;
    before.current = stage;
    window.scrollTo({ top: 0, behavior: "smooth" });
    head.current?.focus({ preventScroll: true });
  }, [stage]);

  /** One more thing is known. */
  const learn = (patch: Partial<Wishes>, more: Partial<Talk> = {}, clear: (keyof Wishes)[] = []) => {
    turn.current++;
    setT((x) => {
      const now = nextAsk(x.w, x.asked);
      const next = mergeWishes(x.w, patch, clear);
      return { ...x, w: next, asked: now && !x.asked.includes(now) && !x.show ? [...x.asked, now] : x.asked, from: 0, say: null, ...more };
    });
  };

  async function send(said: { text: string } | { audio: string }) {
    if (!g.d || busy) return;
    const places = g.d.places;
    const id = ++turn.current;
    const text = "text" in said ? said.text : null;
    if (text) setT((x) => ({ ...x, said: text, say: null }));
    let r: Reply | null = null;
    let trouble: string | null = null;
    if (ai) {
      setBusy(true);
      try {
        r = await askGuide(said, w, ask, places, today);
      } catch (e) {
        if (!text) trouble = e instanceof GuideError && e.why === "rate" ? "היו הרבה בקשות עכשיו. אפשר לכתוב במקום." : "ההקלטה לא נשלחה. נסו שוב, או כתבו.";
      }
      setBusy(false);
      if (id !== turn.current) return; // something else was chosen meanwhile
    }
    if (trouble) return setT((x) => ({ ...x, say: trouble }));
    if (!r) r = { patch: understand(text!, places, today, ask), clear: [], more: /^(עוד|משהו אחר|אחרים|תראו? עוד)/.test(text!.trim()) };
    const heard = r.heard ?? text;
    if (r.more && !Object.keys(r.patch).length) return setT((x) => ({ ...x, said: heard, say: r.say ?? null, show: true, from: x.from + STEP }));
    if (r.unknownPlace) {
      const { place: _, ...rest } = r.patch;
      void _;
      return setT((x) => ({ ...x, w: mergeWishes(x.w, rest, [...r.clear, "place"]), asked: x.asked.filter((a) => a !== "place" && a !== "drive"), said: heard, say: `לא מצאנו יישוב בשם ${r.unknownPlace}. איזה יישוב נמצא לידכם?`, show: false, from: 0 }));
    }
    const nothing = !Object.keys(r.patch).length && !r.clear.length;
    if (nothing) return setT((x) => ({ ...x, said: heard, say: r.say ?? "לא הבנתי עד הסוף. אפשר לכתוב אחרת, או לבחור תשובה." }));
    // What a sentence answers is not asked again; the open question stays open if it wasn't touched.
    setT((x) => ({ ...x, w: mergeWishes(x.w, r.patch, r.clear), said: heard, say: r.say ?? null, from: 0 }));
  }

  function choose(c: Choice) {
    if (!c.here) return learn(c.set!, { said: null });
    navigator.geolocation?.getCurrentPosition(
      (p) => {
        const { latitude: lat, longitude: lon } = p.coords;
        if (lat < 29.4 || lat > 33.5 || lon < 34.1 || lon > 36) return setT((x) => ({ ...x, say: "נראה שאתם לא בארץ כרגע. מאיזה יישוב יוצאים?" }));
        learn({ place: { name: HERE, lat, lon } }, { said: null });
      },
      () => setT((x) => ({ ...x, say: "אין גישה למיקום. אפשר לכתוב מאיזה יישוב יוצאים." })),
      { timeout: 10_000, maximumAge: 600_000 },
    );
  }
  const drop = (k: (keyof Wishes)[]) => learn({}, { said: null }, k);
  const restart = () => {
    turn.current++;
    setBusy(false);
    setT(START);
  };

  if (error) return <LoadFailed retry={retry} />;
  if (g.failed) return <LoadFailed retry={g.retry} />;

  return (
    <div className={`mx-auto flex min-h-[calc(100dvh-var(--nav-total)-1.5rem)] max-w-3xl flex-col px-[var(--page-x)] pt-[calc(var(--safe-top)+1.25rem)] lg:min-h-[calc(100dvh-7rem)] lg:px-8 lg:pt-8 ${done ? "lg:max-w-6xl" : ""}`}>
      <header className="flex items-center justify-between gap-3">
        <button onClick={() => (history.length > 1 ? router.back() : router.push("/trails"))} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-cream text-slate" aria-label="חזרה">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </button>
        {began && (
          <button onClick={restart} className="min-h-[44px] rounded-full px-3 text-[14.5px] font-semibold text-slate">
            מהתחלה
          </button>
        )}
      </header>

      {labels.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="מה הבנו">
          {labels.map((l) => (
            <li key={l.k[0]}>
              <button onClick={() => drop(l.k)} className="flex min-h-[40px] items-center gap-2 rounded-full bg-olive ps-3.5 pe-3 text-[14px] font-semibold text-white" aria-label={`הסרה: ${l.l}`}>
                {l.l}
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex-1" aria-live="polite" aria-busy={busy}>
        {t.said && <p className="mt-5 ms-auto w-fit max-w-[88%] rounded-[22px] rounded-es-md bg-cream px-4 py-2.5 text-[15.5px] text-ink lg:max-w-xl">{t.said}</p>}

        {busy ? (
          <p className="mt-6 flex items-center gap-2.5 text-[16px] font-semibold text-mute">
            <span className="guide-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            Nomi חושבת
          </p>
        ) : (
          <>
            {t.say && <p className="mt-5 text-pretty text-[16.5px] leading-relaxed text-ink">{t.say}</p>}

            {!began && (
              <section className="mt-6">
                <h1 className="text-balance text-[2.4rem] leading-[1.05] text-slate lg:text-[3rem]">היי, אני Nomi</h1>
                <p className="mt-3 max-w-md text-pretty text-[17px] leading-relaxed text-ink">ספרו לי מאיפה יוצאים, מתי ומה בא לכם. אמצא מסלול שמתאים, ואבדוק גם את מזג האוויר.</p>
                <ul className="mt-6 grid gap-2.5">
                  {EXAMPLES.map((x) => (
                    <li key={x}>
                      <button onClick={() => send({ text: x })} disabled={!g.d} className="w-full rounded-[22px] bg-cream px-5 py-4 text-start text-[15.5px] leading-snug text-ink transition-colors active:bg-dune/60">
                        {x}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {ask && (
              <section className="mt-6 lg:mt-9">
                <h1 ref={head} tabIndex={-1} className="text-balance text-[2rem] leading-tight text-slate !outline-none">
                  {QUESTION[ask]}
                </h1>
                <div className="mt-5 flex flex-wrap gap-2.5">
                  {choices(ask, today).map((c) => (
                    <button key={c.l} onClick={() => choose(c)} className="min-h-[50px] rounded-full bg-white px-5 text-[16px] font-semibold text-slate shadow-[0_1px_2px_rgba(37,60,64,.06),inset_0_0_0_1px_rgba(37,60,64,.08)] transition-colors hover:bg-cream active:bg-dune">
                      {c.l}
                    </button>
                  ))}
                </div>
                {picks.length > 0 && labels.length > 0 && (
                  <button onClick={() => setT((x) => ({ ...x, show: true, say: null }))} className="mt-6 min-h-[44px] text-[15px] font-bold text-olive-ink">
                    אפשר לדלג ולראות הצעות
                  </button>
                )}
              </section>
            )}

            {done && found && (
              <section className="mt-6">
                <h1 ref={head} tabIndex={-1} className="text-balance text-[2rem] leading-tight text-slate !outline-none">
                  {!picks.length ? "לא מצאנו מסלול שמתאים" : shown.length === 1 ? "המסלול שמתאים לכם" : "המסלולים שמתאימים לכם"}
                </h1>
                <Notes w={w} today={today} found={found} sky={sky} />
                {shown.length > 0 && (
                  <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {shown.map((p) => (
                      <MatchCard key={p.t.id} p={p} w={w} />
                    ))}
                  </ul>
                )}
                <div className="mt-6 flex flex-wrap gap-2.5">
                  {picks.length > at + STEP && (
                    <button className="btn btn-dark min-h-[48px]" onClick={() => setT((x) => ({ ...x, from: at + STEP, said: null, say: null }))}>
                      הצעות אחרות
                    </button>
                  )}
                  {(!w.day || w.day === "any") && [5, 6].map((d) => nextDay(today, d)).map((d) => (
                    <Quick key={d} onClick={() => learn({ day: d }, { said: null })}>
                      {dayText(d, today)}
                    </Quick>
                  ))}
                  {w.day && w.day !== "any" && <Quick onClick={() => learn({ day: addDays(w.day!, 1) }, { said: null })}>{dayText(addDays(w.day, 1), today)}</Quick>}
                  {w.level && w.level !== "easy" && <Quick onClick={() => learn({ level: w.level === "very-difficult" ? "difficult" : w.level === "difficult" ? "moderate" : "easy" }, { said: null })}>קל יותר</Quick>}
                  {!!w.driveMin && w.driveMin > 30 && <Quick onClick={() => learn({ driveMin: Math.max(30, Math.round((w.driveMin! * 0.6) / 10) * 10) }, { said: null })}>קרוב יותר</Quick>}
                  {!!w.driveMin && <Quick onClick={() => learn({ driveMin: w.driveMin! + 30 }, { said: null })}>אפשר גם רחוק יותר</Quick>}
                  {w.loop == null && <Quick onClick={() => learn({ loop: true }, { said: null })}>רק מעגלי</Quick>}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      <Composer voice={ai} ready={!!g.d && !!data} busy={busy} began={began} onText={(text) => send({ text })} onVoice={(audio) => send({ audio })} onTrouble={(say) => setT((x) => ({ ...x, say }))} />
    </div>
  );
}

function Quick({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="chip min-h-[48px] px-4 text-[15px]">
      {children}
    </button>
  );
}

/** What gave way, and what the forecast can and can't say about that day. */
function Notes({ w, today, found, sky }: { w: Wishes; today: string; found: NonNullable<ReturnType<typeof match>>; sky: ReturnType<typeof useSky> }) {
  const day = w.day && w.day !== "any" ? w.day : null;
  const lines: string[] = [];
  if (!found.picks.length) lines.push(found.heldBack ? "מה שמתאים נמצא בנחלים או באזורים שמסוכן לצאת אליהם במזג האוויר הזה. כדאי לבחור יום אחר." : "נסו להסיר אחת מהבחירות למעלה, או לבחור אזור רחוק יותר.");
  else if (found.relaxed === "likes") lines.push("לא מצאנו בדיוק את מה שרציתם לראות, אז הנה מסלולים שמתאימים בכל השאר.");
  else if (found.relaxed === "time") lines.push("לא היה מסלול בדיוק באורך שביקשתם, אז הנה הקרובים אליו.");
  else if (found.relaxed === "drive") lines.push("לא היה מסלול מתאים במרחק שביקשתם, אז הנה הקרובים ביותר.");
  if (found.picks.length && found.heldBack) lines.push(`השארנו בחוץ ${found.heldBack === 1 ? "מסלול אחד שמסוכן" : `${found.heldBack} מסלולים שמסוכנים`} במזג האוויר של היום הזה.`);

  let sure = false;
  if (day && sky) {
    if (!sky.f) lines.push("לא הצלחנו לקבל תחזית כרגע. בדקו את מזג האוויר לפני היציאה, ואל תיכנסו לנחלים אם צפוי גשם.");
    else if (!sky.f.days.includes(day)) lines.push("התחזית ליום הזה עוד לא פורסמה. חזרו לבדוק כמה ימים לפני היציאה.");
    else if (!sky.w) lines.push("לא הצלחנו לבדוק אם יש אזהרות שיטפון. בדקו באתר השירות המטאורולוגי לפני היציאה.");
    else sure = true;
  } else if (!day) lines.push("בחרו יום, ונבדוק גם את מזג האוויר.");
  const warnings = [...new Map((day ? found.picks : []).flatMap((p) => p.outlook?.warnings ?? []).map((x) => [x.text, x])).values()].slice(0, 3);

  return (
    <div className="mt-2 grid gap-2.5 text-pretty text-[15.5px] leading-relaxed text-ink">
      {day && !sky && <p className="text-mute">בודקים את מזג האוויר…</p>}
      {lines.map((l) => (
        <p key={l}>{l}</p>
      ))}
      {warnings.map((x) => (
        <div key={x.text} className="rounded-[22px] bg-blush px-5 py-4" role="note">
          <p className="font-bold text-danger">אזהרה מהשירות המטאורולוגי</p>
          <p className="mt-1">{x.text}</p>
        </div>
      ))}
      {sure && (
        <p className="text-[14px] text-mute">
          {day === today ? "" : "התחזית יכולה להשתנות. "}בדקו שוב{" "}
          <a className="link" href="https://ims.gov.il/he/IMSWarnings" target="_blank" rel="noreferrer">
            באתר השירות המטאורולוגי
          </a>{" "}
          לפני היציאה.
        </p>
      )}
    </div>
  );
}
