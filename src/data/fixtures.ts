/**
 * Mockup data, as in design/canvas. Grind settings and recipes are invented examples
 * (see the handoff); bracketed values are placeholders that real data will fill.
 * Replaced by Supabase queries in P3.
 */
import type { CollectionEntry, Coffee, Equipment, Profile, Recipe } from "./types";

export const profile: Profile = {
  firstName: "Antonin",
  authProvider: "SSO",
  coffeesCount: 12,
  recipesCount: 7,
  units: "g",
  lang: "FR",
};

export const equipment: Equipment[] = [
  { id: "machine-1", type: "machine", brand: "Sage", model: "Bambino Plus", shelfSlot: 1 },
  {
    id: "grinder-1",
    type: "grinder",
    model: "DF54 V4",
    shelfSlot: 2,
    // Illustrative scale from the mockup; the real DF54 graduation is still to confirm.
    grindScale: { min: 0, max: 30, majorEvery: 5 },
  },
];

export const coffees: Coffee[] = [
  {
    id: "cerrado",
    region: "Cerrado",
    country: "Brésil",
    roaster: "[Torréfacteur]",
    roast: "foncée",
  },
  {
    id: "huila",
    region: "Huila",
    country: "Colombie",
    roaster: "[Torréfacteur]",
    roast: "moyenne",
  },
  { id: "guji", region: "Guji", country: "Éthiopie", roaster: "[Torréfacteur]", roast: "claire" },
  { id: "nyeri", region: "Nyeri", country: "Kenya", roaster: "[Torréfacteur]", roast: "claire" },
];

export const collection: CollectionEntry[] = [
  { coffeeId: "cerrado", num: 3, shortCode: "CE", defaultRecipeId: "cerrado-1" },
  { coffeeId: "huila", num: 2, shortCode: "HU", defaultRecipeId: "huila-1" },
  { coffeeId: "guji", num: 1, shortCode: "GU", defaultRecipeId: "guji-1" },
  { coffeeId: "nyeri", num: 4, shortCode: "NY", defaultRecipeId: "nyeri-1" },
];

/** Coffee shown first on the dial (last one used). */
export const lastCoffeeId = "guji";

/** L'étiquette: what a barcode scan found in the registry (mockup end state). */
export const registryMatch: Coffee = {
  id: "huila-250",
  region: "Huila",
  country: "Colombie",
  roaster: "[Torréfacteur]",
  roast: "moyenne",
  barcode: "[CODE-BARRES]",
  weightG: 250,
};

/** Le cartel: what Claude identified on the photo (mockup placeholders). */
export const identifiedAppliance = {
  type: "grinder" as const,
  name: "[Marque] [Modèle]",
  rows: [
    { label: "Type", value: "[type de meules]" },
    { label: "Usage", value: "[espresso · filtre]" },
    { label: "Graduation", value: "[plage]" },
  ],
};

const AUTHOR = "[Prénom]";
const MACHINE = "Sage Bambino Plus";
const GRINDER = "DF54 V4";

