"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatKm } from "@/lib/geo";
import { nameOf, UNMARKED_INK } from "@/lib/marks";
import { bearing, climbLeft, clock, heightAt, latestStart, locate, minutesLeft, nowAt, pointAt, say, sunset, windName, type Route, type Step } from "@/lib/walk";
import type { Trail } from "@/lib/types";
import { MapCredit } from "./Credit";
import CompletionSheet from "./CompletionSheet";
import { MarkTile, BlazeTile } from "./TrailMarkingFlow";

type P = [number, number];
type Live = "off" | "asking" | "on" | "far" | "denied" | "lost";
const SESSION = "ebh:walk";
const AWAY_KM = 1; // further than this you are not on the route yet
const PREVIEW_S = 34;

/** The three stripes of a mark as they fill the screen. A stretch with no marks is a quiet slate. */
const stripes = (s: Step): [string, string, string] => (s.mark ? [s.mark.s[0], s.mark.s[1] ?? s.mark.s[0], s.mark.s[2] ?? s.mark.s[0]] : ["#FFFFFF", UNMARKED_INK, "#FFFFFF"]);
const soft = (c: string) => (/^#fff/i.test(c) ? "#FBFAF6" : c);
const dark = (c: string) => {
  const n = parseInt(c.slice(1), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) < 190;
};
const label = (s: Step) => (s.m ? nameOf(s.m) : s.mark ? s.mark.he : "בלי סימון");
const phrase = (s: Step) => (s.mark ? `סימון ${label(s)}` : "קטע בלי סימון");

/**
 * "לכו לפי הצבע". The screen itself is the trail mark you follow right now: its stripes fill it edge to edge, the
 * next colour creeps in from the side as the change gets closer, and washes over the screen when you reach it.
 * At home the whole route can be walked with a finger; on the trail the phone's location does it. Works offline.
 */
export default function WalkByColour({ trail, parent, trails, route, completed, onLeave }: { trail: Trail; /** The long trail this is a segment of. */ parent?: Trail; trails: Trail[]; route: Route; completed: Set<string>; onLeave: () => void }) {
  const [d, setD] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [play, setPlay] = useState(false);
  const [live, setLive] = useState<Live>("off");
  const [me, setMe] = useState<P | null>(null);
  const [off, setOff] = useState(0);
  const [voice, setVoice] = useState(false);
  const [saving, setSaving] = useState<number | null>(null);
  const [time, setTime] = useState(() => new Date());
  const walked = useRef({ last: null as number | null, dir: 1 as 1 | -1, run: 0, sum: 0, started: 0, away: 0 });
  const on = live === "on";

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 20000);
    return () => clearInterval(t);
  }, []);

  // ---------- at home: the route plays itself once, or follows a finger ----------
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setPlay(true), 900);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!play || on) return;
    let raf = 0,
      last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      setD((x) => {
        const n = x + (route.km / PREVIEW_S) * dt;
        if (n < route.km) return n;
        setPlay(false);
        return route.km;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [play, on, route.km]);

  // ---------- on the trail ----------
  const fix = useCallback(
    (pos: GeolocationPosition) => {
      const p: P = [pos.coords.longitude, pos.coords.latitude];
      const acc = pos.coords.accuracy / 1000;
      if (acc > 0.12) return; // too vague to say anything true
      const w = walked.current;
      const at = locate(route, p, w.last);
      setMe(p);
      if (w.last == null && at.off > AWAY_KM) {
        setLive("far");
        setOff(at.off);
        return;
      }
      setLive("on");
      setPlay(false);
      w.started ||= Date.now();
      // Off the route only when it is clearly not the phone's own error, twice in a row.
      const gone = at.off > Math.max(0.05, acc * 1.6);
      w.away = gone ? w.away + 1 : 0;
      setOff(w.away > 1 ? at.off : 0);
      if (gone) return;
      if (w.last != null) {
        let step = at.d - w.last;
        if (route.loop && Math.abs(step) > route.km / 2) step -= Math.sign(step) * route.km;
        w.run = Math.sign(step) === Math.sign(w.run) ? w.run + step : step;
        w.sum += Math.abs(step) < 0.5 ? Math.abs(step) : 0;
        // Walking the other way round: the colours are read backwards.
        if (Math.abs(w.run) > 0.12 && Math.sign(w.run) !== w.dir) setDir((w.dir = Math.sign(w.run) as 1 | -1));
      }
      w.last = at.d;
      setD(at.d);
      try {
        localStorage.setItem(SESSION, JSON.stringify({ id: trail.id, t: Date.now(), last: w.last, dir: w.dir, sum: w.sum, started: w.started }));
      } catch {
        /* storage full or blocked: the walk goes on, it just can't be resumed */
      }
    },
    [route, trail.id],
  );

  const watch = useRef<number | null>(null);
  const stop = useCallback(() => {
    if (watch.current != null) navigator.geolocation.clearWatch(watch.current);
    watch.current = null;
  }, []);
  const go = useCallback(() => {
    if (!("geolocation" in navigator)) return setLive("denied");
    stop();
    setLive("asking");
    watch.current = navigator.geolocation.watchPosition(fix, (e) => setLive(e.code === e.PERMISSION_DENIED ? "denied" : walked.current.last == null ? "lost" : "on"), { enableHighAccuracy: true, maximumAge: 4000, timeout: 25000 });
  }, [fix, stop]);
  useEffect(() => stop, [stop]);
  // Reopened in the middle of this walk: pick it up from the same place.
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(SESSION) ?? "null");
      if (s?.id !== trail.id || !(Date.now() - s.t < 3 * 36e5) || !Number.isFinite(s.last)) return;
      Object.assign(walked.current, { last: s.last, dir: s.dir === -1 ? -1 : 1, sum: Number(s.sum) || 0, started: Number(s.started) || Date.now() });
      setD(s.last);
      setDir(s.dir === -1 ? -1 : 1);
      go();
    } catch {
      /* nothing to resume */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // The screen stays on while walking.
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let gone = false;
    const hold = () =>
      document.visibilityState === "visible" &&
      navigator.wakeLock
        .request("screen")
        .then((l) => {
          if (gone) l.release().catch(() => {});
          else lock = l;
        })
        .catch(() => {});
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", hold);
      lock?.release().catch(() => {});
    };
  }, [on]);

  // ---------- what to show ----------
  const now = nowAt(route, d, dir);
  const { step, next } = now;
  const lost = on && off > 0;
  const arrived = now.left < 0.04 && (on ? walked.current.sum > route.km * 0.6 : d > 0);
  const near = say(now.toNext);
  const [top, mid, low] = lost ? ["#FBFAF6", "#253C40", "#FBFAF6"] : stripes(step);
  const creep = next && !lost ? Math.max(0, 1 - now.toNext / Math.min(0.5, step.to - step.from)) : 0;
  const minutes = minutesLeft(route, d, dir);
  const up = climbLeft(route, d, dir);
  const height = heightAt(route, d);
  const start = route.line[0];
  const dusk = sunset(time, start);
  const end = new Date(time.getTime() + minutes * 6e4);
  const late = on && end.getTime() > dusk.getTime() - 15 * 6e4;
  const out = latestStart(time, start, route.min);
  const nearest = lost && me ? pointAt(route, locate(route, me, walked.current.last).d) : null;

  // The change itself: a buzz and, if asked for, a voice.
  const stepKey = route.steps.indexOf(step);
  const lastStep = useRef(stepKey);
  const speak = useCallback(
    (t: string) => {
      if (!voice || !("speechSynthesis" in window)) return;
      const u = new SpeechSynthesisUtterance(t);
      u.lang = "he-IL";
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    },
    [voice],
  );
  useEffect(() => {
    if (lastStep.current === stepKey) return;
    lastStep.current = stepKey;
    if (on) {
      navigator.vibrate?.([120, 70, 120]);
      speak(`עכשיו הולכים לפי ${phrase(route.steps[stepKey])}`);
    }
  }, [stepKey, on, speak, route.steps]);
  const soon = on && !!next && now.toNext < 0.15;
  useEffect(() => {
    if (soon && next) speak(`עוד מעט עוברים ל${phrase(next)}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [soon, stepKey]);
  useEffect(() => {
    if (!lost) return;
    navigator.vibrate?.([300, 120, 300]);
    speak("סטית מהשביל. אל תסטה כדי שתוכל לחזור");
  }, [lost, speak]);

  const close = () => {
    stop();
    try {
      localStorage.removeItem(SESSION);
    } catch {
      /* ignore */
    }
    onLeave();
  };
  const midInk = dark(mid) ? "#fff" : "#253C40";

  return (
    <div className="fixed inset-0 z-modal flex flex-col overflow-hidden bg-[#FBFAF6] text-slate" aria-label="לכו לפי הצבע">
      {/* first stripe */}
      <header className="relative z-[2] flex items-center gap-3 px-4 pb-4 pt-[calc(var(--safe-top)+.75rem)] transition-colors duration-700" style={{ background: soft(top), color: dark(top) ? "#fff" : "#253C40" }}>
        <button onClick={close} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-slate/[.07]" aria-label="יציאה">
          <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        <h1 className="min-w-0 flex-1 truncate text-[1.15rem]">{trail.nameHe}</h1>
        {on && (
          <button onClick={() => setVoice((v) => !v)} aria-pressed={voice} className={`grid h-11 w-11 shrink-0 place-items-center rounded-full transition-colors ${voice ? "bg-slate text-white" : "bg-slate/[.07]"}`} aria-label="הקראה בקול">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" />
              {voice ? <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" /> : <path d="m16 10 4 4m0-4-4 4" />}
            </svg>
          </button>
        )}
      </header>

      {/* the coloured stripe */}
      <section className="relative h-[clamp(190px,33dvh,330px)] shrink-0 overflow-hidden [@media(max-height:700px)]:h-[clamp(128px,20dvh,190px)]" style={{ color: midInk }} aria-live="polite">
        <Paint colour={mid} />
        {next && !lost && (
          <div aria-hidden="true" className="absolute inset-y-0 left-0 w-[58%]" style={{ background: stripes(next)[1], transform: `translateX(${-100 + creep * 62}%)`, clipPath: "polygon(0 0, 82% 0, 100% 50%, 82% 100%, 0 100%)", transition: on ? "transform 1s linear" : undefined }} />
        )}
        <div className="relative flex h-full flex-col justify-center px-6">
          {lost ? (
            <>
              <p className="text-[1.05rem] font-semibold">סטית מהשביל</p>
              <p className="mb-2 text-[.95rem] opacity-80">אל תסטה כדי שתוכל לחזור.</p>
              <p className="font-display text-[clamp(2rem,9.5vw,3rem)] font-extrabold leading-[1.05]">
                הקו {say(off).n} {say(off).u} מכם
              </p>
              {nearest && me && <p className="mt-2 text-[1.1rem] font-semibold">לכיוון {windName(bearing(me, nearest))}</p>}
            </>
          ) : arrived ? (
            <>
              <p className="font-display text-[clamp(2.6rem,13vw,4rem)] font-extrabold leading-none">הגעתם</p>
              <p className="mt-2 text-[1.1rem] font-semibold opacity-90">{formatKm(route.km)} ק״מ מאחוריכם</p>
            </>
          ) : (
            <>
              <p className="text-[1.05rem] font-semibold opacity-85">{step.mark ? "עכשיו הולכים לפי" : "עכשיו"}</p>
              <p key={stepKey} className="walk-word font-display text-[clamp(2.8rem,15vw,4.8rem)] font-extrabold leading-[1.02]" style={{ fontSize: label(step).length > 8 ? "clamp(2rem,10vw,3.2rem)" : undefined }}>
                {label(step)}
              </p>
            </>
          )}
        </div>
      </section>

      {/* third stripe: what comes next, and where you are */}
      <div className="relative flex min-h-0 flex-1 flex-col transition-colors duration-700" style={{ background: soft(low) }}>
        <div className="flex min-h-0 flex-1 flex-col px-5 lg:mx-auto lg:w-full lg:max-w-3xl pb-[calc(var(--safe-bottom)+.9rem)] pt-4" style={dark(low) ? { background: "#FBFAF6", marginTop: 22 } : undefined}>
          <div className="flex min-h-[44px] items-center gap-3">
            {!arrived && next ? (
              <>
                <MarkTile m={next.m} size={34} />
                <p className="text-[1.05rem] leading-snug text-slate">
                  בעוד <b className="num text-[1.35rem]">{near.n}</b> {near.u} עוברים ל{next.m ? label(next) : "קטע בלי סימון"}
                </p>
              </>
            ) : (
              <>
                {step.m ? <MarkTile m={step.m} size={34} /> : step.mark ? <BlazeTile m={step.mark} size={34} /> : <MarkTile m={null} size={34} />}
                <p className="text-[1.05rem] text-slate">{arrived ? "זה כל המסלול" : step.mark ? "הסימון הזה עד הסוף" : "הולכים לפי הקו עד הסוף"}</p>
              </>
            )}
          </div>

          <div className="relative my-3 flex min-h-0 flex-1 flex-col">
            <RouteMap route={route} d={d} dir={dir} me={on ? me : null} near={on} className="min-h-0 flex-1" />
            <MapCredit lineOnly className="absolute bottom-0 left-0" />
          </div>

          <Ribbon
            route={route}
            d={d}
            onMove={
              on
                ? undefined
                : (x) => {
                    setPlay(false);
                    setD(x);
                  }
            }
          />

          <dl className="mt-3 grid grid-cols-3 text-center">
            <Fact l="נשארו" v={formatKm(now.left)} u="ק״מ" />
            <Fact l="עוד עלייה" v={up == null ? "—" : up.toLocaleString("he-IL")} u="מ׳" />
            {on ? <Fact l="סיום בערך" v={clock(end)} /> : <Fact l="גובה" v={height == null ? "—" : Math.round(height).toLocaleString("en-US")} u="מ׳" />}
          </dl>

          <p className={`mt-3 text-balance text-center text-[14px] ${late ? "font-semibold text-danger" : "text-mute"}`} role={late ? "alert" : undefined}>
            {on ? (
              late ? (
                <>השקיעה ב־{clock(dusk)}. בקצב הזה תסיימו בחושך, כדאי לחזור עכשיו.</>
              ) : (
                <>השקיעה ב־{clock(dusk)}</>
              )
            ) : (
              <>
                השקיעה היום ב־<b className="num text-slate">{clock(dusk)}</b>. יוצאים עד <b className="num text-slate">{clock(out)}</b> ומסיימים באור.
              </>
            )}
          </p>

          <p className="mt-1.5 text-balance text-center text-[12.5px] leading-snug text-mute">
            {lost ? (
              <>
                חירום:{" "}
                <a className="font-bold text-slate underline underline-offset-4" href="tel:100">
                  100
                </a>
              </>
            ) : (
              "הקו הוא עזר בלבד. בשטח קובעים הסימון והשילוט."
            )}
          </p>

          <div className="mt-3">
            {on ? (
              <button className={`btn min-h-[52px] w-full text-[1.02rem] ${arrived ? "btn-primary" : "bg-slate/[.07] text-slate"}`} onClick={() => setSaving(Math.round((Date.now() - walked.current.started) / 6e4))}>
                {arrived ? "סימון שעשיתי" : "סיימתי כאן"}
              </button>
            ) : (
              <button className="btn btn-primary min-h-[52px] w-full text-[1.02rem]" onClick={go} disabled={live === "asking"}>
                {live === "asking" ? "מחפש אתכם…" : "אני על המסלול"}
              </button>
            )}
            {(live === "far" || live === "denied" || live === "lost") && (
              <p className="mt-2 text-center text-[14px] text-mute" role="status">
                {live === "far" ? (
                  <>
                    אתם {formatKm(off, off < 20 ? 1 : 0)} ק״מ מהמסלול.{" "}
                    <a className="font-semibold text-slate underline underline-offset-4" href={`https://waze.com/ul?ll=${start[1].toFixed(5)},${start[0].toFixed(5)}&navigate=yes`} target="_blank" rel="noopener noreferrer">
                      ניווט להתחלה
                    </a>
                  </>
                ) : live === "denied" ? (
                  "הגישה למיקום חסומה. אפשר לאשר אותה בהגדרות הדפדפן."
                ) : (
                  "לא מצאנו אתכם. נסו שוב מתחת לשמיים פתוחים."
                )}
              </p>
            )}
          </div>
        </div>
      </div>

      {saving != null && <CompletionSheet trail={parent ?? trail} trails={trails} segmentIds={[trail.segments[0].id]} completed={completed} minutes={saving} onClose={() => setSaving(null)} />}
    </div>
  );
}

