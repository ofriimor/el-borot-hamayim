"use client";
import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { flushSync } from "react-dom";

type VT = { finished: Promise<void> };
type Doc = Document & { startViewTransition?: (cb: () => Promise<void> | void) => VT };

const PHOTO = "trail-photo";
const INK = "trail-ink";
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Resolves when the element is on the page, or after `ms`. */
function appears(sel: string, ms: number): Promise<HTMLElement | null> {
  return new Promise((res) => {
    const t0 = performance.now();
    const look = () => {
      const el = document.querySelector<HTMLElement>(sel);
      if (el || performance.now() - t0 > ms) res(el);
      else setTimeout(look, 8); // rAF is paused while a view transition holds the frame
    };
    look();
  });
}

/** The new page is only revealed once the photos on screen can be painted, so no empty frame shows (at most `ms`). */
function painted(ms: number) {
  const on = [...document.querySelectorAll<HTMLImageElement>("main img")].filter((i) => {
    const r = i.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  });
  // The light layer is enough; the sharp one may still be on its way.
  return Promise.race([Promise.all(on.filter((i) => i.alt).map((i) => i.decode().catch(() => {}))), sleep(ms)]);
}

const can = () => !!(document as Doc).startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Names a card's two layers (photo, and the text above it) for the transition. Returns the undo. */
function name(card: HTMLElement) {
  const [photo, ink] = card.children as unknown as HTMLElement[];
  photo.style.viewTransitionName = PHOTO;
  if (ink) ink.style.viewTransitionName = INK;
  return () => {
    photo.style.viewTransitionName = "";
    if (ink) ink.style.viewTransitionName = "";
  };
}

/**
 * Opens a trail from its card: the card's photo itself grows into the page's photo (View Transitions API).
 * Browsers without it get a normal navigation.
 */
export function useOpenTrail() {
  const router = useRouter();
  const open = useCallback(
    (id: string, card: HTMLElement | null) => {
      const url = `/trails/${id}`;
      if (!card || !can()) return router.push(url);
      const undo = name(card);
      const vt = (document as Doc).startViewTransition!(async () => {
        flushSync(() => router.push(url));
        await appears("[data-trail-hero]", 700);
        undo();
        await painted(200);
      });
      vt.finished.catch(() => {}).finally(undo);
    },
    [router],
  );
  const close = useCallback(
    (id: string) => {
      if (history.length <= 1) return router.push("/trails");
      const hero = document.querySelector<HTMLElement>("[data-trail-hero]");
      if (!hero || !can()) return router.back();
      let undo = () => {};
      const vt = (document as Doc).startViewTransition!(async () => {
        router.back();
        const card = await appears(`[data-trail-card="${CSS.escape(id)}"]`, 400);
        if (card) {
          const r = card.getBoundingClientRect();
          if (r.bottom > 0 && r.top < innerHeight) undo = name(card);
        }
        await painted(200);
      });
      vt.finished.catch(() => {}).finally(() => undo());
    },
    [router],
  );
  return { open, close };
}

const TABS = new Set(["/", "/trails", "/journal", "/profile"]);
let last = 0;

/**
 * Moving between screens: the old one dims at the tap, and the new one brightens in its place once it is really there,
 * so there is never an empty frame. Only the screen itself is animated. The tab bar stays live above it: a view
 * transition would replace it with a still picture, and its drop would freeze and double.
 * `way` is the side a tab comes from; pages with a docked button do not slide, so the button stays put.
 */
export function useSoftNav() {
  const router = useRouter();
  return useCallback(
    (url: string, way: "left" | "right" | "up" = "up", replace = false) => {
      const move = () => (replace ? router.replace(url) : router.push(url));
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return move();
      const root = document.documentElement;
      const to = url.split("?")[0];
      const old = document.querySelector<HTMLElement>("[data-screen]");
      const mine = ++last;
      document.querySelectorAll("[data-leaving]").forEach((e) => e.removeAttribute("data-leaving"));
      old?.setAttribute("data-leaving", "");
      root.dataset.nav = TABS.has(to) ? way : "up";
      move();
      void appears(`[data-path="${CSS.escape(to)}"]`, 4000).then(async () => {
        old?.removeAttribute("data-leaving");
        await sleep(420);
        if (mine === last) delete root.dataset.nav;
      });
    },
    [router],
  );
}
