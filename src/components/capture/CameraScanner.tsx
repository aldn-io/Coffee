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
 * size. Until then the video stays hidden: iOS Safari first draws a stream's frames at their own
 * portrait size before it fills the frame. Gives up waiting after `timeout`.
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

/**
 * CODE mode: the back camera, scanning for EAN / UPC barcodes. Uses the browser's BarcodeDetector
 * when present, else the zxing-wasm ponyfill (served from /zxing, loaded only here).
 * The picture fades in once settled. A read code freezes the picture under a confirmation (a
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
      <video ref={videoRef} muted playsInline className={styles.video} aria-hidden="true" />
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
