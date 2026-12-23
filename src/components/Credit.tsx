"use client";
import { useEffect, useId, useRef, useState } from "react";
import { readCredit } from "@/lib/licence";
import type { Photo } from "@/lib/types";

/** Open on tap; closed by a tap elsewhere or Escape. */
function useOpen() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const out = (e: Event) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", out, true);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", out, true);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return { open, setOpen, box };
}

const A = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className="credit-link">
    {children}
  </a>
);

/**
 * The map's credit: one tiny line of glass that is always readable, as the map's licences ask, and opens into the
 * full credit on a tap. `lineOnly` is for our own drawing of a route, which uses OpenStreetMap's data but not its map.
 */
export function MapCredit({ className = "", lineOnly = false, tiles = "vector" }: { className?: string; lineOnly?: boolean; tiles?: "vector" | "osm" }) {
  const { open, setOpen, box } = useOpen();
  const id = useId();
  const own = lineOnly || tiles === "osm";
  return (
    <div ref={box} dir="ltr" className={`credit credit-map ${className}`}>
      {open ? (
        <p id={id} className="credit-open glass">
          <A href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</A>
          {!own && (
            <>
              <A href="https://openmaptiles.org">© OpenMapTiles</A>
              <A href="https://openfreemap.org">OpenFreeMap</A>
            </>
          )}
        </p>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="credit-pill glass" aria-expanded={false} aria-label="מקורות המפה: OpenStreetMap">
          © OpenStreetMap{!own && " · OpenMapTiles"}
        </button>
      )}
    </div>
  );
}

/** A photo's credit: a small glass dot on it that opens into who took it and under which licence. */
export function PhotoCredit({ photos, className = "" }: { photos: (Photo | null | undefined)[]; className?: string }) {
  const { open, setOpen, box } = useOpen();
  const list = photos.filter((p): p is Photo => !!p?.credit);
  if (!list.length) return null;
  return (
    <div ref={box} className={`credit ${className}`}>
      {open ? (
        <div className="credit-open glass" dir="ltr">
          {list.map((p) => {
            const c = readCredit(p.credit);
            return (
              <p key={p.url}>
                <A href={p.page ?? p.url}>{c.author}</A>
                {c.licence && (c.url ? <A href={c.url}>{c.licence}</A> : <span>{c.licence}</span>)}
              </p>
            );
          })}
          <p dir="rtl">Wikimedia Commons, נחתך להתאמה</p>
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="credit-dot glass-dark" aria-expanded={false} aria-label={list.length > 1 ? "מי צילם את התמונות" : "מי צילם"}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="M12 11v6M12 7h.01" />
          </svg>
        </button>
      )}
    </div>
  );
}
