#!/usr/bin/env node
/**
 * The app and its Supabase in a kind cluster; see deploy/README.md.
 *   npm run k8s:kind       the cluster (deploy/kind/cluster.yaml) and the image registry next to it
 *   npm run k8s:flux       install Flux, give it a deploy key, write the cluster's settings, apply deploy/flux
 *   npm run k8s:supabase   the Supabase operator and this app's project, with Helm (deploy/supabase)
 *   npm run k8s:db         apply supabase/migrations to that project's Postgres
 *   npm run k8s:env        the app's secret (web-env), from that project's keys
 *   npm run k8s:local      build the image here (tag "local"), push it to the registry, run it
 * Every command but k8s:kind acts on the kubectl context KUBE_CONTEXT (default: kind-apps).
 */
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const REPO = "AntoninLaudon/Coffee";
const CLUSTER = "apps"; // deploy/kind/cluster.yaml
const CONTEXT = process.env.KUBE_CONTEXT || `kind-${CLUSTER}`;
/**
 * The image registry, a container next to the cluster: localhost:5001 from the host and from
 * the nodes (aliased below), kind-registry:5000 from pods (deploy/flux/image.yaml).
 */
const REGISTRY = { name: "kind-registry", port: "5001", image: "registry:3" };
const IMAGE = `localhost:${REGISTRY.port}/cafeotheque`;
const NAMESPACE = "cafeotheque";
/** This app's Supabase project (deploy/supabase/cafeotheque-values.yaml). */
const SUPABASE = { namespace: "supabase", name: "cafeotheque" };
const FLUX_VERSION = "v2.10.1";
/** The public addresses: ${…} in deploy/supabase (deploy/flux/app.yaml), and the app's secret. */
const SETTINGS = { APP_URL: "http://localhost:8080", MAILBOX_URL: "http://localhost:8025" };

const run = (cmd, args, opts = {}) =>
  execFileSync(cmd, args, { stdio: ["pipe", "inherit", "inherit"], ...opts });
const read = (cmd, args) =>
  execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const kubectl = (args, opts) => run("kubectl", ["--context", CONTEXT, ...args], opts);
const kubectlRead = (args) => read("kubectl", ["--context", CONTEXT, ...args]);
const exists = (kind, name, namespace) => {
  try {
    kubectlRead(["get", kind, name, "-n", namespace]);
    return true;
  } catch {
    return false;
  }
};
const apply = (object) => kubectl(["apply", "-f", "-"], { input: JSON.stringify(object) });

/** Applies a secret through stdin: its values never show in `ps` or land in a file. */
function applySecret(name, namespace, stringData) {
  apply({
    apiVersion: "v1",
    kind: "Secret",
    type: "Opaque",
    metadata: { name, namespace },
    stringData,
  });
}

/** A key of a secret, decoded, for this script only: never printed. */
function secretValue(namespace, name, key) {
  const jsonpath = `jsonpath={.data.${key.replaceAll(".", "\\.")}}`;
  const b64 = kubectlRead(["get", "secret", name, "-n", namespace, "-o", jsonpath]);
  if (!b64) throw new Error(`No ${key} in secret ${namespace}/${name}`);
  return Buffer.from(b64, "base64").toString("utf8");
}

/** The cluster and its registry, as kind documents it (kind.sigs.k8s.io/docs/user/local-registry). */
function kind() {
  read("kind", ["version"]); // fails early when kind is missing
  const state = (() => {
    try {
      return read("docker", ["inspect", "-f", "{{.State.Running}}", REGISTRY.name]).trim();
    } catch {
      return "missing";
    }
  })();
  if (state === "missing") {
    run("docker", [
      "run",
      "-d",
      "--restart=always",
      "-p",
      `127.0.0.1:${REGISTRY.port}:5000`,
      "--network",
      "bridge",
      "--name",
      REGISTRY.name,
      REGISTRY.image,
    ]);
  } else if (state !== "true") {
    run("docker", ["start", REGISTRY.name]);
  }

  if (!read("kind", ["get", "clusters"]).split("\n").includes(CLUSTER)) {
    run("kind", ["create", "cluster", "--config", "deploy/kind/cluster.yaml"]);
  }

  // Inside a node, localhost is the node: its containerd pulls localhost:5001/… from the registry.
  const dir = `/etc/containerd/certs.d/localhost:${REGISTRY.port}`;
  for (const node of read("kind", ["get", "nodes", "--name", CLUSTER])
    .split("\n")
    .filter(Boolean)) {
    run("docker", ["exec", node, "mkdir", "-p", dir]);
    run("docker", ["exec", "-i", node, "cp", "/dev/stdin", `${dir}/hosts.toml`], {
      input: `[host."http://${REGISTRY.name}:5000"]\n`,
    });
  }
  const networks = read("docker", [
    "inspect",
    "-f",
    "{{json .NetworkSettings.Networks}}",
    REGISTRY.name,
  ]);
  if (!("kind" in JSON.parse(networks)))
    run("docker", ["network", "connect", "kind", REGISTRY.name]);

  run("kubectl", ["--context", `kind-${CLUSTER}`, "apply", "-f", "-"], {
    input: JSON.stringify({
      apiVersion: "v1",
      kind: "ConfigMap",
      metadata: { name: "local-registry-hosting", namespace: "kube-public" },
      data: {
        "localRegistryHosting.v1": `host: "localhost:${REGISTRY.port}"\nhelp: "https://kind.sigs.k8s.io/docs/user/local-registry/"\n`,
      },
    }),
  });
  console.log(`Cluster ${CLUSTER} (context kind-${CLUSTER}), registry localhost:${REGISTRY.port}`);
}

