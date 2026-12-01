"use client";

import { useEffect, ViewTransition, type ReactNode } from "react";
import { pageSlide } from "@/lib/transitions";

/** Page-level directional slide (forward / back). Untyped navigations do not slide. */
export function PageSlide({ children, name }: { children: ReactNode; name?: string }) {
  return (
    <ViewTransition name={name} enter={pageSlide.enter} exit={pageSlide.exit} default="none">
      {children}
    </ViewTransition>
  );
}

/** Shared element: morphs into the element with the same name on the next screen. */
export function Shared({ name, children }: { name: string; children: ReactNode }) {
  return (
    <ViewTransition name={name} share="morph" default="none">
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
