import type { ReactNode } from "react";
import styles from "./Screen.module.css";
import { PageSlide } from "./Transitions";

interface ScreenProps {
  children?: ReactNode;
  /** Paper ground (default) or ink ground for the capture screens. */
  tone?: "paper" | "ink";
  /** `fixed`: exactly one viewport tall, nothing scrolls (Le cadran, guided mode). */
  fit?: "flow" | "fixed";
  className?: string;
}

/** One phone-width screen. Wider viewports centre it. Slides in and out by navigation direction. */
export function Screen({ children, tone = "paper", fit = "flow", className }: ScreenProps) {
  return (
    <PageSlide>
      <main
        className={[styles.screen, className].filter(Boolean).join(" ")}
        data-tone={tone}
        data-fit={fit}
      >
        {children}
      </main>
    </PageSlide>
  );
}
