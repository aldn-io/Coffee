import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("deploy", () => {
  it("sends the same sign-in e-mail locally and from Kubernetes", () => {
    const local = readFileSync("supabase/templates/magic_link.html", "utf8");
    const cluster = readFileSync("deploy/supabase/email/magic_link.html", "utf8");
    expect(cluster).toBe(local);
  });
});
