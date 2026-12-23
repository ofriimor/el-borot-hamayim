"use client";
import { useState } from "react";
import { formatKm } from "@/lib/geo";
import { usePhotoTone } from "@/lib/photoTone";
import { distanceFact, durationText, gainFact, splitFact } from "@/lib/trailFacts";
import type { Trail } from "@/lib/types";
import { PhotoCredit } from "./Credit";
import { RouteGlyph, TrailArt } from "./bits";

/** Full-bleed photo that melts into the page in the photo's own tone; the title sits on the melt. */
export function TrailHero({ trail, onBack, children }: { trail: Trail; onBack: () => void; children: React.ReactNode }) {
  const photo = !!trail.photo;
  const outline = trail.lines.length ? trail.lines : trail.shape ?? [];
  const tone = usePhotoTone(trail.photo?.small ?? trail.photo?.url);
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = location.href;
    try {
      if (navigator.share) await navigator.share({ title: trail.nameHe, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      }
    } catch {
      /* dismissed */
    }
  }
  return (
    <header className="relative lg:-mt-16" style={{ ["--tone" as string]: tone }}>
      <div className="relative h-[58vh] min-h-[360px] max-h-[620px]" style={{ background: photo ? tone : "var(--tone)" }}>
        {photo ? (
          <div data-trail-hero className="absolute inset-0 overflow-hidden">
            <TrailArt t={trail} className="absolute inset-0" blaze={false} eager />
          </div>
        ) : outline.length ? (
          // No photo found near this route: its own outline — never a stand-in image of another place.
          <div data-trail-hero className="absolute inset-x-10 top-[calc(var(--safe-top)+4.5rem)] bottom-[30%]" aria-hidden="true">
            <RouteGlyph lines={outline} stroke="#D34C5B" className="h-full w-full" />
          </div>
        ) : null}
        <div data-trail-ink className="absolute inset-0">
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/30 to-transparent" />
        {/* the melt: transparent → the photo's tone */}
        <div className="absolute inset-x-0 bottom-0 h-[75%]" style={{ background: `linear-gradient(to bottom, transparent 0%, color-mix(in srgb, ${tone} 18%, transparent) 25%, color-mix(in srgb, ${tone} 52%, transparent) 55%, color-mix(in srgb, ${tone} 85%, transparent) 82%, ${tone} 100%)` }} />
        <div className="absolute inset-x-4 top-[calc(var(--safe-top)+0.75rem)] z-[2] mx-auto flex max-w-[68rem] items-center justify-between lg:inset-x-8 lg:top-20">
          <button onClick={onBack} className="glass-dark grid h-11 w-11 place-items-center rounded-full" aria-label="חזרה">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </button>
          <button onClick={share} className="glass-dark grid h-11 min-w-11 place-items-center rounded-full px-3" aria-label="שיתוף המסלול">
            {copied ? (
              <span className="text-[13px] font-semibold">הקישור הועתק</span>
            ) : (
              <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v6a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-6" />
              </svg>
            )}
          </button>
        </div>
        <PhotoCredit photos={[trail.photo]} className="absolute bottom-3 left-4 z-[3] lg:left-8" />
        <div className="absolute inset-x-0 bottom-0 z-[1] mx-auto max-w-3xl px-5 pb-10 lg:max-w-6xl lg:px-8">{children}</div>
        </div>
      </div>
      {/* tone → water-blue page */}
      <div aria-hidden="true" className="h-28 -mb-28" style={{ background: `linear-gradient(to bottom, ${tone}, transparent)` }} />
    </header>
  );
}

/** The three numbers that matter, only what is known. */
export function KeyFacts({ trail }: { trail: Trail }) {
  const dist = distanceFact(trail);
  const gain = gainFact(trail);
  const duration = durationText(trail);
  return (
    <dl aria-label="נתוני המסלול" className="-mt-2 grid grid-cols-3 rounded-[24px] bg-cream py-4 text-center shadow-[0_12px_30px_-14px_rgba(0,0,0,.35)]">
      <Fact label="אורך" value={dist ? formatKm(dist.km, dist.km < 20 ? 1 : 0) : null} unit="ק״מ" />
      <Fact label="עלייה" value={gain ? gain.m.toLocaleString("he-IL") : null} unit="מ׳" />
      <Fact label="זמן הליכה" value={duration ? splitFact(duration).num : null} unit={duration ? splitFact(duration).unit : undefined} />
    </dl>
  );
}

function Fact({ label, value, unit }: { label: string; value: string | null; unit?: string; }) {
  return (
    <div className="min-w-0 border-s border-rule first:border-0 px-1">
      <dt className="text-[12px] font-medium text-mute">{label}</dt>
      <dd className="mt-1">
        {value == null ? (
          <span className="num text-[1.3rem] text-faint">—</span>
        ) : (
          <>
            <span className="num signed text-[1.3rem] leading-none text-slate">{value}</span>
            {unit && <span className="ms-1 text-[12px] text-mute">{unit}</span>}
          </>
        )}
      </dd>
    </div>
  );
}
