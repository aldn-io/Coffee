"use client";

import { useEffect } from "react";

type Ground = "paper" | "ink";

/**
 * The grounds of the fixed screens shown right now, last shown last (Next keeps visited ones
 * mounted but hidden, and swaps them).
 */
const shown: Ground[] = [];

function mark() {
  const root = document.documentElement;
  const ground = shown.at(-1);
  if (ground) root.dataset.still = ground;
  else delete root.dataset.still;
}

/**
 * While a fixed screen is shown, the page itself never moves. A drag that starts on something
 * that does not scroll would otherwise rubber-band the whole page on iOS and show the ground
 * under the screen (globals.css, `html[data-still]`). That ground takes the colour of the
 * screen's bottom edge, which shows under a browser's floating toolbar.
 */
export function StillPage({ ground }: { ground: Ground }) {
  useEffect(() => {
    shown.push(ground);
    mark();
    return () => {
      shown.splice(shown.lastIndexOf(ground), 1);
      mark();
    };
  }, [ground]);
  return null;
}