export const recipes: Recipe[] = [
  {
    id: "guji-1",
    num: 1,
    coffeeId: "guji",
    author: AUTHOR,
    machine: MACHINE,
    grinder: GRINDER,
    grind: 14,
    doseG: 18,
    yieldG: 36,
    timeS: 28,
    preinfusionS: 8,
    steps: [
      {
        id: "g1",
        meta: "MOUDRE 18 G",
        label: "Moudre 18 g à la mouture 14",
      },
      {
        id: "g2",
        meta: "DANS LA TASSE",
        label: "Un carré de chocolat au fond de la tasse",
        note: "Il fond pendant l’extraction, pas besoin de remuer tout de suite.",
        extra: { object: "chocolate" },
        atS: 0,
      },
      {
        id: "g3",
        meta: "0:00",
        label: "Lancer le shot",
        note: "La Bambino Plus fait la préinfusion toute seule.",
        atS: 0,
      },
      {
        id: "g4",
        meta: "→ 36 G",
        label: "La pression monte, le café coule",
        note: "Garde un œil sur la balance plutôt que sur le chrono.",
      },
      {
        id: "g5",
        meta: "36 G · ≈ 28 S",
        label: "Stop à 36 g dans la tasse",
        note: "Remue pour mélanger le chocolat, puis goûte.",
        atS: 28,
      },
    ],
  },
  {
    id: "guji-2",
    num: 2,
    coffeeId: "guji",
    title: "Allongé vanille",
    author: AUTHOR,
    machine: MACHINE,
    grinder: GRINDER,
    grind: 15,
    doseG: 18,
    yieldG: 40,
    timeS: 30,
    preinfusionS: 8,
    steps: [
      { id: "a1", meta: "MOUDRE 18 G", label: "Moudre 18 g à la mouture 15" },
      {
        id: "a2",
        meta: "DANS LA TASSE",
        label: "Une goutte de vanille au fond de la tasse",
        extra: {},
        atS: 0,
      },
      { id: "a3", meta: "0:00", label: "Lancer le shot", atS: 0 },
      { id: "a4", meta: "40 G · ≈ 30 S", label: "Stop à 40 g dans la tasse", atS: 30 },
    ],
  },
  {
    id: "guji-3",
    num: 3,
    coffeeId: "guji",
    title: "Ristretto serré",
    author: AUTHOR,
    machine: MACHINE,
    grinder: GRINDER,
    grind: 12,
    doseG: 18,
    yieldG: 27,
    timeS: 25,
    preinfusionS: 8,
    steps: [
      { id: "r1", meta: "MOUDRE 18 G", label: "Moudre 18 g à la mouture 12" },
      { id: "r2", meta: "0:00", label: "Lancer le shot", atS: 0 },
      { id: "r3", meta: "27 G · ≈ 25 S", label: "Stop à 27 g dans la tasse", atS: 25 },
    ],
  },
  {
    id: "guji-4",
    num: 4,
    coffeeId: "guji",
    title: "Cortado",
    author: AUTHOR,
    machine: MACHINE,
    grinder: GRINDER,
    grind: 14,
    doseG: 18,
    yieldG: 36,
    timeS: 28,
    preinfusionS: 8,
    withMilk: true,
    steps: [
      { id: "c1", meta: "MOUDRE 18 G", label: "Moudre 18 g à la mouture 14" },
      { id: "c2", meta: "0:00", label: "Lancer le shot", atS: 0 },
      { id: "c3", meta: "36 G · ≈ 28 S", label: "Stop à 36 g dans la tasse", atS: 28 },
      { id: "c4", meta: "LAIT", label: "Ajouter autant de lait chaud" },
    ],
  },
  {
    id: "cerrado-1",
    num: 1,
    coffeeId: "cerrado",
    author: AUTHOR,
    machine: MACHINE,
    grinder: GRINDER,
    grind: 9,
    doseG: 18,
    yieldG: 36,
    timeS: 26,
    preinfusionS: 8,
    steps: [
      { id: "ce1", meta: "MOUDRE 18 G", label: "Moudre 18 g à la mouture 9" },
      { id: "ce2", meta: "0:00", label: "Lancer le shot", atS: 0 },
      { id: "ce3", meta: "36 G · ≈ 26 S", label: "Stop à 36 g dans la tasse", atS: 26 },
    ],
  },
  {
    id: "huila-1",
    num: 1,
    coffeeId: "huila",
    author: AUTHOR,
    machine: MACHINE,
    grinder: GRINDER,
    grind: 11,
    doseG: 18,
    yieldG: 38,
    timeS: 30,
    preinfusionS: 8,
    steps: [
      { id: "h1", meta: "MOUDRE 18 G", label: "Moudre 18 g à la mouture 11" },
      { id: "h2", meta: "0:00", label: "Lancer le shot", atS: 0 },
      { id: "h3", meta: "38 G · ≈ 30 S", label: "Stop à 38 g dans la tasse", atS: 30 },
    ],
  },
  {
    id: "nyeri-1",
    num: 1,
    coffeeId: "nyeri",
    author: AUTHOR,
    machine: "Filtre",
    grinder: GRINDER,
    grind: 18,
    doseG: 15,
    yieldG: 250,
    timeS: 180,
    preinfusionS: 30,
    steps: [
      { id: "n1", meta: "MOUDRE 15 G", label: "Moudre 15 g à la mouture 18" },
      { id: "n2", meta: "0:00", label: "Bloom avec 40 g d’eau", atS: 0 },
      { id: "n3", meta: "0:30", label: "Verser jusqu’à 250 g", atS: 30 },
      { id: "n4", meta: "≈ 3:00", label: "Laisser couler, puis servir", atS: 180 },
    ],
  },
];
