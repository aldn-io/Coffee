"use client";

import { useId, useSyncExternalStore, type ReactNode } from "react";
import { photoToDataUrl } from "@/lib/capture/photo";
import styles from "./capture.module.css";

/**
 * Opens the back camera on phones (`capture`), the file picker elsewhere, and hands back a
 * downscaled JPEG data URL.
 */
export function PhotoButton({
  onPhoto,
  onError,
  disabled,
  children,
  variant = "accent",
}: {
  onPhoto: (dataUrl: string) => void;
  /** The browser could not decode the file (an unsupported format, say). */
  onError: (message: string) => void;
  disabled?: boolean;
  children: ReactNode;
  variant?: "accent" | "outline";
}) {
  const id = useId();
  // Until React has hydrated, a picked photo would be lost: keep the input off until then.
  const hydrated = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  return (
    <>
      <input
        id={id}
        type="file"
        accept="image/*"
        capture="environment"
        className="visually-hidden"
        disabled={disabled || !hydrated}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // the same photo can be picked again
          if (!file) return;
          let dataUrl: string;
          try {
            dataUrl = await photoToDataUrl(file);
          } catch {
            return onError("Cette photo n’a pas pu être lue. Essaie une autre photo.");
          }
          onPhoto(dataUrl);
        }}
      />
      <label
        htmlFor={id}
        className={styles.photoButton}
        data-variant={variant}
        aria-disabled={disabled || !hydrated}
      >
        {children}
      </label>
    </>
  );
}

const noop = () => () => undefined;
