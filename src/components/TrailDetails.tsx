"use client";
import Link from "next/link";
import { useOpenTrail, useSoftNav } from "@/lib/openTrail";
import { isLoop } from "@/lib/filters";
import { trailGrade } from "@/lib/difficulty";
import { formatKm } from "@/lib/geo";
import { inkOf, markingInk } from "@/lib/marks";
import { trailMinutes } from "@/lib/trailFacts";
import type { FlowPart, Trail } from "@/lib/types";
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

      <section className="mt-7">
        <h2 className={H2}>חשוב לדעת</h2>
        {trail.safety && <p className="mt-2 text-[16px] leading-relaxed text-ink">{trail.safety}</p>}
        <p className={trail.safety ? "mt-1.5 text-[14px] leading-relaxed text-mute" : "mt-2 text-[16px] leading-relaxed text-ink"}>לפני שיוצאים בודקים מזג אוויר, שטחי אש ושהמסלול פתוח.</p>
      </section>

      <Access trail={trail} loop={loop} />
      <Variants trail={trail} trails={trails} />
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
