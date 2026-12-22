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

let busy = false;

/**
 * Moving between screens: the old one dissolves into the new one while it slides a little, and only once the new
 * screen is really there, so there is never an empty frame. `way` is the side the new screen comes from.
 */
export function useSoftNav() {
  const router = useRouter();
  return useCallback(
    (url: string, way: "left" | "right" | "up" = "up", replace = false) => {
      const move = () => (replace ? router.replace(url) : router.push(url));
      if (busy || !can()) return move();
      busy = true;
      const root = document.documentElement;
      root.dataset.nav = way;
      const vt = (document as Doc).startViewTransition!(async () => {
        flushSync(move);
        await appears(`[data-path="${CSS.escape(url.split("?")[0])}"]`, 500);
        await painted(120);
      });
      vt.finished
        .catch(() => {})
        .finally(() => {
          busy = false;
          delete root.dataset.nav;
        });
    },
    [router],
  );
}
