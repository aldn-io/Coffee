#!/usr/bin/env node
/**
 * The app and its Supabase in Kubernetes on this PC (Docker Desktop), see deploy/README.md.
 *   npm run k8s:flux       install Flux, give it a deploy key, apply deploy/flux
 *   npm run k8s:supabase   the Supabase operator and this app's project, with Helm (deploy/supabase)
 *   npm run k8s:db         apply supabase/migrations to that project's Postgres
 *   npm run k8s:env        the app's secret (web-env), from that project's keys
 *   npm run k8s:local      build the image here (tag "local") and apply deploy/k8s
 *   npm run k8s:ghcr       pull secrets for GHCR, from a read:packages token on stdin
 */
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const REPO = "AntoninLaudon/Coffee";
const IMAGE = "ghcr.io/antoninlaudon/coffee";
const NAMESPACE = "cafeotheque";
/** This app's Supabase project (deploy/supabase/cafeotheque-values.yaml). */
const SUPABASE = { namespace: "supabase", name: "cafeotheque" };
const FLUX_VERSION = "v2.7.5"; // the newest that runs on Docker Desktop's Kubernetes 1.32

const run = (cmd, args, opts = {}) =>
  execFileSync(cmd, args, { stdio: ["pipe", "inherit", "inherit"], ...opts });
const read = (cmd, args) =>
  execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const exists = (kind, name, namespace) => {
  try {
    read("kubectl", ["get", kind, name, "-n", namespace]);
    return true;
  } catch {
    return false;
  }
};

/** Applies a secret through stdin: its values never show in `ps` or land in a file. */
function applySecret(name, namespace, stringData, type = "Opaque") {
  const secret = { apiVersion: "v1", kind: "Secret", type, metadata: { name, namespace } };
  run("kubectl", ["apply", "-f", "-"], { input: JSON.stringify({ ...secret, stringData }) });
}

/** A key of a secret, decoded, for this script only: never printed. */
function secretValue(namespace, name, key) {
  const jsonpath = `jsonpath={.data.${key.replaceAll(".", "\\.")}}`;
  const b64 = read("kubectl", ["get", "secret", name, "-n", namespace, "-o", jsonpath]);
  if (!b64) throw new Error(`No ${key} in secret ${namespace}/${name}`);
  return Buffer.from(b64, "base64").toString("utf8");
}

/** The app's settings: this project's Supabase, inside the cluster. */
function env() {
  const { namespace, name } = SUPABASE;
  const data = {
    SUPABASE_URL: `http://${name}-envoy.${namespace}.svc.cluster.local:8000`,
    SUPABASE_PUBLISHABLE_KEY: secretValue(namespace, `${name}-jwt`, "publishable-key"),
    // The sign-in page links to the inbox (deploy/supabase/mailpit.yaml).
    MAILBOX_URL: "http://localhost:8025",
  };
  const claude = process.env.ANTHROPIC_API_KEY;
  if (claude) data.ANTHROPIC_API_KEY = claude;
  run("kubectl", ["apply", "-f", "deploy/k8s/namespace.yaml"]);
  applySecret("web-env", NAMESPACE, data);
  console.log(
    `web-env: ${data.SUPABASE_URL}${claude ? ", with the Claude key" : ", no Claude key (photos off)"}`,
  );
}

/** The operator and this app's project, installed by Flux with Helm (deploy/supabase). */
function supabase() {
  run("kubectl", ["apply", "-k", "deploy/supabase"]);
  for (const release of ["supabase-operator", "cafeotheque-supabase"]) {
    run(
      "kubectl",
      ["wait", "-n", "flux-system", `helmrelease/${release}`].concat([
        "--for=condition=Ready",
        "--timeout=10m",
      ]),
    );
  }
  run(
    "kubectl",
    ["wait", "-n", SUPABASE.namespace, `project/${SUPABASE.name}`].concat([
      "--for=condition=Ready",
      "--timeout=10m",
    ]),
  );
}

