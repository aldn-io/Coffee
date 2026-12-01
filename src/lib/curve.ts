/**
 * Recipe sheet: extraction curve (cup weight against time), drawn as an SVG.
 * Illustrative, not measured: a flat pre-infusion, then an ease-in rise to the yield.
 * Proportions are taken from the mockup so that 8 s / 28 s / 36 g reproduce it exactly.
 */
import { fill, t } from "@/i18n";

export interface CurveInput {
  preinfusionS: number;
  timeS: number;
  yieldG: number;
  /** Times (s from the shot start) of extras, drawn as diamonds on the baseline. */
  extrasAtS: number[];
}

export interface CurveGeometry {
  width: number;
  height: number;
  baseline: number;
  xMax: number;
  preinfusionWidth: number;
  path: string;
  end: { x: number; y: number };
  yieldLabel: { x: number; y: number; text: string };
  extras: { x: number; y: number }[];
  gridX: number[];
  tickLabels: { x: number; text: string; anchor: "start" | "middle" }[];
  ariaLabel: string;
}

const W = 350;
const H = 136;
const BASELINE = 120;
const PLOT_W = 327; // leaves room on the right for the end dot and its label
const TOP_Y = 14; // the curve always ends near the top
const DRIP_Y = 117; // a few drops by the end of pre-infusion

const r1 = (n: number) => Math.round(n * 10) / 10;

function tickStep(xMax: number): number {
  if (xMax <= 40) return 10;
  if (xMax <= 120) return 30;
  return 60;
}

export function extractionCurve({
  preinfusionS,
  timeS,
  yieldG,
  extrasAtS,
}: CurveInput): CurveGeometry {
  const step0 = timeS <= 40 ? 10 : tickStep(timeS);
  const xMax = Math.max(30, Math.ceil(timeS / step0) * step0);
  const step = tickStep(xMax);
  const sx = PLOT_W / xMax;

  const preX = r1(Math.min(preinfusionS, timeS) * sx);
  const endX = r1(timeS * sx);
  const startY = BASELINE - 1;
  const dx = endX - preX;
  const dy = DRIP_Y - TOP_Y;

  const c1 = { x: r1(preX + 0.243 * dx), y: r1(DRIP_Y - 0.068 * dy) };
  const c2 = { x: r1(preX + 0.564 * dx), y: r1(DRIP_Y - 0.573 * dy) };

  const path =
    preX > 0
      ? `M0 ${startY}L${preX} ${DRIP_Y}C${c1.x} ${c1.y} ${c2.x} ${c2.y} ${endX} ${TOP_Y}`
      : `M0 ${startY}C${c1.x} ${c1.y} ${c2.x} ${c2.y} ${endX} ${TOP_Y}`;

  const gridX: number[] = [];
  const tickLabels: CurveGeometry["tickLabels"] = [
    { x: 0, text: fill(t.units.seconds, { value: 0 }), anchor: "start" },
  ];
  for (let t = step; t <= xMax; t += step) {
    const x = r1(t * sx);
    gridX.push(x);
    tickLabels.push({ x, text: String(t), anchor: "middle" });
  }

  const yieldText = fill(t.units.grams, { value: yieldG });

  return {
    width: W,
    height: H,
    baseline: BASELINE,
    xMax,
    preinfusionWidth: preinfusionS > 0 ? preX : 0,
    path,
    end: { x: endX, y: TOP_Y },
    yieldLabel: { x: r1(endX - 43), y: TOP_Y + 24, text: yieldText },
    extras: extrasAtS.map((t) => ({ x: r1(t * sx), y: startY })),
    gridX,
    tickLabels,
    ariaLabel:
      preinfusionS > 0
        ? fill(t.curve.labelPreinfusion, { pre: preinfusionS, yield: yieldG, time: timeS })
        : fill(t.curve.label, { yield: yieldG, time: timeS }),
  };
}