/** The coloured stripe. When the marking changes, the new colour is rolled over the old one. */
function Paint({ colour }: { colour: string }) {
  const [[was, is], set] = useState<[string, string]>([colour, colour]);
  if (is !== colour) set([is, colour]);
  return (
    <>
      <div className="absolute inset-0" style={{ background: was }} />
      <div key={is + was} className={`absolute inset-0 ${was !== is ? "paint-roll" : ""}`} style={{ background: is }} />
    </>
  );
}

function Fact({ l, v, u }: { l: string; v: string; u?: string }) {
  return (
    <div className="border-s border-rule first:border-0">
      <dt className="text-[12.5px] text-mute">{l}</dt>
      <dd className="mt-0.5">
        <span className="num text-[1.3rem] text-slate">{v}</span>
        {u && <span className="text-[12.5px] text-mute"> {u}</span>}
      </dd>
    </div>
  );
}

const inkOfStep = (s: Step) => (s.m === "int" || s.m === "golan" ? stripes(s)[2] : stripes(s)[1]);

/** The route drawn in its own colours. Needs no map tiles, so it is there without reception too. */
function RouteMap({ route, d, dir, me, near, className }: { route: Route; d: number; dir: 1 | -1; me: P | null; near: boolean; className: string }) {
  const g = useMemo(() => {
    const k = Math.cos((route.line[0][1] * Math.PI) / 180);
    const xs = route.line.map((p) => p[0] * k),
      ys = route.line.map((p) => -p[1]);
    const x0 = Math.min(...xs),
      y0 = Math.min(...ys),
      w = Math.max(...xs) - x0,
      h = Math.max(...ys) - y0;
    const s = Math.min(320 / (w || 1e-6), 180 / (h || 1e-6));
    const at = (p: P): P => [(p[0] * k - x0) * s + (360 - w * s) / 2, (-p[1] - y0) * s + (220 - h * s) / 2];
    const path = (l: P[]) => l.map((p, i) => `${i ? "L" : "M"}${at(p).map((v) => v.toFixed(1)).join(" ")}`).join("");
    return { at, all: path(route.line), parts: route.steps.map((x) => ({ d: path(x.line), c: inkOfStep(x) })), perKm: (s / 111.2) as number };
  }, [route]);
  const [x, y] = g.at(pointAt(route, d));
  const ahead = g.at(pointAt(route, d + dir * Math.min(0.06, route.km / 60)));
  const turn = (Math.atan2(ahead[1] - y, ahead[0] - x) * 180) / Math.PI;
  const mePt = me ? g.at(me) : null;
  // On the trail: zoom in to about a kilometre around you.
  const zoom = near ? Math.max(1, Math.min(8, 200 / (g.perKm * 1.6))) : 1;
  return (
    <svg viewBox="0 0 360 220" className={`w-full ${className}`} role="img" aria-label="קו המסלול בצבעי הסימון">
      <g style={{ transform: `translate(180px,110px) scale(${zoom}) translate(${-(zoom > 1 ? x : 180)}px,${-(zoom > 1 ? y : 110)}px)`, transition: "transform .9s cubic-bezier(.22,1,.36,1)" }}>
        <path d={g.all} fill="none" stroke="#fff" strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {g.parts.map((p, i) => (
          <path key={i} d={p.d} fill="none" stroke={p.c} strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        ))}
        {mePt && (
          <g transform={`translate(${mePt[0]} ${mePt[1]}) scale(${1 / zoom})`}>
            <circle r="6" fill="#3E7CB1" stroke="#fff" strokeWidth="2.5" />
          </g>
        )}
        <g transform={`translate(${x} ${y}) scale(${1 / zoom})`}>
          <circle r="17" fill="#253C40" opacity=".14" className="walk-pulse" />
          <circle r="10.5" fill="#253C40" stroke="#fff" strokeWidth="3" />
          <path d="M-3 -4.2 4.6 0-3 4.2Z" fill="#fff" transform={`rotate(${turn})`} />
        </g>
      </g>
    </svg>
  );
}