/** supabase/migrations into the project's Postgres, as `supabase db push` does elsewhere. */
async function db() {
  const { namespace, name } = SUPABASE;
  const password = secretValue(namespace, `${name}-postgres-auth`, "password");
  const port = "54400";
  const forward = spawn(
    "kubectl",
    ["port-forward", "-n", namespace, `svc/${name}-postgres`].concat([`${port}:5432`]),
    { stdio: ["ignore", "pipe", "inherit"] },
  );
  try {
    await new Promise((resolve, reject) => {
      forward.stdout.on("data", (d) => String(d).includes("Forwarding") && resolve());
      forward.on("exit", () => reject(new Error("port-forward stopped")));
    });
    const url = `postgresql://postgres:${encodeURIComponent(password)}@127.0.0.1:${port}/postgres?sslmode=disable`;
    run("npx", ["supabase", "db", "push", `--remote=${url}`, "--include-all", "--yes"]);
  } finally {
    forward.kill();
  }
}

function local() {
  run("docker", ["build", "-t", `${IMAGE}:local`, "."]);
  run("kubectl", ["apply", "-k", "deploy/k8s"]);
  run("kubectl", ["rollout", "restart", "deployment/web", "-n", NAMESPACE]);
  run("kubectl", ["rollout", "status", "deployment/web", "-n", NAMESPACE, "--timeout=3m"]);
  console.log("http://localhost:8080");
}

/** For the cluster (pulling images) and for Flux (reading tags): a read:packages token. */
function ghcr() {
  const token = readFileSync(0, "utf8").trim();
  if (!token) throw new Error("Pipe a GitHub token with read:packages only: … | npm run k8s:ghcr");
  const user = read("gh", ["api", "user", "--jq", ".login"]).trim();
  const auth = Buffer.from(`${user}:${token}`).toString("base64");
  const config = JSON.stringify({
    auths: { "ghcr.io": { username: user, password: token, auth } },
  });
  run("kubectl", ["apply", "-f", "deploy/k8s/namespace.yaml"]);
  for (const namespace of [NAMESPACE, "flux-system"]) {
    if (!exists("namespace", namespace, "default")) continue;
    applySecret(
      "ghcr",
      namespace,
      { ".dockerconfigjson": config },
      "kubernetes.io/dockerconfigjson",
    );
  }
}

function flux() {
  const version = read("flux", ["version", "--client"]);
  if (!version.includes(FLUX_VERSION)) throw new Error(`Flux CLI ${FLUX_VERSION} expected`);
  run("flux", [
    "install",
    "--components-extra=image-reflector-controller,image-automation-controller",
  ]);

  // A deploy key that may push: the image tag goes back to main.
  if (!exists("secret", "cafeotheque-git", "flux-system")) {
    const dir = mkdtempSync(join(tmpdir(), "flux-key-"));
    try {
      read("flux", [
        "create",
        "secret",
        "git",
        "cafeotheque-git",
        "-n",
        "flux-system",
        `--url=ssh://git@github.com/${REPO}.git`,
      ]);
      // Only the public half leaves the cluster, as the repository's deploy key.
      const pub = read("kubectl", [
        "get",
        "secret",
        "cafeotheque-git",
        "-n",
        "flux-system",
        "-o",
        "jsonpath={.data.identity\\.pub}",
      ]);
      const key = Buffer.from(pub, "base64").toString("utf8").trim();
      if (!/^(ecdsa-sha2-|ssh-ed25519 )/.test(key)) throw new Error("No public key in the secret");
      writeFileSync(join(dir, "key.pub"), `${key}\n`);
      run(
        "gh",
        ["repo", "deploy-key", "add", join(dir, "key.pub"), "-R", REPO, "--allow-write"].concat([
          "--title",
          "Flux (Kubernetes on my PC)",
        ]),
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  // The registry token, also for Flux (it reads the image tags).
  if (exists("secret", "ghcr", NAMESPACE) && !exists("secret", "ghcr", "flux-system")) {
    const secret = JSON.parse(
      read("kubectl", ["get", "secret", "ghcr", "-n", NAMESPACE, "-o", "json"]),
    );
    const copy = { apiVersion: "v1", kind: "Secret", type: secret.type, data: secret.data };
    run("kubectl", ["apply", "-f", "-"], {
      input: JSON.stringify({ ...copy, metadata: { name: "ghcr", namespace: "flux-system" } }),
    });
  }
  run("kubectl", ["apply", "-k", "deploy/flux"]);
}

const commands = { flux, supabase, db, env, local, ghcr };
const command = commands[process.argv[2]];
if (!command) {
  console.error(`Usage: node scripts/k8s.mjs ${Object.keys(commands).join("|")}`);
  process.exit(1);
}
await command();
