import { connection } from "next/server";

/**
 * Which build is running: the image CI pushed and the commit it was built from, given to the
 * image when it was built (Dockerfile, .github/workflows/ci.yml), and when it was rolled out
 * (npm run k8s:deploy stamps the pod: deploy/k8s/deployment.yaml). Null where unknown (a build
 * made by hand, a local server). Public, for a quick check after a deploy.
 */
export async function GET() {
  await connection(); // at request time: prerendered, the values would be the build's own
  return Response.json(
    {
      image: process.env.APP_IMAGE || null,
      commit: process.env.APP_COMMIT || null,
      deployedAt: deployedAt(process.env.APP_DEPLOYED_AT),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/** The pod's stamp, when it is a date (the manifest's placeholder says "unknown"). */
function deployedAt(stamp: string | undefined): string | null {
  return stamp && !Number.isNaN(Date.parse(stamp)) ? stamp : null;
}
