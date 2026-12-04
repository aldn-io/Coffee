"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon } from "@/components/icons";
import { fill, t } from "@/i18n";
import { haptic } from "@/lib/lift";
import styles from "./capture.module.css";

/** A read code stays on screen at least this long, even when the lookup answers at once. */
const HOLD_MS = 900;

/**
 * Resolves once the camera's picture has settled: frames are coming, three in a row at the same
 * size. Until then the picture stays hidden. Gives up waiting after `timeout`.
 */
function settled(video: HTMLVideoElement, timeout = 1200): Promise<void> {
  return new Promise((resolve) => {
    let frames = 0;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      video.removeEventListener("resize", restart);
      resolve();
    };
    const restart = () => (frames = 0);
    const timer = setTimeout(finish, timeout);
    video.addEventListener("resize", restart);
    const next = () => {
      if (finished) return;
      if (video.videoWidth > 0 && ++frames >= 3) return finish();
      if ("requestVideoFrameCallback" in video) video.requestVideoFrameCallback(next);
      else requestAnimationFrame(next);
    };
    next();
  });
}

/** Calls `draw` on each new frame of the video (each repaint where frame callbacks are missing). */
function onFrames(video: HTMLVideoElement, draw: () => void): () => void {
  let id = 0;
  let live = true;
  const frame = () => {
    if (!live) return;
    draw();
    id =
      "requestVideoFrameCallback" in video
        ? video.requestVideoFrameCallback(frame)
        : requestAnimationFrame(frame);
  };
  frame();
  return () => {
    live = false;
    if ("cancelVideoFrameCallback" in video) video.cancelVideoFrameCallback(id);
    cancelAnimationFrame(id);
  };
}

/**
 * Draws the video's current frame over the whole canvas, cropped to fill it (object-fit: cover,
 * computed here). iOS Safari draws a camera <video> letterboxed for its first frames whatever its
 * object-fit says, so the picture shown is this canvas, never the video itself.
 */
function drawCover(video: HTMLVideoElement, canvas: HTMLCanvasElement) {
  const { videoWidth: vw, videoHeight: vh } = video;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const cw = Math.round(canvas.clientWidth * ratio);
  const ch = Math.round(canvas.clientHeight * ratio);
  if (!vw || !vh || !cw || !ch) return;
  if (canvas.width !== cw || canvas.height !== ch) {
    canvas.width = cw;
    canvas.height = ch;
  }
  const scale = Math.max(cw / vw, ch / vh);
  const w = vw * scale;
  const h = vh * scale;
  canvas.getContext("2d")?.drawImage(video, (cw - w) / 2, (ch - h) / 2, w, h);
}

/**
 * CODE mode: the back camera, scanning for EAN / UPC barcodes. Uses the browser's BarcodeDetector
 * when present, else the zxing-wasm ponyfill (served from /zxing, loaded only here).
 * The picture (a canvas fed by the hidden video) fades in once settled. A read code freezes the picture under a confirmation (a
 * flash, the brackets closing in, the code) until the lookup has answered; the same code still
 * in view is not read again.
 * The camera stops when the screen is left (Next keeps hidden routes mounted: effects clean up).
 */
export function CameraScanner({
  onCode,
  paused,
  fallback,
  onUnavailable,
}: {
  onCode: (code: string) => void | Promise<void>;
  paused: boolean;
  fallback: React.ReactNode;
  /** No camera, or permission refused: the screen offers typing the code instead. */
  onUnavailable?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onCodeRef = useRef(onCode);
  const pausedRef = useRef(paused);
  const [state, setState] = useState<"starting" | "live" | "unavailable">("starting");
  const [caught, setCaught] = useState<string | null>(null);

  const onUnavailableRef = useRef(onUnavailable);
  useEffect(() => {
    onCodeRef.current = onCode;
    pausedRef.current = paused;
    onUnavailableRef.current = onUnavailable;
  }, [onCode, paused, onUnavailable]);

  useEffect(() => {
    if (state === "unavailable") onUnavailableRef.current?.();
  }, [state]);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopDrawing: (() => void) | undefined;
    let stopped = false;
    let last: string | null = null;

    /** Freezes the picture under the confirmation until the lookup answers, then goes on. */
    async function confirm(video: HTMLVideoElement, code: string) {
      video.pause();
      setCaught(code);
      haptic(30);
      const since = Date.now();
      await Promise.resolve(onCodeRef.current(code)).catch(() => undefined);
      await new Promise((r) => setTimeout(r, Math.max(0, HOLD_MS - (Date.now() - since))));
      if (stopped) return;
      setCaught(null);
      await video.play().catch(() => undefined);
    }

    (async () => {
      const video = videoRef.current;
      if (!video || !navigator.mediaDevices?.getUserMedia) return setState("unavailable");
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
      } catch {
        return setState("unavailable"); // denied, or no camera
      }
      if (stopped) return stream.getTracks().forEach((t) => t.stop());
      video.srcObject = stream;
      await video.play().catch(() => undefined);
      const canvas = canvasRef.current;
      if (canvas) stopDrawing = onFrames(video, () => drawCover(video, canvas));
      await settled(video);
      if (stopped) return;
      setState("live");

      const { BarcodeDetector, setZXingModuleOverrides } =
        await import("barcode-detector/ponyfill");
      setZXingModuleOverrides({
        locateFile: (path: string, prefix: string) =>
          path.endsWith(".wasm") ? "/zxing/zxing_reader.wasm" : prefix + path,
      });
      const detector = new BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] });

      const tick = async () => {
        if (stopped) return;
        if (!pausedRef.current && video.readyState >= 2) {
          let code: string | undefined;
          try {
            const [found] = await detector.detect(video);
            code = found?.rawValue;
          } catch {
            // a frame that could not be decoded: try the next one
          }
          if (code && code !== last && !stopped) {
            last = code;
            await confirm(video, code);
          }
        }
        timer = setTimeout(tick, 300);
      };
      tick();
    })();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stopDrawing?.();
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  if (state === "unavailable") return <>{fallback}</>;
  return (
    <div
      className={styles.camera}
      data-live={state === "live" || undefined}
      data-caught={caught ? "" : undefined}
    >
      <video ref={videoRef} muted playsInline className={styles.source} aria-hidden="true" />
      <canvas ref={canvasRef} className={styles.video} aria-hidden="true" />
      <svg aria-hidden="true" viewBox="0 0 210 120" className={styles.frame} fill="none">
        <path
          d="M30 30V14h16M180 30V14h-16M30 90v16h16M180 90v16h-16"
          stroke="var(--accent)"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path d="M24 60h162" stroke="var(--accent)" strokeWidth="2" className={styles.scanline} />
      </svg>
      {caught && (
        <div key={caught} className={styles.caught} aria-hidden="true">
          <div className={styles.flash} />
          <div className={styles.chip}>
            <span className={`${styles.chipHead} t-label`}>
              <CheckIcon />
              {t.addCoffee.codeRead}
            </span>
            <span className={`${styles.digits} t-figure`}>{caught}</span>
          </div>
        </div>
      )}
      <p className="visually-hidden" role="status">
        {caught ? fill(t.addCoffee.codeReadAloud, { code: caught }) : ""}
      </p>
    </div>
  );
}