/** The climb of the route in the colours of its marks. At home a finger on it walks the route. */
function Ribbon({ route, d, onMove }: { route: Route; d: number; onMove?: (d: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const W = 360,
    H = 56;
  const g = useMemo(() => {
    const p = route.h?.p?.length ? route.h.p : [0, 0];
    const lo = Math.min(...p),
      hi = Math.max(...p, lo + 80);
    const y = (km: number) => H - 9 - (((heightAt(route, km) ?? lo) - lo) / (hi - lo)) * (H - 16);
    const X = (km: number) => W - (km / route.km) * W;
    return {
      X,
      y,
      parts: route.steps.map((s) => {
        const n = Math.max(2, Math.ceil(((s.to - s.from) / route.km) * 70));
        const pts = Array.from({ length: n + 1 }, (_, i) => s.from + ((s.to - s.from) * i) / n);
        return { c: inkOfStep(s), d: `M${X(s.from).toFixed(1)} ${H}` + pts.map((k) => `L${X(k).toFixed(1)} ${y(k).toFixed(1)}`).join("") + `L${X(s.to).toFixed(1)} ${H}Z` };
      }),
    };
  }, [route]);
  const move = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    onMove?.(Math.max(0, Math.min(1, (r.right - e.clientX) / r.width)) * route.km);
  };
  const nudge = (e: React.KeyboardEvent) => {
    const s = e.key === "ArrowLeft" ? 1 : e.key === "ArrowRight" ? -1 : 0;
    if (!s || !onMove) return;
    e.preventDefault();
    onMove(Math.max(0, Math.min(route.km, d + (s * route.km) / 40)));
  };
  return (
    <div
      ref={box}
      className={`relative h-14 shrink-0 select-none overflow-hidden rounded-2xl bg-slate/[.05] ${onMove ? "cursor-ew-resize" : ""}`}
      style={{ touchAction: "none" }}
      {...(onMove && {
        role: "slider",
        tabIndex: 0,
        "aria-label": "התקדמות לאורך המסלול",
        "aria-valuemin": 0,
        "aria-valuemax": +route.km.toFixed(1),
        "aria-valuenow": +d.toFixed(1),
        "aria-valuetext": `${formatKm(d)} קילומטר מההתחלה, ${label(nowAt(route, d).step)}`,
        onKeyDown: nudge,
        onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          move(e);
        },
        onPointerMove: (e: React.PointerEvent) => e.buttons && move(e),
      })}
    >
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-full w-full" aria-hidden="true">
        {g.parts.map((p, i) => (
          <path key={i} d={p.d} fill={p.c} />
        ))}
        <rect x={g.X(d)} y="0" width={Math.max(0, W - g.X(d))} height={H} fill="#FBFAF6" opacity=".62" />
      </svg>
      <span aria-hidden="true" className="absolute inset-y-0 w-[3px] -translate-x-1/2 rounded-full bg-slate shadow-[0_0_0_2px_#fff]" style={{ left: `${(1 - d / route.km) * 100}%` }} />
    </div>
  );
}
