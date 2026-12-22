"use client";
import { useEffect, useRef } from "react";

const MARK = "ebhSheet";

/** While a sheet is open, the phone's Back closes it and stays on the page. Links inside the sheet should use `replace`. */
export function useBackCloses(onClose: () => void) {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    if (!history.state?.[MARK]) history.pushState({ ...history.state, [MARK]: true }, "");
    const pop = () => close.current();
    addEventListener("popstate", pop);
    return () => {
      removeEventListener("popstate", pop);
      // Closed another way: take back the extra step, unless a link has already replaced it.
      setTimeout(() => history.state?.[MARK] && history.back(), 0);
    };
  }, []);
}
