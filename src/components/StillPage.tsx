"use client";

import { useEffect } from "react";

/** Fixed screens shown right now (Next keeps visited ones mounted but hidden, and swaps them). */
let shown = 0;

/**
 * While a fixed screen is shown, the page itself never moves. A drag that starts on something
 * that does not scroll would otherwise rubber-band the whole page on iOS and show the ground
 * under the screen (globals.css, `html[data-still]`).
 */
export function StillPage() {
  useEffect(() => {
    const root = document.documentElement;
    shown += 1;
    root.dataset.still = "";
    return () => {
      shown -= 1;
      if (shown === 0) delete root.dataset.still;
    };
  }, []);
  return null;
}
