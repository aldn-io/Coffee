/**
 * fr-FR formatting helpers used across screens.
 */

const oneDecimal = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** Brew ratio as shown under the steps: 18 g in, 36 g out → « 1:2,0 ». */
export function formatRatio(doseG: number, yieldG: number): string {
  if (!(doseG > 0) || !(yieldG >= 0)) return "1:–";
  return `1:${oneDecimal.format(yieldG / doseG)}`;
}

/**
 * Step time label: seconds from the shot start → « 0:28 », « −1:00 », « 3:05 ».
 * Uses a true minus sign (U+2212), as in the mockup.
 */
export function formatStepTime(seconds: number): string {
  const sign = seconds < 0 ? "−" : "";
  const abs = Math.round(Math.abs(seconds));
  const m = Math.floor(abs / 60);
  const s = abs % 60;
  return `${sign}${m}:${String(s).padStart(2, "0")}`;
}

/** Brew duration: 28 → « 28 s », 180 → « 3 min », 195 → « 3 min 15 ». */
export function formatDuration(seconds: number): string {
  const s = Math.round(seconds);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return rest === 0 ? `${m} min` : `${m} min ${String(rest).padStart(2, "0")}`;
}

/** Two-digit number for « N° 01 ». */
export function formatNum(n: number): string {
  return String(n).padStart(2, "0");
}

/** Weight in grams: 18 → « 18 g », 18.5 → « 18,5 g ». */
export function formatGrams(g: number): string {
  return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(g)} g`;
}
