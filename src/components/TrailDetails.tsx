"use client";
import Link from "next/link";
import { useOpenTrail, useSoftNav } from "@/lib/openTrail";
import { isLoop } from "@/lib/filters";
import { trailGrade } from "@/lib/difficulty";
import { formatKm } from "@/lib/geo";
import { inkOf, markingInk } from "@/lib/marks";
import { trailMinutes } from "@/lib/trailFacts";
import type { FlowPart, Trail, WayKind } from "@/lib/types";
import { clock, latestStart } from "@/lib/walk";
import { DifficultyTag } from "./Difficulty";
import TrailMarkingFlow, { BlazeTile } from "./TrailMarkingFlow";
import { kmText } from "./TrailRow";

const H2 = "text-[1.35rem] text-slate";

/** Everything below the headline numbers: what to follow, character, safety, how to get there and other ways to
 *  walk the same place. Shared by the trail page and the expanded map sheet, so both read the same. */
export default function TrailDetails({ trail, trails }: { trail: Trail; trails: Trail[] }) {
  const loop = isLoop(trail);
  return (
    <>
      {trail.border && (
        <section className="mt-6 rounded-[22px] bg-cream px-5 py-4 text-slate" aria-label="הקו הירוק">
          <div className="flex items-center gap-3">
            <svg viewBox="0 0 30 12" width="30" height="12" aria-hidden="true" className="shrink-0">
              <path d="M1 6h28" stroke="#7E906A" strokeWidth="4" strokeLinecap="round" strokeDasharray="6 6" />
            </svg>
            <h2 className="text-[1.05rem] leading-snug">{trail.border.title}</h2>
          </div>
          <p className="mt-1.5 text-[15px] leading-relaxed text-ink">{trail.border.text}</p>
        </section>
      )}
      <WalkCard trail={trail} />
      {trail.flow && trail.flow.length > 1 ? (
        <section className="mt-7">
          <h2 className={H2}>לפי איזה סימון הולכים</h2>
          <div className="mt-3">
            <TrailMarkingFlow flow={trail.flow} />
          </div>
        </section>
      ) : (
        trail.marking && (
          <div className="mt-6 flex items-center gap-3">
            <h2 className="text-[15px] font-semibold text-mute">סימון</h2>
            <span className="flex items-center gap-2 rounded-2xl bg-white py-1.5 pe-3 ps-2 text-[14.5px] font-semibold text-slate">
              <BlazeTile m={trail.marking} size={30} />
              {trail.marking.he}
            </span>
          </div>
        )
      )}
      <Characteristics trail={trail} loop={loop} />
      {trail.partial && (
        <p className="mt-4 text-[15px] leading-relaxed text-ink">
          {trail.partial.note && `${trail.partial.note} `}
          במפה מסומנים <span className="num">{trail.partial.mapped}</span> מתוך כ־<span className="num">{trail.partial.of}</span> ק״מ.
        </p>
      )}

      {trail.description && (
        <section className="mt-7">
          <h2 className={H2}>על המסלול</h2>
          <p className="mt-2 text-[16px] leading-relaxed text-ink">{trail.description}</p>
        </section>
      )}

      <OnTheWay trail={trail} />

      <section className="mt-7">
        <h2 className={H2}>חשוב לדעת</h2>
        {trail.safety && <p className="mt-2 text-[16px] leading-relaxed text-ink">{trail.safety}</p>}
        <p className={trail.safety ? "mt-1.5 text-[14px] leading-relaxed text-mute" : "mt-2 text-[16px] leading-relaxed text-ink"}>לפני שיוצאים בודקים מזג אוויר, שטחי אש ושהמסלול פתוח.</p>
        <Safety trail={trail} />
      </section>

      <Access trail={trail} loop={loop} />
      <Variants trail={trail} trails={trails} />
    </>
  );
}

const CALL: [string, string][] = [
  ["100", "משטרה"],
  ["101", "מד״א"],
  ["102", "כיבוי"],
  ["*3639", "רשות הטבע"],
];

