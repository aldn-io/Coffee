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
  /** Into or out of an ink screen, which covers the page (the page underneath holds still). */
  cover: "cover",
} as const;

export const FORWARD = [NAV.forward];
export const BACK = [NAV.back];
/** To an ink screen (the equipment card), and back from it. */
export const COVER_IN = [NAV.forward, NAV.cover];
export const COVER_OUT = [NAV.back, NAV.cover];

/** Untyped enter: content revealed after the navigation, or a navigation the server started. */
export const REVEAL = "reveal";

/**
 * Enter/exit maps for a page wrapper: slide by direction. Without a direction, the arriving
 * screen rises into place (`reveal`) and the leaving one goes with the page underneath.
 */
export const pageSlide = {
  enter: { [NAV.forward]: NAV.forward, [NAV.back]: NAV.back, default: REVEAL },
  exit: { [NAV.forward]: NAV.forward, [NAV.back]: NAV.back, default: "none" },
};

/**
 * The same for an ink screen: whichever the direction, it comes up over the page and goes back
 * down. A paper screen and an ink one cross-fading would pass through grey.
 */
export const pageCover = {
  enter: { [NAV.forward]: NAV.cover, [NAV.back]: NAV.cover, default: REVEAL },
  exit: { [NAV.forward]: NAV.cover, [NAV.back]: NAV.cover, default: "none" },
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
