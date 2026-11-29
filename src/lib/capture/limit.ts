import "server-only";
import { createClient } from "@/lib/supabase/server";

export const LIMIT_MESSAGE =
  "Beaucoup de lectures en une heure : réessaie plus tard, ou saisis à la main.";

/**
 * One Claude call for this user, if the hourly ceiling allows it (30 per hour, enforced in
 * Postgres by take_capture_call). False means: do not call Claude.
 */
export async function takeCaptureCall(kind: "bag" | "appliance" | "registry"): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("take_capture_call", { p_kind: kind });
  if (error) {
    console.error("[capture] limit check failed:", error.message);
    return false;
  }
  return data === true;
}
