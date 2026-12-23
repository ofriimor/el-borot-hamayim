"use client";
import { useSyncExternalStore } from "react";

const Q = "(min-width: 1024px)";
/** True from the width where the tabs move to the top. */
export const useWide = () =>
  useSyncExternalStore(
    (f) => {
      const m = matchMedia(Q);
      m.addEventListener("change", f);
      return () => m.removeEventListener("change", f);
    },
    () => matchMedia(Q).matches,
    () => false,
  );
