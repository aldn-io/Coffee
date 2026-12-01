import { t } from "@/i18n";
import { extractionCurve, type CurveInput } from "@/lib/curve";

/** The recipe sheet: weight against time, with pre-infusion band, extras and yield. */
export function ExtractionCurve(input: CurveInput) {
  const c = extractionCurve(input);
  return (
    <svg
      role="img"
      aria-label={c.ariaLabel}
      width={c.width}
      height={c.height}
      viewBox={`0 0 ${c.width} ${c.height}`}
      fill="none"
      style={{ maxWidth: "100%", height: "auto", overflow: "visible" }}
    >
      {c.preinfusionWidth > 0 && (
        <>
          <rect
            x="0"
            y="0"
            width={c.preinfusionWidth}
            height={c.baseline}
            fill="var(--accent)"
            opacity="0.18"
          />
          {c.preinfusionWidth >= 70 && (
            <text x="6" y="14" fontFamily="var(--ff-mono)" fontSize="10" fill="var(--ink)">
              {t.curve.preinfusion}
            </text>
          )}
        </>
      )}
      <path d={`M0 ${c.baseline}H${c.width}`} stroke="var(--ink)" strokeWidth="1.5" />
      <path
        d={c.gridX.map((x) => `M${x} 0V${c.baseline}`).join("")}
        stroke="var(--ink)"
        strokeOpacity="0.15"
        strokeDasharray="2 4"
      />
      <path d={c.path} stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" />
      {c.extras.map((e, i) => (
        <path key={i} d={`M${e.x} ${e.y - 6}l6 6-6 6-6-6z`} fill="var(--accent)" />
      ))}
      <circle
        cx={c.end.x}
        cy={c.end.y}
        r="6"
        fill="var(--accent)"
        stroke="var(--ink)"
        strokeWidth="1.5"
      />
      <text
        x={c.yieldLabel.x}
        y={c.yieldLabel.y}
        fontFamily="var(--ff-mono)"
        fontSize="12"
        fontWeight="500"
        fill="var(--ink)"
      >
        {c.yieldLabel.text}
      </text>
      {c.tickLabels.map((t) => (
        <text
          key={t.text}
          x={t.x}
          y={c.height - 2}
          textAnchor={t.anchor}
          fontFamily="var(--ff-mono)"
          fontSize="10"
          fill="var(--muted)"
        >
          {t.text}
        </text>
      ))}
    </svg>
  );
}
