import { coffeeId, recipeId } from "../scripts/seed-ids";

/** Seeded screens (scripts/seed.ts): ids are deterministic, so tests can link to them. */
/** A recipe opens in guided mode. */
export const GUJI = `/recipe/${recipeId("guji-1")}`;
/** Someone else's recipe (Camille's, same numbers as the mockup's): the editor starts a new one. */
export const GUJI_WRITE = `/recipe/${recipeId("guji-4")}/edit`;
export const MY_GUJI_EDIT = `${GUJI}/edit`;
export const ALLONGE = `/recipe/${recipeId("guji-2")}`;
/** Guji's recipes page, opened from the dial. */
export const GUJI_COFFEE = `/coffee/${coffeeId("guji")}`;

export const AS_CAMILLE = { storageState: "e2e/.auth/camille.json" };
export const SIGNED_OUT = { storageState: { cookies: [], origins: [] } };

/** Barcode the fake registry knows (FAKE_KNOWN_BARCODE in src/lib/capture/registry.ts). */
export const KNOWN_BARCODE = "4006381333931";
