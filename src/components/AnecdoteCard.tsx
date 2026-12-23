"use client";
import { useEffect, useRef, useState } from "react";
import { type Anecdote, anecdotesFor } from "@/lib/anecdotes";

/** "רוצים אנקדוטה?" — a short true story about the place, told when asked. Another tap tells the next one. */
export default function AnecdoteCard({ id }: { id: string }) {
  const [list, setList] = useState<Anecdote[] | null>(null);
  const [at, setAt] = useState(-1);
  const [failed, setFailed] = useState(false);
  const story = useRef<HTMLDivElement>(null);
  const told = useRef(id);
  useEffect(() => {
    told.current = id;
    setList(null);
    setAt(-1);
    setFailed(false);
  }, [id]);
  // The button that was tapped is gone: the story takes the focus, and a screen reader reads it.
  useEffect(() => {
    if (at >= 0) story.current?.focus({ preventScroll: true });
  }, [at]);

  const ask = async () => {
    setFailed(false);
    try {
      const l = list ?? (await anecdotesFor(id));
      if (told.current !== id) return;
      if (!l.length) return setFailed(true);
      setList(l);
      setAt((i) => (i + 1) % l.length);
    } catch {
      if (told.current === id) setFailed(true);
    }
  };
  const now = list?.[at];

  return (
    <section className="mt-4 overflow-hidden rounded-[26px] bg-cream" aria-label="אנקדוטה">
      {!now ? (
        <button onClick={ask} className="flex min-h-[72px] w-full items-center gap-4 px-5 py-4 text-start transition-colors active:bg-dune/60">
          <Bubble />
          <span className="min-w-0 flex-1">
            <span className="font-display block text-[1.2rem] leading-tight text-slate">רוצים אנקדוטה?</span>
            <span className="mt-0.5 block text-[14px] text-mute" role={failed ? "alert" : undefined}>
              {failed ? "לא נטען. בדקו את החיבור ונסו שוב." : "סיפור קטן על המקום הזה"}
            </span>
          </span>
        </button>
      ) : (
        <div className="story-open">
          <div className="min-h-0 overflow-hidden">
            <div key={at} ref={story} tabIndex={-1} className="story-in px-5 pb-1 pt-5 outline-none">
              <p className="mb-1.5 flex items-start gap-1.5 text-[14.5px] font-bold leading-snug text-olive-ink">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" className="mt-0.5 shrink-0" aria-hidden="true">
                  <path d="M12 21c4.5-5 7-8.4 7-11.5a7 7 0 0 0-14 0C5 12.6 7.5 16 12 21Z" />
                  <circle cx="12" cy="9.5" r="2.3" />
                </svg>
                {now.tie}
              </p>
              <h2 className="text-balance text-[1.45rem] leading-tight text-slate">{now.title}</h2>
              <p className="mt-2 text-pretty text-[1.03rem] leading-relaxed text-ink">{now.text}</p>
            </div>
            <div className="px-3 pb-3">
              {list.length > 1 ? (
                <button onClick={ask} className="min-h-[44px] px-2 text-[15px] font-bold text-olive-ink">
                  עוד אחת
                </button>
              ) : (
                <div className="h-2" />
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function Bubble() {
  return (
    <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-olive text-white">
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 4c4.7 0 8.5 3.1 8.5 7s-3.8 7-8.5 7c-.9 0-1.8-.1-2.6-.3L5 20l.9-3.6C4.4 15.1 3.5 13.2 3.5 11c0-3.9 3.8-7 8.5-7Z" />
        <path d="M8.5 9.7h7M8.5 12.7h4.5" />
      </svg>
    </span>
  );
}
