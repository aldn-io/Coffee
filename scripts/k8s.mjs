#!/usr/bin/env node
/**
 * The app and its Supabase in Kubernetes; see deploy/README.md.
 *   npm run k8s:smtp       the SMTP server Auth sends e-mails through (password on stdin)
 *   npm run k8s:supabase   the Supabase operator and this app's project (Helm)
 *   npm run k8s:db         apply supabase/migrations to that project's Postgres
 *   npm run k8s:env        the app's secret (web-env), from that project's keys
 *   npm run k8s:ghcr       the image pull secret, from a read:packages token on stdin
 *   npm run k8s:runner -- <file>   CI's kubeconfig: an account that may only roll the app out
 *   npm run k8s:deploy -- [tag]    deploy/k8s with that image tag (CI), or the running one
 * They act on kubectl's current context (KUBE_CONTEXT to pick another).
 */
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const IMAGE = "ghcr.io/aldn-io/coffee";
const NAMESPACE = "cafeotheque";
/** This app's Supabase project (deploy/supabase/cafeotheque-values.yaml). */
const SUPABASE = { namespace: "supabase", name: "cafeotheque" };
/** supabase-community/supabase-kubernetes: the operator and the project at the same version. */
const CHARTS = {
  repo: "https://supabase-community.github.io/supabase-kubernetes",
  version: "0.8.6",
};
/** The app's public address: ${…} in deploy/supabase. */
const SETTINGS = { APP_URL: "http://localhost:8080" };
/** CI's account (npm run k8s:runner). */
const RUNNER = "deployer";

const CONTEXT = process.env.KUBE_CONTEXT;
const run = (cmd, args, opts = {}) =>
  execFileSync(cmd, args, { stdio: ["pipe", "inherit", "inherit"], ...opts });
const read = (cmd, args) =>
  execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const kube = (args) => (CONTEXT ? ["--context", CONTEXT, ...args] : args);
const kubectl = (args, opts) => run("kubectl", kube(args), opts);
const kubectlRead = (args) => read("kubectl", kube(args));
const helm = (args) => run("helm", CONTEXT ? ["--kube-context", CONTEXT, ...args] : args);
const exists = (kind, name, namespace) => {
  try {
    kubectlRead(["get", kind, name, "-n", namespace]);
    return true;
  } catch {
    return false;
  }
};
const apply = (object) => kubectl(["apply", "-f", "-"], { input: JSON.stringify(object) });

/**
 * Writes a secret through stdin: its values never show in `ps` or land in a file. Replaced whole,
 * not applied: `kubectl apply` would keep a key that is no longer given.
 */
function applySecret(name, namespace, stringData, type = "Opaque") {
  const secret = {
    apiVersion: "v1",
    kind: "Secret",
    type,
    metadata: { name, namespace },
    stringData,
  };
  const verb = exists("secret", name, namespace) ? "replace" : "create";
  kubectl([verb, "-f", "-"], { input: JSON.stringify(secret) });
}

/** A key of a secret, decoded, for this script only: never printed. */
function secretValue(namespace, name, key) {
  const jsonpath = `jsonpath={.data.${key.replaceAll(".", "\\.")}}`;
  const b64 = kubectlRead(["get", "secret", name, "-n", namespace, "-o", jsonpath]);
  if (!b64) throw new Error(`No ${key} in secret ${namespace}/${name}`);
  return Buffer.from(b64, "base64").toString("utf8");
}

/**
 * The settings (ConfigMap cafeotheque/settings): APP_URL from the environment when given, else
 * as it was, else localhost (through kubectl port-forward).
 */
function settings() {
  kubectl(["apply", "-f", "deploy/k8s/namespace.yaml"]);
  const current = exists("configmap", "settings", NAMESPACE)
    ? JSON.parse(kubectlRead(["get", "configmap", "settings", "-n", NAMESPACE, "-o", "json"])).data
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
    metadata: { name: "settings", namespace: NAMESPACE },
    data,
  });
  return data;
}

