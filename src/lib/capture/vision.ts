import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import { LOCALE, type ErrorKey } from "@/i18n";
import fakes from "./fakes.json";
import { ApplianceReading, BagReading, type CaptureResult } from "./schemas";

/**
 * Claude reads what the camera saw (PLAN.md §1b): Haiku 5.5 for both calls by default,
 * models overridable per call by env. Structured outputs keep the answer in our schema;
 * every failure ends in an error key (shown in the app's language) and the manual form.
 */

const MODELS = {
  bag: process.env.CLAUDE_MODEL_BAG ?? "claude-haiku-5-5",
  appliance: process.env.CLAUDE_MODEL_EQUIPMENT ?? "claude-haiku-5-5",
};

/** The app's language, in English, for the instructions ("French"). */
const LANGUAGE = new Intl.DisplayNames(["en"], { type: "language" }).of(LOCALE) ?? "English";

const BAG_SYSTEM = `You read photos of coffee bags for a coffee app.
Report only what is printed on the bag. When a field is not printed or not readable, return null: never guess.
Write the country and process in ${LANGUAGE}. Keep names (region, farm, roaster) as printed.`;

const APPLIANCE_SYSTEM = `You identify coffee appliances (espresso machines, grinders, scales, kettles) on photos for a coffee app.
Give brand and model only when you recognise them from the photo; otherwise null.
For a grinder, give the numbers of its adjustment dial when they are visible or well known for that model; otherwise null.
Write descriptions in ${LANGUAGE}, short.`;

const REGISTRY_SYSTEM = `You normalise coffee product records from a public product database for a coffee app.
Use only the record's fields. When a field cannot be derived from them, return null: never guess.
Write the country and process in ${LANGUAGE}.`;

type Image = { mediaType: "image/jpeg" | "image/png" | "image/webp"; data: string };

/** In e2e (and locally on demand) the external services are replaced by fixed answers. */
export function fakeExternals(): boolean {
  const local = /127\.0\.0\.1|localhost/.test(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
  return process.env.CAPTURE_FAKE === "1" && local;
}

const FAKE_BAG = fakes.bag as BagReading;
/** The mockup's label (design/canvas/Ajouter.dc.html), so screenshot tests can compare. */
const FAKE_REGISTRY = fakes.registry as BagReading;
const FAKE_APPLIANCE = fakes.appliance as ApplianceReading;

function friendly(error: unknown): ErrorKey {
  if (error instanceof Anthropic.AuthenticationError) return "claudeKeyRefused";
  if (error instanceof Anthropic.RateLimitError) return "claudeBusy";
  if (error instanceof Anthropic.APIConnectionError) return "claudeDown";
  if (error instanceof Anthropic.BadRequestError) return "claudePhotoUnreadable";
  if (error instanceof Anthropic.APIError) return "claudeFailed";
  if (error instanceof Error && /API_KEY|apiKey|authToken/i.test(error.message)) {
    return "claudeNoKey";
  }
  return "claudeFailed";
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
      return { ok: false, error: "claudeRefused", fallback: "manual" };
    }
    if (response.stop_reason === "max_tokens" || !response.parsed_output) {
      return { ok: false, error: "claudeFailed", fallback: "manual" };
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

/** PHOTO mode: what the bag says. */
export async function readBag(img: Image): Promise<CaptureResult<BagReading>> {
  if (fakeExternals()) return { ok: true, value: FAKE_BAG, confidence: "high" };
  return ask(BagReading, {
    model: MODELS.bag,
    effort: "low", // extraction of printed text
    system: BAG_SYSTEM,
    content: [imageBlock(img), { type: "text", text: "Read this coffee bag." }],
  });
}

/** The equipment card: which appliance this is. */
export async function identifyAppliance(img: Image): Promise<CaptureResult<ApplianceReading>> {
  if (fakeExternals()) return { ok: true, value: FAKE_APPLIANCE, confidence: "medium" };
  return ask(ApplianceReading, {
    model: MODELS.appliance,
    effort: "medium", // recognition, close models
    system: APPLIANCE_SYSTEM,
    content: [imageBlock(img), { type: "text", text: "Which appliance is this?" }],
  });
}

/** CODE mode: an Open Food Facts record put into our shape (text only, no image). */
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
