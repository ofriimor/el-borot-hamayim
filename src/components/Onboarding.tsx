"use client";
import { useEffect, useMemo, useState } from "react";
import { useTrailData } from "@/lib/data";
import { actions } from "@/lib/store";
import { Backpack } from "./brand";

const PICKS = ["golan-trail", "israel-national-trail", "yam-le-yam", "sovev-kinneret"];

/** First launch only: real trail photos drifting behind the pack, and one button. No copy to read. */
export default function Onboarding() {
  const { data } = useTrailData();
  const photos = useMemo(() => {
    if (!data) return [];
    const long = data.trails.filter((t) => t.kind !== "local" && t.photo);
    const picked = PICKS.map((id) => long.find((t) => t.id === id)).filter(Boolean) as typeof long;
    return [...picked, ...long.filter((t) => !picked.includes(t))].slice(0, 4).map((t) => t.photo!.url);
  }, [data]);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (photos.length < 2) return;
    const id = setInterval(() => setI((n) => (n + 1) % photos.length), 4200);
    return () => clearInterval(id);
  }, [photos.length]);

  return (
    <div className="fixed inset-0 overflow-hidden bg-slate">
      {photos.map((src, n) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={src}
          src={src}
          alt=""
          onError={(e) => (e.currentTarget.style.display = "none")}
          className="absolute inset-0 h-full w-full object-cover"
          style={{
            opacity: n === i ? 1 : 0,
            transform: n === i ? "scale(1.12) translateY(-2%)" : "scale(1)",
            transition: "opacity 1.4s ease, transform 6s linear",
          }}
        />
      ))}
      {/* the photo melts into deep green at the bottom */}
      <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(37,60,64,.35) 0%, rgba(37,60,64,0) 28%, rgba(37,60,64,.15) 52%, rgba(37,60,64,.88) 80%, #253C40 100%)" }} />

      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center px-6 pb-[calc(var(--safe-bottom)+1.5rem)]">
        <div className="relative grid place-items-center">
          <span className="absolute h-[150px] w-[150px] rounded-full bg-sky/35 blur-2xl" />
          <Backpack size={168} className="relative rise drop-shadow-[0_18px_24px_rgba(0,0,0,.35)]" title="אל בורות המים" />
        </div>
        <div className="mt-5 flex gap-1.5" aria-hidden="true">
          {photos.map((src, n) => (
            <span key={src} className={`h-1.5 rounded-full transition-all duration-500 ${n === i ? "w-6 bg-cream" : "w-1.5 bg-cream/40"}`} />
          ))}
        </div>
        <button className="btn btn-primary mt-6 w-full max-w-md min-h-[58px] text-[1.1rem]" onClick={() => actions.completeOnboarding()}>
          יוצאים לדרך
        </button>
      </div>
    </div>
  );
}
