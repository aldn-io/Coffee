import type { CSSProperties } from "react";

/**
 * Display titles (Instrument Serif italic) are huge in the mockup: 104 px for « Guji ».
 * Real names are longer (« Yirgacheffe », « Jean-Baptiste »), so the size shrinks to fit.
 * Measured: 0.32–0.46 em per character; 0.46 keeps every name on its line.
 */
export const GLYPH_EM = 0.46;

/** The screen column: phone width, capped at the 430 px column on wide viewports. */
export const SCREEN_WIDTH = "min(100vw, 430px)";

/**
 * `--fit`: the font size at which `text` fills `width` (a CSS length expression).
 * The stylesheet clamps it: `font-size: clamp(<min>, var(--fit), <max>)`.
 * With `wrap`, only the longest word has to fit (multi-word titles may break lines).
 */
export function fitVar(
  text: string,
  { width = `${SCREEN_WIDTH} - 40px`, wrap = false }: { width?: string; wrap?: boolean } = {},
): CSSProperties {
  const chars = wrap ? Math.max(1, ...text.split(/\s+/).map((w) => w.length)) : text.length;
  return {
    "--fit": `calc((${width}) / ${(Math.max(1, chars) * GLYPH_EM).toFixed(2)})`,
  } as CSSProperties;
}