/**
 * The public addresses (ConfigMap flux-system/cluster-settings): APP_URL and MAILBOX_URL from
 * the environment when given, else as they were, else localhost.
 */
function settings() {
  const current = exists("configmap", "cluster-settings", "flux-system")
    ? JSON.parse(
        kubectlRead(["get", "configmap", "cluster-settings", "-n", "flux-system", "-o", "json"]),
      ).data
    : {};
  const data = Object.fromEntries(
    Object.entries(SETTINGS).map(([key, fallback]) => [
      key,
      process.env[key] || current?.[key] || fallback,
    ]),
  );
  apply({
    apiVersion: "v1",
    kind: "ConfigMap",
    metadata: { name: "cluster-settings", namespace: "flux-system" },
    data,
  });
  return data;
}

/** The app's settings: this project's Supabase, inside the cluster. */
function env() {
  const { namespace, name } = SUPABASE;
  const data = {
    SUPABASE_URL: `http://${name}-envoy.${namespace}.svc.cluster.local:8000`,
    SUPABASE_PUBLISHABLE_KEY: secretValue(namespace, `${name}-jwt`, "publishable-key"),
    // The sign-in page links to the inbox (deploy/supabase/mailpit.yaml).
    MAILBOX_URL: settings().MAILBOX_URL,
  };
  const claude = process.env.ANTHROPIC_API_KEY;
  if (claude) data.ANTHROPIC_API_KEY = claude;
  kubectl(["apply", "-f", "deploy/k8s/namespace.yaml"]);
  applySecret("web-env", NAMESPACE, data);
  console.log(
    `web-env: ${data.SUPABASE_URL}${claude ? ", with the Claude key" : ", no Claude key (photos off)"}`,
  );
}

/**
 * The operator and this app's project (deploy/supabase), from the working copy, with ${…}
 * replaced as Flux does; then waits until they are ready.
 */
function supabase() {
  const vars = settings();
  const manifests = read("kubectl", ["kustomize", "deploy/supabase"]).replace(
    /\$\{(\w+)\}/g,
    (_, key) => {
      if (!(key in vars)) throw new Error(`deploy/supabase uses \${${key}}, not a cluster setting`);
      return vars[key];
    },
  );
  kubectl(["apply", "-f", "-"], { input: manifests });
  for (const release of ["supabase-operator", "cafeotheque-supabase"]) {
    kubectl(
      ["wait", "-n", "flux-system", `helmrelease/${release}`, "--for=condition=Ready"].concat([
        "--timeout=10m",
      ]),
    );
  }
  kubectl(
    ["wait", "-n", SUPABASE.namespace, `project/${SUPABASE.name}`, "--for=condition=Ready"].concat([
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
    ["--context", CONTEXT, "port-forward", "-n", namespace, `svc/${name}-postgres`, `${port}:5432`],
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

/** The working tree, built here and run under the tag "local" (Flux puts main's back, see README). */
function local() {
  const image = `${IMAGE}:local`;
  run("docker", ["build", "-t", image, "."]);
  run("docker", ["push", image]);
  const manifests = read("kubectl", ["kustomize", "deploy/k8s"]).replaceAll(
    new RegExp(`image: ${IMAGE}:\\S+`, "g"),
    `image: ${image}`,
  );
  kubectl(["apply", "-f", "-"], { input: manifests });
  kubectl(["rollout", "restart", "deployment/web", "-n", NAMESPACE]);
  kubectl(["rollout", "status", "deployment/web", "-n", NAMESPACE, "--timeout=3m"]);
  console.log(settings().APP_URL);
}

function flux() {
  const version = read("flux", ["version", "--client"]);
  if (!version.includes(FLUX_VERSION)) throw new Error(`Flux CLI ${FLUX_VERSION} expected`);
  run("flux", [
    "install",
    "--context",
    CONTEXT,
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
        "--context",
        CONTEXT,
        "-n",
        "flux-system",
        `--url=ssh://git@github.com/${REPO}.git`,
      ]);
      // Only the public half leaves the cluster, as the repository's deploy key.
      const pub = kubectlRead([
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
      run("gh", [
        "repo",
        "deploy-key",
        "add",
        join(dir, "key.pub"),
        "-R",
        REPO,
        "--allow-write",
        "--title",
        `Flux (${CONTEXT})`,
      ]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  const { APP_URL } = settings();
  kubectl(["apply", "-k", "deploy/flux"]);
  console.log(`Flux follows main; the app's address: ${APP_URL}`);
}

const commands = { kind, flux, supabase, db, env, local };
const command = commands[process.argv[2]];
if (!command) {
  console.error(`Usage: node scripts/k8s.mjs ${Object.keys(commands).join("|")}`);
  process.exit(1);
}
await command();
