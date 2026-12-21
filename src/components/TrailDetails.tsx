"use client";
import TrailMarkingFlow from "@/components/TrailMarkingFlow";
import type { Trail } from "@/lib/types";

/** Everything below the headline numbers: marking, character, description, how to get there and more info.
 *  Shared by the trail page and the expanded map sheet, so both read the same. */
export default function TrailDetails({ trail, loop }: { trail: Trail; loop: boolean | null }) {
  const desc = trail.description ?? null;
  return (
    <>
      {trail.marking && (
        <div className="mt-5 flex items-center gap-3">
          <h2 className="text-[13px] font-semibold text-mute">סימון</h2>
          <TrailMarkingFlow steps={[{ m: trail.marking }]} />
        </div>
      )}
      <Characteristics trail={trail} loop={loop} />

      {(desc || trail.wiki) && (
        <section className="mt-7">
          <h2 className="text-[1.35rem] text-slate">על המסלול</h2>
          {desc && <p className="mt-2 text-[16px] leading-relaxed text-ink">{desc}</p>}
          {trail.wiki && (
            <p className="mt-2 text-[16px] leading-relaxed text-ink">
              {trail.wiki.t}{" "}
              <a className="text-[12.5px] text-mute underline underline-offset-2" href={trail.wiki.src} target="_blank" rel="noopener noreferrer">
                ויקיפדיה
              </a>
            </p>
          )}
        </section>
      )}

      <Access trail={trail} loop={loop} />
      <MoreInfo trail={trail} />
    </>
  );
}

export function trailLoop(trail: Trail): boolean | null {
  return trail.startKind === "onroute" || trail.official.circular === true ? true : trail.end ? false : null;
}

function Characteristics({ trail, loop }: { trail: Trail; loop: boolean | null }) {
  const tags: string[] = [];
  if (loop === true) tags.push("מסלול מעגלי");
  if (loop === false) tags.push("מסלול קווי");
  if (trail.multiDay) tags.push("רב־יומי");
  if (trail.official.seasons?.length) tags.push(`עונה מומלצת: ${trail.official.seasons.join(", ")}`);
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
  const places: { title: string; p: [number, number] }[] = [{ title: loop ? "נקודת התחלה" : "תחילת המסלול", p: start }];
  if (trail.end && !loop) places.push({ title: "סוף המסלול", p: trail.end });
  return (
    <section className="mt-7" aria-label="איך מגיעים">
      <h2 className="text-[1.35rem] text-slate">איך מגיעים</h2>
      <div className="mt-3 grid gap-2.5">
        {places.map(({ title, p }) => (
          <div key={title} className="flex items-center gap-2 rounded-[20px] bg-white px-4 py-3 shadow-[0_6px_18px_-10px_rgba(37,60,64,.35),inset_0_0_0_1px_rgba(37,60,64,.06)]">
            <div className="min-w-0 flex-1 text-[15px] font-semibold text-slate">{title}</div>
            <a className="rounded-full bg-slate px-4 min-h-[40px] inline-flex items-center text-[13.5px] font-semibold text-cream" href={`https://waze.com/ul?ll=${ll(p)}&navigate=yes`} target="_blank" rel="noopener noreferrer">
              Waze
            </a>
            <a className="rounded-full bg-white px-4 min-h-[40px] inline-flex items-center text-[13.5px] font-semibold text-slate shadow-[inset_0_0_0_1.5px_rgba(37,60,64,.18)]" href={`https://www.google.com/maps/dir/?api=1&destination=${ll(p)}`} target="_blank" rel="noopener noreferrer">
              Google
            </a>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Outbound links to the big Israeli trail sites — we link, we don't copy their content. */
function MoreInfo({ trail }: { trail: Trail }) {
  const q = encodeURIComponent(trail.nameHe);
  const links = [
    { l: "למטייל", u: `https://www.google.com/search?q=${q}+site%3Alametayel.co.il` },
    { l: "טיולי", u: `https://www.google.com/search?q=${q}+site%3Atiuli.com` },
    { l: "רשות הטבע והגנים", u: `https://www.google.com/search?q=${q}+site%3Aparks.org.il` },
  ];
  return (
    <section className="mt-7" aria-label="עוד על המסלול">
      <h2 className="text-[1.35rem] text-slate">עוד על המסלול</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {links.map((x) => (
          <a key={x.l} href={x.u} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 min-h-[42px] text-[14px] font-semibold text-red-ink shadow-[0_6px_16px_-10px_rgba(211,76,91,.5),inset_0_0_0_1.5px_rgba(211,76,91,.35)]">
            {x.l}
            <svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M7 17 17 7M9 7h8v8" />
            </svg>
          </a>
        ))}
      </div>
    </section>
  );
}
