import { recipeId } from "../scripts/seed-ids";

/** Seeded screens (scripts/seed.ts): ids are deterministic, so tests can link to them. */
export const GUJI = `/partition/${recipeId("guji-1")}`;
export const GUJI_PLAY = `${GUJI}/jouer`;
export const GUJI_WRITE = `${GUJI}/ecrire`;
export const ALLONGE = `/partition/${recipeId("guji-2")}`;

export const AS_CAMILLE = { storageState: "e2e/.auth/camille.json" };
export const SIGNED_OUT = { storageState: { cookies: [], origins: [] } };

/** Barcode the fake registry knows (FAKE_KNOWN_BARCODE in src/lib/capture/registry.ts). */
export const KNOWN_BARCODE = "4006381333931";
export const AS_LOU = { storageState: "e2e/.auth/lou.json" };
