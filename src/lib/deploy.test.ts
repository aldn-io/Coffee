import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Every file under a folder, recursively. */
function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)],
  );
}

describe("deploy", () => {
  it("sends the same sign-in e-mail locally and from Kubernetes", () => {
    const local = readFileSync("supabase/templates/magic_link.html", "utf8");
    const cluster = readFileSync("deploy/supabase/email/magic_link.html", "utf8");
    expect(cluster).toBe(local);
  });

  it("only substitutes the cluster's settings into deploy/supabase", () => {
    // Flux replaces every ${…} there (deploy/flux/app.yaml), from scripts/k8s.mjs's SETTINGS.
    const script = readFileSync("scripts/k8s.mjs", "utf8");
    const settings = /const SETTINGS = \{([^}]*)\}/.exec(script)?.[1] ?? "";
    const keys = [...settings.matchAll(/(\w+): "/g)].map((m) => m[1]);
    expect(keys).toContain("APP_URL");
    for (const file of files("deploy/supabase")) {
      for (const [match, key] of readFileSync(file, "utf8").matchAll(/\$\{?(\w*)/g)) {
        expect(keys, `${file}: ${match}`).toContain(key);
      }
    }
  });
});
