"use client";

import { useEffect, ViewTransition, type ReactNode } from "react";
import { pageCover, pageSlide } from "@/lib/transitions";

/**
 * Page-level directional slide (forward / back); without a direction, the page rises into place.
 * `cover`: an ink screen, which comes up over the page and goes back down instead.
 */
export function PageSlide({
  children,
  name,
  cover,
}: {
  children: ReactNode;
  name?: string;
  cover?: boolean;
}) {
  const { enter, exit } = cover ? pageCover : pageSlide;
  return (
    <ViewTransition name={name} enter={enter} exit={exit} default="none">
      {children}
    </ViewTransition>
  );
}

/**
 * Shared element: morphs into the element with the same name on the next screen.
 * `solid`: an ink shape on both screens (the play pill ⇄ guided mode's slot), drawn as one
 * growing shape while its content fades across (transitions.css).
 */
export function Shared({
  name,
  solid,
  children,
}: {
  name: string;
  solid?: boolean;
  children: ReactNode;
}) {
  return (
    <ViewTransition name={name} share={solid ? "morph-solid" : "morph"} default="none">
      {children}
    </ViewTransition>
  );
}

/**
 * iOS swipe-back (and other browser gestures) already animate the page. When the browser
 * says so (`hasUAVisualTransition`), our transition is switched off for that navigation so
 * the two animations do not play on top of each other.
 */
export function TransitionGuard() {
  useEffect(() => {
    const root = document.documentElement;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onPop = (e: PopStateEvent) => {
      if (!(e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition) {
        return;
      }
      root.dataset.uaTransition = "";
      clearTimeout(timer);
      timer = setTimeout(() => delete root.dataset.uaTransition, 1000);
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      clearTimeout(timer);
    };
  }, []);
  return null;
}
