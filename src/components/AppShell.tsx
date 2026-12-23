"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useHydrated } from "@/lib/store";
import { LogoMark } from "./brand";
import AchievementToast from "./AchievementToast";
import Signature from "./Signature";
import NavTabs from "./NavTabs";
import Splash from "./Splash";
import dynamic from "next/dynamic";

const Sync = dynamic(() => import("./Sync"), { ssr: false });

const MapScreen = dynamic(() => import("./MapScreen"), { ssr: false });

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

/** The main screens end with the signature; the map has it at the end of its list. */
const SIGNED = new Set(["/trails", "/journal", "/profile"]);

const SPLASH_KEY = "ebh:splash-seen";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname() || "/";
  const hydrated = useHydrated();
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
      <div className="min-h-dvh overflow-x-clip">
        {/* Desktop: a slim top bar */}
        <header className="hidden lg:block fixed top-0 inset-x-0 z-nav h-16 nav-surface-top">
          <div className="mx-auto grid h-full max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-6 px-8">
          <Link href="/" aria-label="אל בורות המים" className="flex items-center gap-2.5 justify-self-start">
            <LogoMark size={36} />
            <span className="font-display text-[1.2rem] text-slate">אל בורות המים</span>
          </Link>
          <NavTabs path={path} />
          <Link href="/match" aria-current={path === "/match" ? "page" : undefined} className="flex min-h-[44px] items-center justify-self-end rounded-full bg-slate px-5 text-[14.5px] font-semibold text-white transition-colors hover:bg-[#1d3033]">
            שאלו את Nomi
          </Link>
          </div>
        </header>

        {/* Every scrolling screen clears the bottom bar so its last item stays reachable; the map docks to it itself. */}
        {mapOpened && (
          <div role={path === "/" ? "main" : undefined} data-screen={path === "/" ? "map" : undefined}>
            <MapScreen active={path === "/"} />
          </div>
        )}
        {path === "/" ? (
          <div data-path="/">{children}</div>
        ) : (
          <main key={path} data-screen="page" data-path={path} className="page-bottom flex min-h-dvh flex-col lg:pt-16">
            <div className="w-full flex-1">{children}</div>
            {SIGNED.has(path) && <Signature />}
          </main>
        )}

        {/* Mobile: a full-width bar docked to the bottom edge, above the home indicator */}
        <nav aria-label="ניווט ראשי" className="lg:hidden tabbar glass z-nav">
          <NavTabs path={path} />
        </nav>
        <AchievementToast />
        <Sync />
      </div>
      {splash && <Splash onDone={endSplash} />}
    </>
  );
}
