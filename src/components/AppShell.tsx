"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAppState, useHydrated } from "@/lib/store";
import { LogoMark } from "./brand";
import AchievementToast from "./AchievementToast";
import Signature from "./Signature";
import Onboarding from "./Onboarding";
import Splash from "./Splash";
import { useSoftNav } from "@/lib/openTrail";
import dynamic from "next/dynamic";

const Sync = dynamic(() => import("./Sync"), { ssr: false });

const MapScreen = dynamic(() => import("./MapScreen"), { ssr: false });

const NAV = [
  { href: "/", label: "המפה", match: (p: string) => p === "/" },
  { href: "/trails", label: "השבילים", match: (p: string) => p.startsWith("/trails") },
  { href: "/journal", label: "היומן", match: (p: string) => p.startsWith("/journal") },
  { href: "/profile", label: "הדרכון", match: (p: string) => p.startsWith("/profile") || p.startsWith("/social") || p.startsWith("/credits") || p.startsWith("/privacy") },
];

/**
 * The first visit runs before the service worker does, so the parts loaded on demand (the map above all) would be
 * missing without a network. Once things are quiet, load them and tell the worker to keep whatever this visit used.
 */
function keepForOffline() {
  if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
  const t = setTimeout(async () => {
    await Promise.all([import("./MapScreen"), import("./TrailMap"), import("./Sync")]).catch(() => {});
    const reg = await navigator.serviceWorker.ready.catch(() => null);
    const used = performance.getEntriesByType("resource").map((e) => e.name).filter((u) => u.startsWith(`${location.origin}/_next/static/`) || u.startsWith(`${location.origin}/maplibre/`));
    reg?.active?.postMessage({ keep: [...new Set(used)] });
  }, 4000);
  return () => clearTimeout(t);
}

const SPLASH_KEY = "ebh:splash-seen";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname() || "/";
  const hydrated = useHydrated();
  const { onboarded } = useAppState();
  const bare = path.startsWith("/share");
  const [splash, setSplash] = useState<boolean | null>(null);

  useEffect(() => {
    // Plays every time the app is opened (once per session), not on in-app navigation.
    try {
      setSplash(!sessionStorage.getItem(SPLASH_KEY));
    } catch {
      setSplash(true);
    }
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js").catch(() => {});
    return keepForOffline();
  }, []);
  const [mapOpened, setMapOpened] = useState(path === "/");
  if (path === "/" && !mapOpened) setMapOpened(true);
  const endSplash = useCallback(() => {
    try {
      sessionStorage.setItem(SPLASH_KEY, "1");
    } catch {
      /* ignore */
    }
    setSplash(false);
  }, []);

  if (bare) return <>{children}</>;
  if (!hydrated || splash === null) return <div className="min-h-dvh" style={{ background: "#C6E3F1" }} />;

  return (
    <>
      {!onboarded ? (
        <Onboarding />
      ) : (
        <div className="min-h-dvh">
          {/* Desktop: a slim top bar */}
          <header className="hidden lg:flex fixed top-0 inset-x-0 z-nav items-center justify-between px-8 h-16 nav-surface-top">
            <Link href="/" aria-label="אל בורות המים" className="flex items-center gap-2.5">
              <LogoMark size={36} />
              <span className="font-display text-[1.2rem] text-slate">אל בורות המים</span>
            </Link>
            <NavTabs path={path} />
          </header>

          {/* Every scrolling screen clears the bottom bar so its last item stays reachable; the map docks to it itself. */}
          {mapOpened && (
            <div role={path === "/" ? "main" : undefined}>
              <MapScreen active={path === "/"} />
            </div>
          )}
          {path === "/" ? (
            <div data-path="/">{children}</div>
          ) : (
            <main key={path} data-path={path} className="page-bottom flex min-h-dvh flex-col lg:pt-16">
              <div className="w-full flex-1">{children}</div>
              {/* On a trail the action button floats above the bar; the signature ends above it. */}
              {!path.startsWith("/walk") && <Signature className={/^\/trails\/./.test(path) ? "max-lg:pb-20" : ""} />}
            </main>
          )}

          {/* Mobile: a full-width bar docked to the bottom edge, above the home indicator */}
          <nav aria-label="ניווט ראשי" className="lg:hidden tabbar glass z-nav">
            <NavTabs path={path} />
          </nav>
          <AchievementToast />
          <Sync />
        </div>
      )}
      {splash && <Splash onDone={endSplash} />}
    </>
  );
}

/** Four text tabs on clear glass; the selected one is a red drop. It moves the moment you tap (not after the page
 *  renders) with a compositor-only transform animation: stretches across to the new tab like liquid, then settles. */
function NavTabs({ path }: { path: string }) {
  const routeActive = Math.max(0, NAV.findIndex((n) => n.match(path)));
  const [active, setActive] = useState(routeActive);
  const drop = useRef<HTMLLIElement>(null);
  const go = useSoftNav();
  const shown = useRef(routeActive);

  const moveTo = useCallback((i: number) => {
    const el = drop.current;
    const from = shown.current;
    shown.current = i;
    setActive(i);
    if (!el || from === i) return;
    const lo = Math.min(from, i),
      hi = Math.max(from, i);
    const pos = (k: number, scale = 1) => `translateX(${-k * 100}%) scaleX(${scale})`;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.style.transform = pos(i);
    if (reduce) return;
    el.getAnimations().forEach((a) => a.cancel());
    el.animate(
      [
        { transform: pos(from), offset: 0 },
        { transform: pos(lo, hi - lo + 1), offset: 0.42 },
        { transform: pos(i, 1.06), offset: 0.78 },
        { transform: pos(i), offset: 1 },
      ],
      { duration: 520, easing: "cubic-bezier(.25,.8,.35,1)" },
    );
  }, []);

  // Route changed some other way (back button, a link elsewhere): follow it.
  useEffect(() => {
    if (routeActive !== shown.current) moveTo(routeActive);
  }, [routeActive, moveTo]);

  return (
    <ul className="relative grid grid-cols-4 h-full lg:h-11 lg:w-[440px] lg:rounded-full lg:bg-slate/[.05] lg:p-1">
      <li ref={drop} aria-hidden="true" className="nav-indicator lg:!top-1 lg:!bottom-1" style={{ transform: `translateX(${-routeActive * 100}%)` }} />
      {NAV.map((n, i) => (
        <li key={n.href} className="relative">
          <Link
            href={n.href}
            aria-current={i === active ? "page" : undefined}
            onPointerDown={() => moveTo(i)}
            onClick={(e) => {
              moveTo(i);
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || n.href === path) return;
              e.preventDefault();
              go(n.href, i > routeActive ? "left" : "right");
            }}
            className={`flex h-full items-center justify-center text-[15px] lg:text-[14px] font-semibold transition-colors duration-200 ${i === active ? "text-white" : "text-slate/85 hover:text-slate"}`}
          >
            {n.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
