"use client";
import { useEffect } from "react";
import { Backpack } from "@/components/brand";

/** A screen that failed. The journal is on the device and is not touched. */
export default function Failed({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="mx-auto grid min-h-[80dvh] max-w-sm content-center justify-items-center px-6 text-center" role="alert">
      <Backpack size={96} />
      <h1 className="mt-6 text-[2rem] leading-tight text-slate">משהו נתקע</h1>
      <p className="mt-2 text-[16px] text-mute">היומן שלכם שמור. נסו לפתוח את המסך שוב.</p>
      <button onClick={reset} className="btn btn-primary mt-7 min-h-[52px] w-full">
        ניסיון נוסף
      </button>
      {/* A full load on purpose: it starts the app afresh. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="btn mt-2.5 min-h-[52px] w-full bg-cream text-slate">
        למפה
      </a>
    </div>
  );
}
