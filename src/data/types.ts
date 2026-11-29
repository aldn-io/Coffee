/**
 * Domain types. They mirror the Postgres model in PLAN.md §2 so that P3 can swap
 * the fixtures for Supabase queries without touching the screens.
 */

export type Roast = "claire" | "moyenne" | "foncée";

/** A grinder's dial: values the user can set, and where long ticks + numbers go. */
export interface GrindScale {
  min: number;
  max: number;
  majorEvery: number;
}

/** Shared coffee base: one row per real coffee, whoever added it. */
export interface Coffee {
  id: string;
  region: string; // « Guji »
  country: string; // « Éthiopie »
  roaster: string; // « [Torréfacteur] » until real data
  roast: Roast;
  barcode?: string;
  weightG?: number;
}

/** A coffee in one user's collection. */
export interface CollectionEntry {
  coffeeId: string;
  num: number; // N° in the user's collection
  shortCode: string; // 2 letters on the dial marker
  defaultRecipeId: string;
}

/** What the 3D cup shows at a step (0–1 except fill, 0–100). */
export interface CupState {
  fill: number;
  crema: number;
  chocolate: number;
  steam: number;
  alt: string; // canvas aria-label, e.g. « Tasse vide »
}

export type ExtraObject = "chocolate";

export interface RecipeStep {
  id: string;
  /** Mono caption after the step number in guided mode: « MOUDRE 18 G », « 0:00 », « → 36 G ». */
  meta: string;
  label: string;
  note?: string;
  /** Set when the step is an extra (EXTRA tag). `object` is drawn in the cup. */
  extra?: { object?: ExtraObject };
  /** Seconds from the shot start, when the step happens at a precise time (curve marker). */
  atS?: number;
  /** Explicit cup state; P2 derives it from the step's place when absent. */
  cup?: CupState;
}

/** Shared recipe (« partition »). Equipment labels are snapshotted at publish time. */
export interface Recipe {
  id: string;
  num: number; // « PARTITION N° 01 »
  coffeeId: string;
  title?: string; // others' recipes: « Allongé vanille »
  author: string;
  machine: string; // « Sage Bambino Plus »
  grinder: string; // « DF54 V4 »
  grind: number;
  doseG: number;
  yieldG: number;
  timeS: number;
  preinfusionS: number;
  withMilk?: boolean;
  steps: RecipeStep[];
}

export type EquipmentType = "machine" | "grinder" | "scale" | "kettle" | "other";

export interface Equipment {
  id: string;
  type: EquipmentType;
  brand?: string;
  model: string;
  shelfSlot: number; // 1-based position on the counter
  grindScale?: GrindScale; // grinders only
}

export interface Profile {
  firstName: string;
  authProvider: string; // « SSO »
  coffeesCount: number;
  recipesCount: number;
  units: "g";
  lang: "FR";
}
