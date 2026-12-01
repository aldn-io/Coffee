"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./capture.module.css";

/**
 * CODE mode: the back camera, scanning for EAN / UPC barcodes. Uses the browser's BarcodeDetector
 * when present, else the zxing-wasm ponyfill (served from /zxing, loaded only here).
 * The camera stops when the screen is left (Next keeps hidden routes mounted: effects clean up).
 */
export function CameraScanner({
  onCode,
  paused,
  fallback,
  onUnavailable,
}: {
  onCode: (code: string) => void;
  paused: boolean;
  fallback: React.ReactNode;
  /** No camera, or permission refused: the screen offers typing the code instead. */
  onUnavailable?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onCodeRef = useRef(onCode);
  const pausedRef = useRef(paused);
  const [state, setState] = useState<"starting" | "live" | "unavailable">("starting");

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
          try {
            const [found] = await detector.detect(video);
            if (found?.rawValue) onCodeRef.current(found.rawValue);
          } catch {
            // a frame that could not be decoded: try the next one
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
    <div className={styles.camera}>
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
    </div>
  );
}
