#!/usr/bin/env node
/**
 * Local development: a one-click sign-in link, no e-mail needed.
 *   npm run login                          → antonin@cafeotheque.test (demo data)
 *   npm run login -- camille@cafeotheque.test
 *   npm run login -- you@example.com 3100  → any address (created if new), other port
 * Refuses to run against anything but a local Supabase.
 */
import { createClient } from "@supabase/supabase-js";

try {
  process.loadEnvFile(".env.local");
} catch {
  // reported below
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error("Missing .env.local: run `npm run db:start && npm run db:env` first.");
  process.exit(1);
}
if (!/127\.0\.0\.1|localhost/.test(url)) {
  console.error(`Refusing: ${url} is not a local Supabase.`);
  process.exit(1);
}

const email = process.argv[2] ?? "antonin@cafeotheque.test";
const port = process.argv[3] ?? "3000";
const admin = createClient(url, secret, { auth: { persistSession: false } });

// A brand-new address needs an account before a sign-in link can exist.
const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
if (!list?.users.some((u) => u.email === email)) {
  const { error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
}

const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
if (error) throw error;
console.log(
  `\nOpen this in your browser to sign in as ${email} (single use, expires in 1 hour):\n\n` +
    `  http://localhost:${port}/auth/confirm?token_hash=${data.properties.hashed_token}&type=magiclink\n`,
);
