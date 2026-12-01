import type { ReactNode } from "react";
import styles from "./Screen.module.css";
import { StillPage } from "./StillPage";
import { PageSlide } from "./Transitions";

interface ScreenProps {
  children?: ReactNode;
  /** Paper ground (default) or ink ground for the capture screens. */
  tone?: "paper" | "ink";
  /** `fixed`: exactly one viewport tall, nothing scrolls, the page does not bounce (the dial
   * screen, guided mode). */
  fit?: "flow" | "fixed";
  className?: string;
  /** Fixed view-transition name, for screens that have their own choreography (transitions.css). */
  name?: string;
  /** A still copy drawn inside another screen (the add-coffee preview under the dial): a plain
   * div, without the page's own transition. */
  bare?: boolean;
}

/** One phone-width screen. Wider viewports centre it. Slides in and out by navigation direction. */
export function Screen({
  children,
  tone = "paper",
  fit = "flow",
  className,
  name,
  bare,
}: ScreenProps) {
  const props = {
    className: [styles.screen, className].filter(Boolean).join(" "),
    "data-tone": tone,
    "data-fit": fit,
  };
  if (bare) return <div {...props}>{children}</div>;
  return (
    <PageSlide name={name}>
      <main {...props}>
        {fit === "fixed" && <StillPage />}
        {children}
      </main>
    </PageSlide>
  );
}