/** The operator and this app's project, with ${…} in its values replaced by the settings. */
function supabase() {
  const vars = settings();
  const chart = (release, name, namespace, extra = []) =>
    helm([
      "upgrade",
      "--install",
      release,
      name,
      "--repo",
      CHARTS.repo,
      "--version",
      CHARTS.version,
      "-n",
      namespace,
      "--create-namespace",
      ...extra,
    ]);

  chart("supabase-operator", "supabase-operator", "supabase-operator");
  kubectl(
    ["wait", "-n", "supabase-operator", "deployment", "--all", "--for=condition=Available"].concat(
      "--timeout=5m",
    ),
  );
  kubectl(["apply", "-k", "deploy/supabase"]);

  const values = readFileSync("deploy/supabase/cafeotheque-values.yaml", "utf8").replace(
    /\$\{(\w+)\}/g,
    (_, key) => {
      if (!(key in vars)) throw new Error(`deploy/supabase uses \${${key}}, not a setting`);
      return vars[key];
    },
  );
  const dir = mkdtempSync(join(tmpdir(), "supabase-values-"));
  try {
    writeFileSync(join(dir, "values.yaml"), values);
    chart(SUPABASE.name, "supabase-project", SUPABASE.namespace, ["-f", join(dir, "values.yaml")]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  kubectl(
    ["wait", "-n", SUPABASE.namespace, `project/${SUPABASE.name}`, "--for=condition=Ready"].concat(
      "--timeout=10m",
    ),
  );
  console.log(`Supabase ready; the app's address: ${vars.APP_URL}`);
}

/** supabase/migrations into the project's Postgres, as `supabase db push` does elsewhere. */
async function db() {
  const { namespace, name } = SUPABASE;
  const password = secretValue(namespace, `${name}-postgres-auth`, "password");
  const port = "54400";
  const forward = spawn(
    "kubectl",
    kube(["port-forward", "-n", namespace, `svc/${name}-postgres`, `${port}:5432`]),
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

/** The app's settings: this project's Supabase, inside the cluster. */
function env() {
  const { namespace, name } = SUPABASE;
  const data = {
    SUPABASE_URL: `http://${name}-envoy.${namespace}.svc.cluster.local:8000`,
    SUPABASE_PUBLISHABLE_KEY: secretValue(namespace, `${name}-jwt`, "publishable-key"),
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
 * The SMTP server Auth sends e-mails through (secret supabase/cafeotheque-smtp, read by
 * deploy/supabase/cafeotheque-values.yaml): SMTP_HOST, SMTP_PORT (default 587), SMTP_USER and
 * SMTP_SENDER (the From address) from the environment, the password on stdin.
 */
function smtp() {
  const pass = readFileSync(0, "utf8").trim();
  const {
    SMTP_HOST: host,
    SMTP_PORT: port = "587",
    SMTP_USER: user,
    SMTP_SENDER: sender,
  } = process.env;
  if (!host || !user || !sender || !pass) {
    throw new Error(
      "SMTP_HOST, SMTP_USER, SMTP_SENDER, and the password on stdin: … | npm run k8s:smtp",
    );
  }
  const { namespace, name } = SUPABASE;
  kubectl(["apply", "-f", "deploy/supabase/namespace.yaml"]);
  applySecret(`${name}-smtp`, namespace, { host, port, user, pass, sender });
  // Auth reads it when it starts.
  if (exists("deployment", `${name}-auth`, namespace)) {
    kubectl(["rollout", "restart", `deployment/${name}-auth`, "-n", namespace]);
  }
  console.log(`Secret ${namespace}/${name}-smtp: ${user} on ${host}:${port}, from ${sender}`);
}

/**
 * The pull secret for the private image (deploy/k8s/deployment.yaml): a token of a GitHub
 * account that can read it, under that account's name (GitHub tells which).
 */
async function ghcr() {
  const token = readFileSync(0, "utf8").trim();
  if (!token) throw new Error("Pipe a GitHub token with read:packages only: … | npm run k8s:ghcr");
  const res = await fetch("https://api.github.com/user", {
    headers: { Authorization: `Bearer ${token}`, "User-Agent": "k8s-ghcr" },
  });
  if (!res.ok) throw new Error(`GitHub refused the token (HTTP ${res.status})`);
  const { login: user } = await res.json();
  const auth = Buffer.from(`${user}:${token}`).toString("base64");
  kubectl(["apply", "-f", "deploy/k8s/namespace.yaml"]);
  applySecret(
    "ghcr",
    NAMESPACE,
    {
      ".dockerconfigjson": JSON.stringify({
        auths: { "ghcr.io": { username: user, password: token, auth } },
      }),
    },
    "kubernetes.io/dockerconfigjson",
  );
  console.log(`Secret ${NAMESPACE}/ghcr`);
}

/**
 * CI's account: in the app's namespace only, it may update the Deployment and the Service and
 * follow the rollout; no secrets. Its kubeconfig goes to the given file (readable by its owner only).
 */
function runner() {
  const file = process.argv[3];
  if (!file) throw new Error("Give the kubeconfig's path: npm run k8s:runner -- <file>");
  kubectl(["apply", "-f", "deploy/k8s/namespace.yaml"]);
  const metadata = { name: RUNNER, namespace: NAMESPACE };
  apply({ apiVersion: "v1", kind: "ServiceAccount", metadata });
  apply({
    apiVersion: "rbac.authorization.k8s.io/v1",
    kind: "Role",
    metadata,
    rules: [
      {
        apiGroups: ["apps"],
        resources: ["deployments"],
        verbs: ["get", "list", "watch", "create", "patch", "update"],
      },
      { apiGroups: ["apps"], resources: ["replicasets"], verbs: ["get", "list", "watch"] },
      {
        apiGroups: [""],
        resources: ["services"],
        verbs: ["get", "list", "create", "patch", "update"],
      },
      { apiGroups: [""], resources: ["pods"], verbs: ["get", "list", "watch"] },
    ],
  });
  apply({
    apiVersion: "rbac.authorization.k8s.io/v1",
    kind: "RoleBinding",
    metadata,
    roleRef: { apiGroup: "rbac.authorization.k8s.io", kind: "Role", name: RUNNER },
    subjects: [{ kind: "ServiceAccount", name: RUNNER, namespace: NAMESPACE }],
  });
  // A token that does not expire; deleting this secret revokes it.
  apply({
    apiVersion: "v1",
    kind: "Secret",
    type: "kubernetes.io/service-account-token",
    metadata: {
      name: `${RUNNER}-token`,
      namespace: NAMESPACE,
      annotations: { "kubernetes.io/service-account.name": RUNNER },
    },
  });
  kubectl(
    ["wait", "-n", NAMESPACE, `secret/${RUNNER}-token`, "--for=jsonpath={.data.token}"].concat(
      "--timeout=30s",
    ),
  );
  const token = secretValue(NAMESPACE, `${RUNNER}-token`, "token");

  // The cluster's address and CA, from the current context (only those leave this function).
  const { clusters } = JSON.parse(
    kubectlRead(["config", "view", "--minify", "--raw", "-o", "json"]),
  );
  const { server, "certificate-authority-data": ca } = clusters[0].cluster;
  const kubeconfig = {
    apiVersion: "v1",
    kind: "Config",
    clusters: [{ name: "cluster", cluster: { server, "certificate-authority-data": ca } }],
    users: [{ name: RUNNER, user: { token } }],
    contexts: [
      { name: RUNNER, context: { cluster: "cluster", user: RUNNER, namespace: NAMESPACE } },
    ],
    "current-context": RUNNER,
  };
  writeFileSync(file, JSON.stringify(kubeconfig, null, 2), { mode: 0o600 });
  console.log(`${file}: ${NAMESPACE}/${RUNNER} on ${server}`);
}

/**
 * deploy/k8s with the image tag given (CI: main-<run>-<sha>), or the running one; waits for the
 * rollout and, when the new version does not come up, puts the previous one back.
 */
function deploy() {
  let tag = process.argv[3];
  if (!tag) {
    const image = exists("deployment", "web", NAMESPACE)
      ? kubectlRead([
          "get",
          "deployment/web",
          "-n",
          NAMESPACE,
          "-o",
          "jsonpath={.spec.template.spec.containers[0].image}",
        ])
      : "";
    tag = image.split(":")[1];
    if (!tag) throw new Error("Give a tag: npm run k8s:deploy -- main-<run>-<sha>");
  }
  if (!/^[\w][\w.-]{0,127}$/.test(tag)) throw new Error(`Not an image tag: ${tag}`);

  const pattern = new RegExp(`^(\\s*image: )${IMAGE.replaceAll(".", "\\.")}(:\\S+)?$`, "m");
  const manifests = read("kubectl", ["kustomize", "deploy/k8s"]);
  if (!pattern.test(manifests)) throw new Error(`No ${IMAGE} in deploy/k8s`);
  kubectl(["apply", "-f", "-"], { input: manifests.replace(pattern, `$1${IMAGE}:${tag}`) });
  try {
    kubectl(["rollout", "status", "deployment/web", "-n", NAMESPACE, "--timeout=5m"]);
  } catch (error) {
    try {
      kubectl(["rollout", "undo", "deployment/web", "-n", NAMESPACE]);
    } catch {
      // The first rollout has nothing to go back to.
    }
    throw error;
  }
  console.log(`${IMAGE}:${tag} is running`);
}

const commands = { smtp, supabase, db, env, ghcr, runner, deploy };
const command = commands[process.argv[2]];
if (!command) {
  console.error(`Usage: node scripts/k8s.mjs ${Object.keys(commands).join("|")}`);
  process.exit(1);
}
await command();
