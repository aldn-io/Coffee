import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import { ApplianceReading, BagReading, type CaptureResult } from "./schemas";

/**
 * Claude reads what the camera saw (PLAN.md §1b): Haiku 5.5 for both calls by default,
 * models overridable per call by env. Structured outputs keep the answer in our schema;
 * every failure ends in a French message and a fallback to the manual form.
 */

const MODELS = {
  bag: process.env.CLAUDE_MODEL_BAG ?? "claude-haiku-5-5",
  appliance: process.env.CLAUDE_MODEL_EQUIPMENT ?? "claude-haiku-5-5",
};

const BAG_SYSTEM = `You read photos of coffee bags for a French coffee app.
Report only what is printed on the bag. When a field is not printed or not readable, return null: never guess.
Write the country, process and roast in French. Keep names (region, farm, roaster) as printed.`;

const APPLIANCE_SYSTEM = `You identify coffee appliances (espresso machines, grinders, scales, kettles) on photos for a French coffee app.
Give brand and model only when you recognise them from the photo; otherwise null.
For a grinder, give the numbers of its adjustment dial when they are visible or well known for that model; otherwise null.
Write descriptions in French, short.`;

const REGISTRY_SYSTEM = `You normalise coffee product records from a public product database for a French coffee app.
Use only the record's fields. When a field cannot be derived from them, return null: never guess.
Write the country, process and roast in French.`;

type Image = { mediaType: "image/jpeg" | "image/png" | "image/webp"; data: string };

/** In e2e (and locally on demand) the external services are replaced by fixed answers. */
export function fakeExternals(): boolean {
  const local = /127\.0\.0\.1|localhost/.test(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
  return process.env.CAPTURE_FAKE === "1" && local;
}

const FAKE_BAG: BagReading = {
  is_coffee_bag: true,
  region: "Sidamo",
  country: "Éthiopie",
  roaster: "Torréfaction Démo",
  roast: "claire",
  process: "lavé",
  weight_g: 250,
  confidence: "high",
};

/** The mockup's label (design/canvas/Ajouter.dc.html), so screenshot tests can compare. */
const FAKE_REGISTRY: BagReading = {
  is_coffee_bag: true,
  region: "Huila",
  country: "Colombie",
  roaster: "[Torréfacteur]",
  roast: "moyenne",
  process: null,
  weight_g: 250,
  confidence: "high",
};

const FAKE_APPLIANCE: ApplianceReading = {
  is_coffee_appliance: true,
  type: "grinder",
  brand: "[Marque]",
  model: "[Modèle]",
  kind: "[type de meules]",
  usage: "[espresso · filtre]",
  grind_scale: { min: 0, max: 50, major_every: 10 },
  confidence: "medium",
};

function friendly(error: unknown): string {
  if (error instanceof Anthropic.AuthenticationError) return "La clé Claude est refusée.";
  if (error instanceof Anthropic.RateLimitError)
    return "Trop de demandes : réessaie dans un instant.";
  if (error instanceof Anthropic.APIConnectionError) return "Claude ne répond pas. Réessaie.";
  if (error instanceof Anthropic.BadRequestError) return "La photo n’a pas pu être lue.";
  if (error instanceof Anthropic.APIError) return "La lecture automatique a échoué.";
  if (error instanceof Error && /API_KEY|apiKey|authToken/i.test(error.message)) {
    return "Lecture automatique indisponible : aucune clé Claude n’est configurée.";
  }
  return "La lecture automatique a échoué.";
}

async function ask<S extends z.ZodType>(
  schema: S,
  opts: {
    model: string;
    effort: "low" | "medium";
    system: string;
    content: Anthropic.ContentBlockParam[];
  },
): Promise<CaptureResult<z.infer<S>>> {
  try {
    const client = new Anthropic();
    const response = await client.messages.parse({
      model: opts.model,
      max_tokens: 8000,
      system: opts.system,
      output_config: { effort: opts.effort, format: zodOutputFormat(schema) },
      messages: [{ role: "user", content: opts.content }],
    });
    // Haiku 5.5 has no server-side refusal fallback: a decline ends here.
    if (response.stop_reason === "refusal") {
      return { ok: false, error: "Claude n’a pas voulu lire cette photo.", fallback: "manual" };
    }
    if (response.stop_reason === "max_tokens" || !response.parsed_output) {
      return { ok: false, error: "La lecture automatique a échoué.", fallback: "manual" };
    }
    return { ok: true, value: response.parsed_output };
  } catch (error) {
    console.error("[capture] Claude call failed:", error instanceof Error ? error.message : error);
    return { ok: false, error: friendly(error), fallback: "manual" };
  }
}

const imageBlock = (img: Image): Anthropic.ContentBlockParam => ({
  type: "image",
  source: { type: "base64", media_type: img.mediaType, data: img.data },
});

/** « PHOTO »: what the bag says. */
export async function readBag(img: Image): Promise<CaptureResult<BagReading>> {
  if (fakeExternals()) return { ok: true, value: FAKE_BAG, confidence: "high" };
  return ask(BagReading, {
    model: MODELS.bag,
    effort: "low", // extraction of printed text
    system: BAG_SYSTEM,
    content: [imageBlock(img), { type: "text", text: "Lis ce paquet de café." }],
  });
}

/** Le cartel: which appliance this is. */
export async function identifyAppliance(img: Image): Promise<CaptureResult<ApplianceReading>> {
  if (fakeExternals()) return { ok: true, value: FAKE_APPLIANCE, confidence: "medium" };
  return ask(ApplianceReading, {
    model: MODELS.appliance,
    effort: "medium", // recognition, close models
    system: APPLIANCE_SYSTEM,
    content: [imageBlock(img), { type: "text", text: "Quel est cet appareil ?" }],
  });
}

/** « CODE »: an Open Food Facts record put into our shape (text only, no image). */
export async function normaliseRegistryRecord(
  record: Record<string, unknown>,
): Promise<CaptureResult<BagReading>> {
  if (fakeExternals()) return { ok: true, value: FAKE_REGISTRY, confidence: "high" };
  return ask(BagReading, {
    model: MODELS.bag,
    effort: "low",
    system: REGISTRY_SYSTEM,
    content: [{ type: "text", text: JSON.stringify(record) }],
  });
}
