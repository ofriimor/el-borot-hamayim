"use client";
import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { flushSync } from "react-dom";

type VT = { finished: Promise<void> };
type Doc = Document & { startViewTransition?: (cb: () => Promise<void> | void) => VT };

const NAME = "trail-photo";

/** Resolves when the element is on the page, or after `ms`. */
function appears(sel: string, ms = 900): Promise<HTMLElement | null> {
  return new Promise((res) => {
    const t0 = performance.now();
    const look = () => {
      const el = document.querySelector<HTMLElement>(sel);
      if (el || performance.now() - t0 > ms) res(el);
      else setTimeout(look, 16); // rAF is paused while a view transition holds the frame
    };
    look();
  });
}

const can = () => !!(document as Doc).startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Opens a trail from its card: the card's photo itself grows into the page's photo (View Transitions API).
 * Browsers without it get a normal navigation, and the page's own entrance.
 */
export function useOpenTrail() {
  const router = useRouter();
  const open = useCallback(
    (id: string, photo: HTMLElement | null) => {
      const url = `/trails/${id}`;
      if (!photo || !can()) return router.push(url);
      photo.style.viewTransitionName = NAME;
      document.documentElement.classList.add("vt");
      const vt = (document as Doc).startViewTransition!(async () => {
        flushSync(() => router.push(url));
        await appears("[data-trail-hero]");
        photo.style.viewTransitionName = "";
      });
      vt.finished.catch(() => {}).finally(() => {
        photo.style.viewTransitionName = "";
        document.documentElement.classList.remove("vt");
      });
    },
    [router],
  );
  const close = useCallback(
    (id: string) => {
      if (history.length <= 1) return router.push("/trails");
      const hero = document.querySelector<HTMLElement>("[data-trail-hero]");
      if (!hero || !can()) return router.back();
      let card: HTMLElement | null = null;
      document.documentElement.classList.add("vt");
      const vt = (document as Doc).startViewTransition!(async () => {
        router.back();
        card = await appears(`[data-trail-photo="${CSS.escape(id)}"]`, 500);
        if (card) card.style.viewTransitionName = NAME;
      });
      vt.finished.catch(() => {}).finally(() => {
        if (card) card.style.viewTransitionName = "";
        document.documentElement.classList.remove("vt");
      });
    },
    [router],
  );
  return { open, close };
}
