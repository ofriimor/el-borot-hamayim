"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAppState, useHydrated } from "@/lib/store";
import { LogoMark } from "./brand";
import AchievementToast from "./AchievementToast";
import Onboarding from "./Onboarding";
import Splash from "./Splash";

const NAV = [
  { href: "/", label: "המפה", match: (p: string) => p === "/" },
  { href: "/trails", label: "השבילים", match: (p: string) => p.startsWith("/trails") },
  { href: "/journal", label: "היומן", match: (p: string) => p.startsWith("/journal") },
  { href: "/profile", label: "הדרכון", match: (p: string) => p.startsWith("/profile") || p.startsWith("/social") },
];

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
  }, []);
  const endSplash = useCallback(() => {
    try {
      sessionStorage.setItem(SPLASH_KEY, "1");
    } catch {
      /* ignore */
    }
    setSplash(false);
  }, []);

  if (bare) return <>{children}</>;
  if (!hydrated || splash === null) return <div className="min-h-dvh" style={{ background: "radial-gradient(120% 70% at 50% 0%, #E4F4FE 0%, #EAF6FE 62%)" }} />;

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
          <main className={path === "/" ? "" : "page-bottom lg:pt-16"}>{children}</main>

          {/* Mobile: a full-width bar docked to the bottom edge, above the home indicator */}
          <nav aria-label="ניווט ראשי" className="lg:hidden tabbar glass z-nav">
            <NavTabs path={path} />
          </nav>
          <AchievementToast />
        </div>
      )}
      {splash && <Splash onDone={endSplash} />}
    </>
  );
}

const ICONS: Record<string, React.ReactNode> = {
  "/": <path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4Zm0 0v13.5m6-11v13.5" />,
  "/trails": <path d="m3 19 6.5-11 4 6.5 2.5-3.5 5 8H3Zm11-12.5a2 2 0 1 0 0-.01" />,
  "/journal": <path d="M5 4.5h11a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3V4.5Zm0 12.5a3 3 0 0 1 3-3h11M9 8.5h6" />,
  "/profile": <path d="M8 6.5V5a4 4 0 0 1 8 0v1.5M6.5 6.5h11a2 2 0 0 1 2 2V18a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3V8.5a2 2 0 0 1 2-2Zm2 6.5h7v4h-7v-4Z" />,
};

/** Four tabs with icons; the selected one sits in a sky bubble that glides between them. */
function NavTabs({ path }: { path: string }) {
  const active = Math.max(0, NAV.findIndex((n) => n.match(path)));
  return (
    <ul className="relative grid grid-cols-4 h-full lg:h-11 lg:w-[440px] lg:rounded-full lg:bg-slate/[.05] lg:p-1">
      <li aria-hidden="true" className="nav-indicator lg:!top-1 lg:!bottom-1" style={{ insetInlineStart: `calc(6px + ${active} * (100% - 12px) / 4)` }} />
      {NAV.map((n, i) => (
        <li key={n.href} className="relative">
          <Link
            href={n.href}
            aria-current={i === active ? "page" : undefined}
            className={`flex h-full flex-col lg:flex-row items-center justify-center gap-0.5 lg:gap-1.5 text-[11.5px] lg:text-[14px] font-semibold transition-colors duration-300 ${i === active ? "text-slate" : "text-slate/55 hover:text-slate"}`}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={i === active ? 2 : 1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {ICONS[n.href]}
            </svg>
            {n.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
