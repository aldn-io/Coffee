/**
 * UI text for the tests, from the same catalogue as the app (src/i18n): tests never spell out
 * copy themselves, so they follow the app's language and wording.
 */
import fixtures from "../src/data/fixtures.json";
import fakes from "../src/lib/capture/fakes.json";

export { fill, plural, t } from "../src/i18n";

/** A catalogue template as a pattern: "{n} STEPS" matches "4 STEPS". */
export function matching(template: string): RegExp {
  const escaped = template.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
  return new RegExp(escaped.replace(/\{\w+\}/g, ".+?"));
}

/** Demo content (src/data/fixtures.json) and the fake capture answers (fakes.json). */
export { fakes, fixtures };
