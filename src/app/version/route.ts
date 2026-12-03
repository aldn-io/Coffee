import { connection } from "next/server";

/**
 * Which build is running: the image CI pushed and the commit it was built from, given to the
 * image when it was built (Dockerfile, .github/workflows/ci.yml). Null for a build made by
 * hand. Public, for a quick check after a deploy: it tells no more than the tags on GHCR.
 */
export async function GET() {
  await connection(); // at request time: prerendered, the values would be the build's own
  return Response.json(
    { image: process.env.APP_IMAGE || null, commit: process.env.APP_COMMIT || null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
