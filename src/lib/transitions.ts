/**
 * Screen transitions: one place for transition types and shared-element names.
 * Choreography per link: PLAN.md §4b. CSS: src/styles/transitions.css.
 *
 * Usage:
 *   <Link href="/recipe/1" transitionTypes={FORWARD}>…</Link>
 *   <Shared name={shared.title(id)}>…</Shared>
 */

/** Transition types, passed to <Link transitionTypes>. Forward = deeper, back = return. */
export const NAV = {
  forward: "nav-forward",
  back: "nav-back",
} as const;

export const FORWARD = [NAV.forward];
export const BACK = [NAV.back];

/** Enter/exit maps for a page wrapper: slide by direction, nothing for untyped transitions. */
export const pageSlide = {
  enter: { [NAV.forward]: NAV.forward, [NAV.back]: NAV.back, default: "none" },
  exit: { [NAV.forward]: NAV.forward, [NAV.back]: NAV.back, default: "none" },
};

/**
 * Shared-element names. A name must be unique on a page, so per-item names carry the id.
 * The dial (`dial`) is named in CSS instead.
 */
export const shared = {
  /** Coffee name: dial header ⇄ the coffee's recipes page. */
  coffee: (coffeeId: string) => `coffee-${coffeeId}`,
  /** Recipe title: sheet title ⇄ ticket title. */
  title: (recipeId: string) => `title-${recipeId}`,
  /** "Play the recipe" pill ⇄ the guided mode's ink slot. */
  play: (recipeId: string) => `play-${recipeId}`,
  /** Empty shelf slot ⇄ equipment card viewfinder. */
  shelfSlot: "shelf-slot",
} as const;
