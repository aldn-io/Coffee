/**
 * Deterministic ids for the local seed, shared by scripts/seed.ts and the e2e tests,
 * so tests can open « /partition/<Guji N° 01> » without querying the database.
 */
import { createHash } from "node:crypto";

/** Name-based UUID (v5 layout, SHA-1 of a namespaced name). */
export function seedId(name: string): string {
  const h = createHash("sha1").update(`ma-cafeotheque:${name}`).digest("hex");
  const variant = ((parseInt(h[16], 16) & 0x3) | 0x8).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export const SEED_USERS = {
  antonin: { email: "antonin@cafeotheque.test", firstName: "Antonin" },
  camille: { email: "camille@cafeotheque.test", firstName: "Camille" },
  /** Starts every run empty: the capture tests add coffees and equipment as her. */
  lou: { email: "lou@cafeotheque.test", firstName: "Lou" },
} as const;

export type SeedUser = keyof typeof SEED_USERS;

/** Fixture recipe id (« guji-1 ») → seeded recipe uuid. */
export const recipeId = (fixtureId: string) => seedId(`recipe:${fixtureId}`);
export const coffeeId = (fixtureId: string) => seedId(`coffee:${fixtureId}`);
