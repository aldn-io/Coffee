import { useId } from "react";
import { fill, plural, t } from "@/i18n";
import { formatRating } from "@/lib/format";
import { MARKS, type RecipeStats } from "@/lib/ratings";
import { StarIcon } from "./icons";
import styles from "./Rating.module.css";

/**
 * What people made of a recipe: "★ 4,3 · 6 NOTES · JOUÉE 3 FOIS". Each part shows once there is
 * something to say; nothing at all before the first rating or brew.
 */
export function RatingLine({ stats, className }: { stats: RecipeStats; className?: string }) {
  const rated = stats.ratings > 0 && stats.rating !== null;
  if (!rated && stats.brews === 0) return null;
  const parts = [
    rated && plural(t.rating.ratings, stats.ratings),
    stats.brews > 0 && plural(t.rating.brews, stats.brews),
  ].filter(Boolean);
  return (
    <p className={`${styles.line} ${className ?? ""}`}>
      {rated && (
        <span className={styles.average}>
          <StarIcon size={12} fill="currentColor" />
          <span aria-hidden="true">
            {fill(t.rating.average, { rating: formatRating(stats.rating!) })}
          </span>
          <span className="visually-hidden">
            {fill(t.rating.averageSpoken, { rating: formatRating(stats.rating!) })}
          </span>
        </span>
      )}
      {rated && parts.length > 0 && <span aria-hidden="true">·</span>}
      <span>{parts.join(" · ")}</span>
    </p>
  );
}

/**
 * Five marks to rate with (radio buttons: arrows move between them). Controlled; the marks up to
 * the chosen one are filled. Each set has its own radio name: hidden screens stay mounted
 * (Activity), and two sets sharing a name would uncheck each other.
 */
export function Marks({
  legend,
  value,
  onChange,
  disabled,
}: {
  legend: string;
  value: number | null;
  onChange: (stars: number) => void;
  disabled?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className={styles.marks} disabled={disabled}>
      <legend className="t-label muted">{legend}</legend>
      <div className={styles.row}>
        {MARKS.map((n) => (
          <label key={n} className={styles.mark} data-on={value !== null && n <= value}>
            <input
              type="radio"
              name={name}
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
              className={styles.input}
            />
            <StarIcon size={28} />
            <span className="visually-hidden">{plural(t.rating.mark, n)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
