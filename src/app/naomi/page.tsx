"use client";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { LoadFailed } from "@/components/bits";
import Composer from "@/components/guide/Composer";
import MatchCard from "@/components/guide/MatchCard";
import PlanCard from "@/components/guide/PlanCard";
import { NaomiFace } from "@/components/guide/Naomi";
import { anecdotesFor } from "@/lib/anecdotes";
import { useProgress, useTrailData } from "@/lib/data";
import { askGuide, guideOn } from "@/lib/guide/ask";
import { NEW_CHAT, turn, type Chat, type Msg } from "@/lib/guide/chat";
import { getSky, useGuideData } from "@/lib/guide/useWorld";
import { HERE, todayIL, type Place } from "@/lib/guide/wishes";
import { useHearts } from "@/lib/hearts";
import { useAppState } from "@/lib/store";

const KEPT = "ebh:naomi";
/** The chat lives as long as the tab does. */
function kept(): Chat {
  try {
    const c = JSON.parse(sessionStorage.getItem(KEPT) ?? "null");
    if (Array.isArray(c?.log) && Array.isArray(c.queue)) return c;
  } catch {
    /* start over */
  }
  return NEW_CHAT;
}
const STARTERS = ["לתכנן את שביל הגולן ב־6 ימים", "אני מכפר יונה, לאן כדאי לצאת בשבת?", "משהו קל עם ילדים באזור ירושלים"];

const locate = () =>
  new Promise<Place | null>((done) => {
    if (!navigator.geolocation) return done(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords: { latitude: lat, longitude: lon } }) => done(lat < 29.4 || lat > 33.5 || lon < 34.1 || lon > 36 ? null : { name: HERE, lat, lon }),
      () => done(null),
      { timeout: 10_000, maximumAge: 600_000 },
    );
  });

