"use client";

import { useEffect, useRef } from "react";
import type { CupState } from "@/data/types";
import type { CupScene } from "./CupScene";
import styles from "./Cup.module.css";

/** three.js and the scene, loaded on demand. Earlier calls (warmCup) only fetch it sooner. */
const loadScene = () => import("./CupScene");

/** Fetches the 3D cup while the page is idle, ahead of the screen that shows it. */
export function warmCup() {
  const idle = window.requestIdleCallback ?? ((run: () => void) => setTimeout(run, 200));
  idle(() => void loadScene());
}

/** The screen's running transition, where the browser exposes it (`document.activeViewTransition`). */
function transitionDone(): Promise<unknown> {
  const doc = document as Document & { activeViewTransition?: { finished: Promise<void> } | null };
  return doc.activeViewTransition?.finished.catch(() => undefined) ?? Promise.resolve();
}

/**
 * The 3D cup canvas. three.js loads on demand, so it never weighs on other screens.
 * Under Next's Activity (hidden routes stay mounted), effects clean up on hide: the WebGL
 * context is released and rebuilt when the route shows again.
 */
export function Cup({
  state,
  className,
  paused = false,
}: {
  state: CupState;
  className?: string;
  /** Leaving the screen: the cup holds still, so the transition has the main thread. */
  paused?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<CupScene | null>(null);
  const stateRef = useRef(state);
  const pausedRef = useRef(paused);

  useEffect(() => {
    stateRef.current = state;
    sceneRef.current?.setTarget(state);
  }, [state]);

  useEffect(() => {
    pausedRef.current = paused;
    sceneRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    // Built once the screen has arrived: compiling the scene mid-transition drops its frames.
    // The canvas then fades in (Cup.module.css).
    Promise.all([loadScene(), transitionDone()]).then(([{ CupScene }]) => {
      if (cancelled) return;
      try {
        const scene = new CupScene(canvas, { reducedMotion: motion.matches });
        scene.setTarget(stateRef.current);
        scene.setPaused(pausedRef.current);
        sceneRef.current = scene;
        canvas.dataset.ready = "";
      } catch {
        // No WebGL: the canvas stays empty, its label still describes the cup.
      }
    });

    const onMotion = () => sceneRef.current?.setReducedMotion(motion.matches);
    motion.addEventListener("change", onMotion);
    const resize = new ResizeObserver(([entry]) =>
      sceneRef.current?.resize(entry.contentRect.width, entry.contentRect.height),
    );
    resize.observe(canvas);

    return () => {
      cancelled = true;
      motion.removeEventListener("change", onMotion);
      resize.disconnect();
      sceneRef.current?.dispose();
      sceneRef.current = null;
      delete canvas.dataset.ready;
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={state.alt}
      className={[styles.canvas, className].filter(Boolean).join(" ")}
    />
  );
}
