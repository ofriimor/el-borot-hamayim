"use client";
import { useEffect, useRef, useState } from "react";
import { canRecord, MAX_SECONDS, record, type Recording } from "@/lib/guide/record";

/** One field for words, and a microphone when the voice service is on. Recording takes the place of the field. */
export default function Composer({ voice, ready, busy, began, onText, onVoice, onTrouble }: { voice: boolean; ready: boolean; busy: boolean; began: boolean; onText: (t: string) => void; onVoice: (wav: string) => void; onTrouble: (say: string) => void }) {
  const [text, setText] = useState("");
  const [sec, setSec] = useState<number | null>(null);
  const [mic, setMic] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const live = useRef<Recording | null>(null);
  const opening = useRef(false);
  const gone = useRef(false);
  useEffect(() => setMic(voice && canRecord()), [voice]);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      live.current?.cancel();
    };
  }, []);

  // The field grows with what is written, up to four lines.
  useEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 116)}px`;
  }, [text, sec]);

  const send = () => {
    const t = text.trim();
    if (!t || !ready || busy) return;
    setText("");
    onText(t);
  };
  async function start() {
    if (opening.current || busy) return;
    opening.current = true;
    try {
      const r = await record();
      if (gone.current) return r.cancel();
      live.current = r;
      setSec(0);
    } catch {
      onTrouble("אין גישה למיקרופון. אפשר לאשר אותו בהגדרות הדפדפן, או לכתוב.");
    } finally {
      opening.current = false;
    }
  }
  const stop = async (keep: boolean) => {
    const r = live.current;
    live.current = null;
    setSec(null);
    if (!r) return;
    if (!keep) return r.cancel();
    const wav = await r.stop().catch(() => null);
    if (gone.current) return;
    if (wav) onVoice(wav);
    else onTrouble("לא שמענו כלום. נסו שוב, קרוב יותר לטלפון.");
  };
  const finish = useRef(stop);
  finish.current = stop;
  const recording = sec != null;
  useEffect(() => {
    if (!recording) return;
    const t0 = Date.now();
    const i = setInterval(() => {
      const s = Math.floor((Date.now() - t0) / 1000);
      setSec(s);
      if (s >= MAX_SECONDS) void finish.current(true);
    }, 250);
    return () => clearInterval(i);
  }, [recording]);

  return (
    <div className="mx-auto w-full max-w-3xl px-3 pb-[max(.75rem,var(--safe-bottom))] pt-1 lg:px-8 lg:pb-5">
      <div className="flex items-end bg-white shadow-[0_8px_26px_-12px_rgba(37,60,64,.3),inset_0_0_0_1px_rgba(37,60,64,.07)] gap-1.5 rounded-[30px] p-1.5">
        {recording ? (
          <>
            <button onClick={() => stop(false)} className="min-h-[48px] shrink-0 rounded-full px-3 text-[15px] font-semibold text-slate sm:px-4">
              ביטול
            </button>
            <p className="flex min-h-[48px] min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap text-[14.5px] sm:text-[16px] font-semibold text-slate" role="status">
              <span className="guide-live shrink-0 max-[359px]:hidden" aria-hidden="true" />
              מקשיבים <span className="num" aria-hidden="true">{`0:${String(sec).padStart(2, "0")}`}</span>
            </p>
            <button onClick={() => stop(true)} className="btn btn-primary min-h-[48px] shrink-0 !px-4 sm:!px-5">
              שליחה
            </button>
          </>
        ) : (
          <>
            <label htmlFor="guide-q" className="sr-only">
              הודעה לנעמי
            </label>
            <textarea
              id="guide-q"
              ref={field}
              rows={1}
              maxLength={600}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                e.preventDefault();
                send();
              }}
              enterKeyHint="send"
              placeholder="כתבו לנעמי"
              className="block min-h-[48px] min-w-0 flex-1 resize-none bg-transparent px-4 py-[13px] text-[16px] leading-[22px] text-ink outline-none placeholder:text-faint"
            />
            {mic && !text.trim() ? (
              <button onClick={start} disabled={busy || !ready} className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-red text-white transition-transform active:scale-95 disabled:opacity-45" aria-label="הקלטה">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
                </svg>
              </button>
            ) : (
              <button onClick={send} disabled={busy || !ready || !text.trim()} className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-red text-white transition-transform active:scale-95 disabled:opacity-45" aria-label="שליחה">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 19V5m0 0-6 6m6-6 6 6" />
                </svg>
              </button>
            )}
          </>
        )}
      </div>
      {voice && !began && <p className="mt-2 text-center text-[12.5px] text-mute">נעמי היא בינה מלאכותית. ההודעות וההקלטות נשלחות ל־Gemini של Google.</p>}
    </div>
  );
}
