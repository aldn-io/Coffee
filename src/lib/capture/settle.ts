import { unstable_rethrow } from "next/navigation";

/** Shown when a Server Action never answered: offline, server down, request refused. */
export const NO_ANSWER = "Pas de réponse du serveur. Vérifie la connexion, puis réessaie.";

/**
 * Browser side: a Server Action that throws becomes `failed`, so the screen can say so instead
 * of spinning forever. Redirects (signed out mid-way) still go through.
 */
export async function settle<T>(call: Promise<T>, failed: T): Promise<T> {
  try {
    return await call;
  } catch (e) {
    unstable_rethrow(e);
    console.error("[capture] action failed:", e);
    return failed;
  }
}