/** Who to call, and the official pages to check on the morning of the walk. */
function Safety({ trail }: { trail: Trail }) {
  const out = "inline-flex min-h-[44px] items-center underline decoration-slate/30 underline-offset-4";
  return (
    <>
      <ul className="mt-3 grid grid-cols-4 overflow-hidden rounded-[22px] bg-white" aria-label="מספרי חירום">
        {CALL.map(([n, l]) => (
          <li key={n} className="border-s border-rule first:border-0">
            <a href={`tel:${n}`} className="grid min-h-[64px] place-content-center text-center active:bg-slate/5">
              <span dir="ltr" className="num text-[1.15rem] leading-none text-slate">
                {n}
              </span>
              <span className="mt-1.5 whitespace-nowrap text-[12px] text-mute max-[359px]:text-[11px]">{l}</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-1 flex flex-wrap gap-x-4 text-[14px] font-semibold text-slate">
        <a className={out} href="https://ims.gov.il/he/IMSWarnings" target="_blank" rel="noreferrer">
          אזהרות מזג אוויר
        </a>
        <a className={out} href="https://www.parks.org.il/" target="_blank" rel="noreferrer">
          רשות הטבע
        </a>
        <a className={out} href="https://www.kkl.org.il/recreation-and-tours/messages/" target="_blank" rel="noreferrer">
          הודעות קק״ל
        </a>
        <Link className={out} href={`/contact?trail=${encodeURIComponent(trail.id)}`}>
          מצאתם טעות?
        </Link>
      </p>
    </>
  );
}

/** The way into the walking companion, itself painted like the route: one mark, its colour changing along the way. */
function WalkCard({ trail }: { trail: Trail }) {
  const go = useSoftNav();
  const lines = trail.lines.length ? trail.lines : trail.shape ?? [];
  if (trail.kind !== "local" || lines.length !== 1) return null;
  const flow: FlowPart[] = trail.flow?.length ? trail.flow : [[null, 1]];
  const plain = !trail.flow?.length && trail.marking ? markingInk(trail.marking) : null;
  const total = flow.reduce((a, [, km]) => a + km, 0);
  const min = trailMinutes(trail);
  const now = new Date();
  return (
    <Link
      href={`/walk/${trail.id}`}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        go(`/walk/${trail.id}`);
      }}
      className="group mt-7 block overflow-hidden rounded-[26px] bg-white shadow-[0_16px_30px_-22px_rgba(37,60,64,.7)] transition-transform duration-300 active:scale-[.98]">
      <span className="flex items-center gap-3 px-5 pb-3.5 pt-4">
        <span className="min-w-0 flex-1 font-display text-[1.6rem] font-extrabold leading-none text-slate">לכו לפי הצבע</span>
        <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-slate text-white transition-transform duration-300 group-active:-translate-x-1">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5m6-6-6 6 6 6" />
          </svg>
        </span>
      </span>
      {/* Each colour ends in an arrow that points into the next one. */}
      <span aria-hidden="true" className="relative flex h-14">
        {flow.map(([m, km], i) => (
          <span key={i} style={{ flexGrow: Math.max(km / total, 0.06), flexBasis: i ? 14 : 0, position: "relative", zIndex: flow.length - i, background: plain ?? inkOf(m), marginInlineStart: i ? -14 : 0, clipPath: i < flow.length - 1 ? "polygon(14px 0, 100% 0, 100% 100%, 14px 100%, 0 50%)" : undefined }} />
        ))}
      </span>
      <span className="block px-5 pb-4 pt-3 text-[14.5px] leading-snug text-mute">
        המסך הופך לסימון, ומתחלף יחד עם השביל.
        {min != null && trail.start && (
          <>
            {" "}
            היום יוצאים עד <b className="num text-slate">{clock(latestStart(now, trail.start, min))}</b> ומסיימים באור.
          </>
        )}
      </span>
    </Link>
  );
}

const KIND: Record<WayKind, string> = { spring: "מעיין", pool: "גב מים", fall: "מפל", peak: "פסגה", cave: "מערה", beach: "חוף", view: "תצפית", camp: "חניון לילה", museum: "מוזיאון", site: "אתר עתיק", water: "ברז מים" };
const DOT: Record<WayKind, string> = { spring: "#3E7CB1", pool: "#3E7CB1", fall: "#3E7CB1", water: "#3E7CB1", beach: "#3E7CB1", peak: "#B88157", cave: "#B88157", site: "#B88157", museum: "#B88157", view: "#D34C5B", camp: "#7E906A" };

/** The places along a segment, in walking order, each with its distance from the start. */
function OnTheWay({ trail }: { trail: Trail }) {
  const way = trail.way ?? [];
  const taps = trail.taps ?? 0;
  if (!way.length && !taps) return null;
  return (
    <section className="mt-7">
      <h2 className={H2}>מה בדרך</h2>
      {way.length > 0 && (
        <ol className="relative mt-3 rounded-[22px] bg-white px-4 py-2 before:absolute before:bottom-7 before:right-[25px] before:top-7 before:w-0.5 before:bg-rule">
          {way.map(([k, name, km], i) => (
            <li key={i} className="relative flex min-h-[46px] items-center gap-3.5 py-1.5">
              <span aria-hidden="true" className="z-[1] h-5 w-5 shrink-0 rounded-full border-[5px] border-white" style={{ background: DOT[k], boxShadow: `0 0 0 2px ${DOT[k]}` }} />
              <span className="min-w-0 flex-1 leading-snug">
                <span className="block text-[15px] font-semibold text-slate">{name || KIND[k]}</span>
                {name && !name.startsWith(KIND[k].split(" ")[0]) && <span className="text-[12.5px] text-mute">{KIND[k]}</span>}
              </span>
              <span className="shrink-0 text-[13px] text-mute">
                {km < 0.1 ? "בהתחלה" : <><span className="num text-[15px] text-slate">{formatKm(km, 1)}</span> ק״מ</>}
              </span>
            </li>
          ))}
        </ol>
      )}
      {taps > 0 && <p className="mt-2.5 text-[14px] leading-relaxed text-mute">{taps > 5 ? "יש ברזי מים לאורך הדרך. " : ""}ברז יכול להיות סגור, אז כדאי לצאת עם מספיק מים.</p>}
    </section>
  );
}

function Characteristics({ trail, loop }: { trail: Trail; loop: boolean | null }) {
  const tags: string[] = [];
  if (loop === true) tags.push("מסלול מעגלי");
  if (loop === false) tags.push("מסלול קווי");
  if (trail.multiDay) tags.push("רב־יומי");
  const s = trail.official.seasons;
  if (s?.length) tags.push(s.length >= 4 || s.includes("כל השנה") ? "מתאים בכל השנה" : `עונה מומלצת: ${s.join(", ")}`);
  if (trail.dogs) tags.push("מותר עם כלב");
  if (!tags.length) return null;
  return (
    <ul className="mt-5 flex flex-wrap gap-2">
      {tags.map((t) => (
        <li key={t} className="rounded-full bg-leaf px-3.5 py-2 text-[14px] font-semibold text-olive-ink shadow-[inset_0_0_0_1.5px_rgba(126,144,106,.35)]">
          {t}
        </li>
      ))}
    </ul>
  );
}

const ll = (p: [number, number]) => `${p[1].toFixed(5)},${p[0].toFixed(5)}`;

/** How to get there: one tap to navigation. The point is the route's own start on the map. */
function Access({ trail, loop }: { trail: Trail; loop: boolean | null }) {
  const start = trail.start ?? null;
  if (!start) return null;
  const places: { title: string; name: string | null; p: [number, number] }[] = [{ title: loop ? "התחלה וסיום" : "תחילת המסלול", name: trail.official.start ?? null, p: start }];
  if (trail.end && !loop) places.push({ title: "סוף המסלול", name: trail.official.end ?? null, p: trail.end });
  return (
    <section className="mt-7" aria-label="איך מגיעים">
      <h2 className={H2}>איך מגיעים</h2>
      <div className="mt-3 grid gap-2.5">
        {places.map(({ title, name, p }) => (
          <div key={title} className="flex items-center gap-2 rounded-[20px] bg-cream px-4 py-3">
            <div className="min-w-0 flex-1 leading-snug">
              <div className="text-[15px] font-semibold text-slate">{name ?? title}</div>
              {name && <div className="text-[13px] text-mute">{title}</div>}
            </div>
            <a aria-label={`Waze אל ${name ?? title}`} className="rounded-full bg-slate px-4 min-h-[44px] inline-flex items-center text-[13.5px] font-semibold text-cream" href={`https://waze.com/ul?ll=${ll(p)}&navigate=yes`} target="_blank" rel="noopener noreferrer">
              Waze
            </a>
            <a aria-label={`Google Maps אל ${name ?? title}`} className="rounded-full bg-white px-4 min-h-[44px] inline-flex items-center text-[13.5px] font-semibold text-slate shadow-[inset_0_0_0_1.5px_rgba(37,60,64,.18)]" href={`https://www.google.com/maps/dir/?api=1&destination=${ll(p)}`} target="_blank" rel="noopener noreferrer">
              Google
            </a>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Longer, shorter, circular or one-way: the other routes in the same place. */
function Variants({ trail, trails }: { trail: Trail; trails: Trail[] }) {
  const { open } = useOpenTrail();
  const list = (trail.variants ?? []).map((id) => trails.find((t) => t.id === id)).filter((t): t is Trail => !!t);
  if (!list.length) return null;
  return (
    <section className="mt-7">
      <h2 className={H2}>עוד דרכים ללכת כאן</h2>
      <ul className="mt-3 divide-y divide-rule overflow-hidden rounded-[22px] bg-white">
        {list.map((t) => {
          const g = trailGrade(t);
          const l = isLoop(t);
          return (
            <li key={t.id}>
              <Link href={`/trails/${t.id}`} onClick={(e) => (e.metaKey || e.ctrlKey || e.shiftKey ? undefined : (e.preventDefault(), open(t.id, null)))} className="flex min-h-[64px] items-center gap-3 px-4 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15.5px] font-semibold text-slate">{t.nameHe}</span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-[13px] text-mute">
                    {l != null && <span>{l ? "מעגלי" : "קווי"}</span>}
                    {g && <DifficultyTag grade={g} />}
                  </span>
                </span>
                <span className="shrink-0 text-[13px] text-mute">
                  <span className="num text-[1.15rem] text-slate">{kmText(t) ?? formatKm(0)}</span> ק״מ
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