export default function NaomiPage() {
  const router = useRouter();
  const { data, error, retry } = useTrailData();
  const g = useGuideData();
  const { activities } = useAppState();
  const trails = useMemo(() => data?.trails ?? [], [data]);
  const byId = useMemo(() => new Map(trails.map((t) => [t.id, t])), [trails]);
  const progress = useProgress(trails, activities);
  const { mine } = useHearts();
  const [chat, setChat] = useState<Chat>(kept);
  /** What was just said, until the answer arrives; an empty text is a recording on its way. */
  const [pending, setPending] = useState<string | null>(null);
  const [ai, setAi] = useState(false);
  const run = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const busy = pending != null;
  const ready = !!g.d && !!data;

  useEffect(() => {
    try {
      sessionStorage.setItem(KEPT, JSON.stringify({ ...chat, log: chat.log.slice(-60) }));
    } catch {
      /* the chat still works, it just won't survive a reload */
    }
  }, [chat]);
  useEffect(() => {
    let alive = true;
    guideOn().then((x) => alive && setAi(x));
    void getSky();
    return () => void (alive = false);
  }, []);

  // iOS draws the keyboard over the page: follow the part that stays visible.
  useEffect(() => {
    const v = window.visualViewport;
    const el = box.current;
    if (!v || !el) return;
    const fit = () => {
      const open = innerHeight - v.height > 120;
      el.style.height = open ? `${v.height}px` : "";
      el.style.top = open ? `${v.offsetTop}px` : "";
      if (open) end.current?.scrollIntoView({ block: "end" });
    };
    v.addEventListener("resize", fit);
    v.addEventListener("scroll", fit);
    return () => {
      v.removeEventListener("resize", fit);
      v.removeEventListener("scroll", fit);
    };
  }, [ready]);

  // A long answer is read from its beginning; a short one from the bottom of the chat.
  const first = useRef(true);
  const count = chat.log.length;
  const tall = !!(chat.log[count - 1]?.cards || chat.log[count - 1]?.plan || (chat.log[count - 1]?.text.length ?? 0) > 420);
  useLayoutEffect(() => {
    const behavior = first.current ? "instant" : "smooth";
    first.current = false;
    const el = tall && !busy ? document.getElementById(`m${count - (chat.log[count - 2]?.me ? 2 : 1)}`) : end.current;
    el?.scrollIntoView({ block: tall && !busy ? "start" : "end", behavior: behavior as ScrollBehavior });
  }, [count, busy, tall]); // eslint-disable-line react-hooks/exhaustive-deps

  async function say(said: { text: string } | { audio: string }) {
    if (!g.d || busy) return;
    const id = ++run.current;
    setPending("text" in said ? said.text : "");
    const places = g.d.places;
    const today = todayIL();
    const next = await turn(
      said,
      chat,
      {
        trails,
        traits: g.d.traits,
        places,
        nights: g.d.nights,
        today,
        done: progress.completedSegments,
        loved: mine,
        sky: getSky,
        locate,
        story: async (x) => (await anecdotesFor(x).catch(() => []))[0]?.text ?? null,
        ask: (s) => askGuide(s, places, today),
      },
      (text) => id === run.current && setPending(text),
    ).catch((e): Chat => {
      console.error(e);
      return { ...chat, log: [...chat.log, ...("text" in said ? [{ me: true, text: said.text }] : []), { me: false, text: "משהו השתבש אצלי. אפשר לנסות שוב?" }] };
    });
    if (id !== run.current) return;
    setPending(null);
    setChat(next);
  }
  const restart = () => {
    run.current++;
    setPending(null);
    setChat(NEW_CHAT);
  };
  const trouble = (text: string) => setChat((c) => ({ ...c, log: [...c.log, { me: false, text }] }));

  if (error) return <LoadFailed retry={retry} />;
  if (g.failed) return <LoadFailed retry={g.retry} />;
  const began = count > 0 || busy;

  return (
    <div ref={box} className="fixed inset-x-0 top-0 z-sheet flex h-dvh flex-col bg-sky lg:top-16 lg:h-[calc(100dvh-4rem)]">
      <header className="shrink-0 border-b border-slate/[.07] pt-[calc(var(--safe-top)+.4rem)] lg:pt-2">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-3 pb-2 lg:px-8">
          <button onClick={() => (history.length > 1 ? router.back() : router.push("/trails"))} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-slate" aria-label="חזרה">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </button>
          {began && <NaomiFace size={42} mood={busy ? "think" : "still"} />}
          <h1 className="min-w-0 flex-1 text-[1.35rem] leading-none text-slate">{began ? "נעמי" : <span className="sr-only">נעמי</span>}</h1>
          {began && (
            <button onClick={restart} className="min-h-[44px] rounded-full px-3 text-[14.5px] font-semibold text-slate">
              שיחה חדשה
            </button>
          )}
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {!began ? (
          <div className="mx-auto flex min-h-full max-w-xl flex-col items-center justify-center px-6 py-8 text-center">
            <NaomiFace size={132} mood="look" />
            <h2 className="mt-7 text-[2.2rem] leading-none text-slate">היי, אני נעמי</h2>
            <p className="mt-3 text-balance text-[17px] leading-relaxed text-ink">ליום אחד או לשבוע: נבחר מסלול, נחלק לימים, ונעבור על הלינה, המים והציוד.</p>
            <div className="mt-7 flex flex-col items-center gap-2.5">
              {STARTERS.map((x) => (
                <button key={x} onClick={() => say({ text: x })} disabled={!ready} className="rounded-[22px] bg-cream px-5 py-3 text-[15.5px] leading-snug text-ink transition-colors hover:bg-white active:bg-dune/60">
                  {x}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl px-4 pb-4 pt-5 lg:px-8" role="log" aria-label="השיחה עם נעמי" aria-busy={busy}>
            {chat.log.map((m, i) => (
              <Bubble key={i} id={`m${i}`} m={m} follows={i > 0 && chat.log[i - 1].me === m.me}>
                {m.cards && (
                  <ul className="scroll-x -mx-4 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-1 lg:-mx-8 lg:scroll-px-8 lg:px-8">
                    {m.cards.map((c) => byId.has(c.id) && <MatchCard key={c.id} t={byId.get(c.id)!} c={c} className="w-[76vw] max-w-[290px] shrink-0 snap-start lg:w-[calc((100%-1.5rem)/3)]" />)}
                  </ul>
                )}
                {m.plan && <PlanCard p={m.plan} today={todayIL()} />}
                {m.notes?.map((n) => (
                  <p key={n} className={`mt-2.5 text-pretty text-[14.5px] leading-relaxed ${/^אזהרה|^במצב חירום/.test(n) ? "w-fit rounded-[18px] bg-blush px-4 py-2.5 font-semibold text-danger" : "text-mute"}`}>
                    {n}
                  </p>
                ))}
                {(m.cards?.some((c) => c.sky) || m.plan?.days.some((d) => d.sky)) && (
                  <p className="mt-2.5 text-[13.5px] text-mute">
                    בדקו שוב{" "}
                    <a className="link" href="https://ims.gov.il/he/IMSWarnings" target="_blank" rel="noreferrer">
                      תחזית ואזהרות
                    </a>{" "}
                    לפני היציאה. מקור: השירות המטאורולוגי הישראלי. השמ״ט אינו אחראי למידע ואינו צד לפרסומו.
                  </p>
                )}
                {m.plan && i === count - 1 && !busy && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(m.plan.id ? ["מה לארוז?", "איפה ישנים?", "ימים קצרים יותר"] : ["מה לארוז?"]).map((x) => (
                      <button key={x} onClick={() => say({ text: x })} className="chip min-h-[44px] px-4 text-[14.5px]">
                        {x}
                      </button>
                    ))}
                  </div>
                )}
                {m.more && i === count - 1 && !busy && (
                  <button onClick={() => say({ text: "עוד הצעות" })} className="chip mt-3 min-h-[44px] px-4 text-[14.5px]">
                    עוד הצעות
                  </button>
                )}
              </Bubble>
            ))}
            {pending && <Bubble m={{ me: true, text: pending }} follows={false} />}
            {busy && (
              <div className="chat-in mt-4 w-fit rounded-[22px] rounded-ss-md bg-white px-5 py-4" role="status">
                <span className="guide-dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="sr-only">נעמי כותבת</span>
              </div>
            )}
            <div ref={end} className="h-px" />
          </div>
        )}
      </div>

      <Composer voice={ai} ready={ready} busy={busy} began={began} onText={(text) => say({ text })} onVoice={(audio) => say({ audio })} onTrouble={trouble} />
    </div>
  );
}

function Bubble({ m, id, follows, children }: { m: Msg; id?: string; follows: boolean; children?: React.ReactNode }) {
  return (
    <div id={id} className={`chat-in scroll-mt-4 ${follows ? "mt-1.5" : "mt-4 first:mt-0"}`}>
      <p className={`w-fit max-w-[86%] whitespace-pre-line text-pretty rounded-[22px] px-4 py-2.5 text-[16px] leading-relaxed [overflow-wrap:anywhere] sm:max-w-[75%] ${m.me ? "ms-auto rounded-se-md bg-slate text-white" : "rounded-ss-md bg-white text-ink"}`}>{m.text}</p>
      {children}
    </div>
  );
}
