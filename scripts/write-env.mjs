#!/usr/bin/env node
/**
 * Writes .env.local from the running local Supabase (`npx supabase status`).
 *   npm run db:env
 * Local-only development keys; .env.local is gitignored.
 */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const out = execFileSync("npx", ["supabase", "status", "-o", "json"], {
  encoding: "utf8",
  stdio: ["ignore", "pipe", "ignore"],
});
const s = JSON.parse(out.slice(out.indexOf("{")));
if (!s.API_URL || !s.PUBLISHABLE_KEY || !s.SECRET_KEY) {
  throw new Error("Local Supabase is not running: npm run db:start");
}

writeFileSync(
  ".env.local",
  `# Local Supabase (npm run db:start). Local-only development keys.
NEXT_PUBLIC_SUPABASE_URL=${s.API_URL}
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${s.PUBLISHABLE_KEY}
# Server-only: seeding and e2e sign-in. Never expose to the browser.
SUPABASE_SECRET_KEY=${s.SECRET_KEY}
`,
);
console.log(`wrote .env.local (${s.API_URL})`);
