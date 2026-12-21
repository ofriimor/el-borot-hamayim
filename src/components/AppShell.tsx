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
  { href: "/profile", label: "הדרכון", match: (p: string) => p.startsWith("/profile") },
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
  if (!hydrated || splash === null) return <div className="min-h-dvh bg-slate" />;

  return (
    <>
      {!onboarded ? (
        <Onboarding />
      ) : (
        <div className="min-h-dvh">
          {/* Desktop: a slim top bar */}
          <header className="hidden lg:flex fixed top-0 inset-x-0 z-nav items-center justify-between px-8 h-16 nav-surface-top">
            <Link href="/" aria-label="אל בורות המים" className="flex items-center gap-2.5">
              <LogoMark size={32} />
              <span className="font-display text-[1.2rem] text-slate">אל בורות המים</span>
            </Link>
            <NavTabs path={path} />
          </header>

          {/* Every scrolling screen clears the bottom bar so its last item stays reachable; the map docks to it itself. */}
          <main className={path === "/" ? "" : "page-bottom lg:pt-16"}>{children}</main>

          {/* Mobile: a full-width bar docked to the bottom edge, above the home indicator */}
          <nav aria-label="ניווט ראשי" className="lg:hidden fixed inset-x-0 bottom-0 z-nav nav-surface" style={{ paddingBottom: "var(--safe-bottom)" }}>
            <NavTabs path={path} />
          </nav>
          <AchievementToast />
        </div>
      )}
      {splash && <Splash onDone={endSplash} />}
    </>
  );
}

/** Four text tabs; the selected state is a single indicator that glides between them. */
function NavTabs({ path }: { path: string }) {
  const active = Math.max(0, NAV.findIndex((n) => n.match(path)));
  return (
    <ul className="relative grid grid-cols-4 h-[var(--nav-h)] lg:h-11 lg:w-[420px] lg:rounded-full lg:bg-slate/[.06]">
      <li aria-hidden="true" className="nav-indicator" style={{ insetInlineStart: `calc(${active} * 25%)` }} />
      {NAV.map((n, i) => (
        <li key={n.href} className="relative">
          <Link
            href={n.href}
            aria-current={i === active ? "page" : undefined}
            className={`flex h-full items-center justify-center text-[15px] font-bold transition-colors duration-300 ${i === active ? "text-slate" : "text-slate/55 hover:text-slate"}`}
          >
            {n.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
