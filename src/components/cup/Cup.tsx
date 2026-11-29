"use client";

import { useEffect, useRef } from "react";
import type { CupState } from "@/data/types";
import type { CupScene } from "./CupScene";

/**
 * The 3D cup canvas. three.js loads on demand, so it never weighs on other screens.
 * Under Next's Activity (hidden routes stay mounted), effects clean up on hide: the WebGL
 * context is released and rebuilt when the route shows again.
 */
export function Cup({ state, className }: { state: CupState; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<CupScene | null>(null);
  const stateRef = useRef(state);

  useEffect(() => {
    stateRef.current = state;
    sceneRef.current?.setTarget(state);
  }, [state]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    import("./CupScene").then(({ CupScene }) => {
      if (cancelled) return;
      try {
        const scene = new CupScene(canvas, { reducedMotion: motion.matches });
        scene.setTarget(stateRef.current);
        sceneRef.current = scene;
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
    };
  }, []);

  return <canvas ref={canvasRef} role="img" aria-label={state.alt} className={className} />;
}
