"use client";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { during, flow, squash, type Edges, type Flow } from "@/lib/drop";
import { useSoftNav } from "@/lib/openTrail";

export const NAV = [
  { href: "/", label: "המפה", match: (p: string) => p === "/" },
  { href: "/trails", label: "השבילים", match: (p: string) => p.startsWith("/trails") },
  { href: "/journal", label: "היומן", match: (p: string) => p.startsWith("/journal") },
  { href: "/profile", label: "הדרכון", match: (p: string) => p.startsWith("/profile") || p.startsWith("/social") || p.startsWith("/credits") || p.startsWith("/privacy") || p.startsWith("/terms") || p.startsWith("/contact") || p.startsWith("/accessibility") },
];

/**
 * Four tabs on clear glass; the selected one is a red drop. It flows under the finger at once, swells while pressed,
 * follows a finger that slides along the bar, and the tab opens on release. The drop is two round ends and a middle
 * that only ever move and stretch, so its ends stay round and it never waits for the page that is loading.
 */
export default function NavTabs({ path }: { path: string }) {
  const known = NAV.findIndex((n) => n.match(path));
  const route = Math.max(0, known);
  const [active, setActive] = useState(route);
  // A page under no tab (the chat, or an address that doesn't exist) lights none, until one is pressed.
  const lit = known >= 0 || active !== 0;
  const go = useSoftNav();
  const list = useRef<HTMLUListElement>(null);
  const drop = useRef<HTMLLIElement>(null);
  const shown = useRef(route);
  const run = useRef<{ f: Flow; at: number } | null>(null);
  const press = useRef<{ from: number; id: number } | null>(null);

  /** The resting place of tab `i`, in pixels from the left of the bar (the first tab is on the right). */
  const rest = useCallback((i: number) => {
    const w = (list.current?.clientWidth ?? 0) / NAV.length;
    const l = w * (NAV.length - 1 - i);
    return { l: l + 1, r: l + w - 1 };
  }, []);

  const parts = () => [...(drop.current?.children ?? [])] as HTMLElement[];
  /** Both ends and the middle for one moment. */
  const pose = (e: Edges | { l: number; r: number }, h: number) => {
    const r = Math.max(e.r, e.l + h);
    return [`translateX(${e.l}px)`, `translateX(${r - h}px)`, `translateX(${e.l + h / 2}px) scaleX(${Math.max(0, r - e.l - h)})`];
  };

  const settleAt = useCallback(
    (i: number) => {
      const h = drop.current?.clientHeight ?? 0;
      const p = pose(rest(i), h);
      parts().forEach((el, k) => (el.style.transform = p[k]));
    },
    [rest],
  );

  const moveTo = useCallback(
    (i: number) => {
      const el = drop.current;
      const from = shown.current;
      shown.current = i;
      setActive(i);
      if (!el || from === i) return;
      const now = performance.now();
      const start: Edges = run.current ? during(run.current.f, now - run.current.at) : { ...rest(from), vl: 0, vr: 0 };
      settleAt(i);
      parts().forEach((x) => x.getAnimations().forEach((a) => a.cancel()));
      if (matchMedia("(prefers-reduced-motion: reduce)").matches || !el.clientHeight) return;
      const to = rest(i);
      const f = flow(start, to);
      run.current = { f, at: now };
      const h = el.clientHeight;
      const w = to.r - to.l;
      const poses = f.frames.map((e) => ({ p: pose(e, h), s: squash(e.r - e.l, w) }));
      parts().forEach((x, k) => x.animate(poses.map(({ p, s }) => ({ transform: `${p[k]} scaleY(${s})` })), { duration: f.ms, easing: "linear" }));
    },
    [rest, settleAt],
  );

  useLayoutEffect(() => {
    const ul = list.current;
    if (!ul) return;
    const fit = () => {
      run.current = null;
      settleAt(shown.current);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(ul);
    return () => ro.disconnect();
  }, [settleAt]);

  // The screen changed some other way (back button, a link elsewhere): follow it.
  useEffect(() => {
    if (!press.current && route !== shown.current) moveTo(route);
  }, [route, moveTo]);

  const under = (x: number) => {
    const b = list.current!.getBoundingClientRect();
    return Math.max(0, Math.min(NAV.length - 1, Math.floor(((b.right - x) / b.width) * NAV.length)));
  };
  const swell = (on: boolean) => drop.current?.toggleAttribute("data-press", on);
  const open = (i: number) => {
    moveTo(i);
    if (NAV[i].href !== path) go(NAV[i].href, i > route ? "left" : "right");
  };

  return (
    <ul
      ref={list}
      className="relative grid h-full touch-none select-none grid-cols-4 lg:h-[46px] lg:w-[460px] lg:rounded-full lg:bg-white/60 lg:shadow-[inset_0_0_0_1px_rgba(37,60,64,.07)]"
      onPointerDown={(e) => {
        if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const i = under(e.clientX);
        press.current = { from: i, id: e.pointerId };
        swell(true);
        moveTo(i);
      }}
      onPointerMove={(e) => {
        if (press.current?.id !== e.pointerId) return;
        const i = under(e.clientX);
        if (i !== shown.current) moveTo(i);
      }}
      onPointerUp={(e) => {
        const p = press.current;
        if (p?.id !== e.pointerId) return;
        press.current = null;
        swell(false);
        // Lifted on the tab it began on: the link's own click opens it. After a slide there is no click.
        if (shown.current !== p.from) open(shown.current);
      }}
      onPointerCancel={() => {
        press.current = null;
        swell(false);
        moveTo(route);
      }}
      onPointerLeave={(e) => {
        if (press.current?.id !== e.pointerId || e.pointerType !== "mouse") return;
        press.current = null;
        swell(false);
        moveTo(route);
      }}
    >
      <li ref={drop} aria-hidden="true" className={`nav-drop ${lit ? "" : "opacity-0"}`}>
        <i className="nav-end" />
        <i className="nav-end" />
        <i className="nav-mid" />
      </li>
      {NAV.map((n, i) => (
        <li key={n.href} className="relative">
          <Link
            href={n.href}
            draggable={false}
            aria-current={lit && i === active ? "page" : undefined}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              open(i);
            }}
            className={`nav-label flex h-full items-center justify-center text-[15px] font-semibold ${lit && i === active ? "text-white" : "text-slate/85 hover:text-slate"}`}
          >
            {n.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
