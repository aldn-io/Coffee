/**
 * Screen transitions: one place for transition types and shared-element names.
 * Choreography per link: PLAN.md §4b. CSS: src/styles/transitions.css.
 *
 * Usage:
 *   <Link href="/partition/1" transitionTypes={FORWARD}>…</Link>
 *   <Shared name={shared.title(id)}>…</Shared>
 */

/** Transition types, passed to <Link transitionTypes>. Forward = deeper, back = return. */
export const NAV = {
  forward: "nav-forward",
  back: "nav-back",
  /** Added on Cadran → L'étiquette: the dial lifts off the top and leaves the black page. */
  lift: "dial-lift",
  /** Added on L'étiquette → Cadran: the dial drops back in from the top. */
  drop: "dial-drop",
} as const;

export const FORWARD = [NAV.forward];
export const BACK = [NAV.back];
export const LIFT = [NAV.forward, NAV.lift];
export const DROP = [NAV.back, NAV.drop];

/** Enter/exit maps for a page wrapper: slide by direction, nothing for untyped transitions. */
export const pageSlide = {
  enter: { [NAV.forward]: NAV.forward, [NAV.back]: NAV.back, default: "none" },
  exit: { [NAV.forward]: NAV.forward, [NAV.back]: NAV.back, default: "none" },
};

/**
 * Shared-element names. A name must be unique on a page, so per-item names carry the id.
 * The dial (`dial`) and the nav pill (`nav-pill`) are named in CSS instead.
 */
export const shared = {
  /** Coffee / recipe title: dial header ⇄ sheet title ⇄ ticket title. */
  title: (recipeId: string) => `title-${recipeId}`,
  /** « Jouer la partition » pill ⇄ the guided mode's ink slot. */
  play: (recipeId: string) => `play-${recipeId}`,
  /** Nav pill scan button ⇄ L'étiquette viewfinder. */
  scanner: "scanner",
  /** Empty shelf slot ⇄ Le cartel viewfinder. */
  shelfSlot: "shelf-slot",
} as const;
