"use client";
import { useMemo } from "react";
import { useTrailData } from "@/lib/data";
import { actions } from "@/lib/store";
import { Backpack, Landscape } from "./brand";

/** One screen, first launch only: a real trail photo, the pack, one line, one button. */
export default function Onboarding() {
  const { data } = useTrailData();
  const photo = useMemo(() => data?.trails.find((t) => t.id === "golan-trail" && t.photo)?.photo ?? data?.trails.find((t) => t.kind !== "local" && t.photo)?.photo ?? null, [data]);

  return (
    <div className="fixed inset-0 overflow-hidden tile-sky">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo.url} alt="" className="absolute inset-0 h-full w-full object-cover rise" style={{ animationDuration: "1.2s" }} />
      ) : (
        <Landscape palette="center" seed={11} className="absolute inset-x-0 bottom-0 h-[70%] w-full" animated />
      )}
      <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(220,235,241,.0) 0%, rgba(30,22,17,.0) 45%, rgba(30,22,17,.45) 100%)" }} />
      <div className="absolute inset-x-3 bottom-[calc(var(--safe-bottom)+0.75rem)] max-w-lg mx-auto">
        <div className="glass rounded-[34px] p-6 rise">
          <div className="flex items-center gap-3">
            <Backpack size={58} className="shrink-0" />
            <div>
              <div className="text-[13px] font-semibold text-slate/65">אל בורות המים</div>
              <h1 className="text-[1.95rem] leading-[1.05] text-slate">דרכון הטיולים של ישראל</h1>
            </div>
          </div>
          <p className="mt-3 text-[15px] leading-relaxed text-slate/75">סמנו כל מסלול שעשיתם, אספו מוצ׳ילות, וראו את הארץ מתמלאת.</p>
          <button className="btn btn-primary w-full mt-5 min-h-[56px] text-[1.05rem]" onClick={() => actions.completeOnboarding()}>
            יוצאים לדרך
          </button>
        </div>
        {photo && <p className="mt-2 text-center text-[10px] text-white/70 drop-shadow">צילום: {photo.credit}</p>}
      </div>
    </div>
  );
}
