# Kubernetes

The app and its Supabase run in a Kubernetes cluster:

| Namespace           | What                                                                                                                  | Open                                                                                                   |
| ------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `cafeotheque`       | the app (`deploy/k8s`): service `web`, port 8080                                                                      | `kubectl port-forward -n cafeotheque svc/web 8080`, then http://localhost:8080                         |
| `supabase-operator` | the Supabase operator, shared by every app (Helm chart `supabase-operator`)                                           | —                                                                                                      |
| `supabase`          | one Supabase project per app, each with its own Postgres; this app's is `cafeotheque` (Helm chart `supabase-project`) | the database: `kubectl port-forward -n supabase svc/cafeotheque-postgres 5432`, then `psql`            |

The services only answer inside the cluster. To open the app from elsewhere, point a proxy or a
tunnel at `web.cafeotheque.svc.cluster.local:8080`, then give the app that address (below).
Sign-in e-mails leave through an SMTP server (below). Local development and e2e keep using
the Supabase CLI stack (`npm run db:start`); the cluster's Supabase is separate, with its own data.

```
push to main ─► GitHub: check ─► green
                                   │
     self-hosted runner: docker build ─► ghcr.io/antoninlaudon/coffee:main-<run>-<sha>
                                   │
     same job: npm run k8s:deploy ─► deploy/k8s with that tag ─► rollout
```

- The old version keeps serving until the new one answers. If the new one is not ready within
  5 minutes, the job puts the old one back and fails.
- Supabase and the migrations are not part of the push: `npm run k8s:supabase` when its charts
  or values change, `npm run k8s:db` before pushing an app that needs a new migration.

## Requirements

- `kubectl`, [Helm](https://helm.sh) 3 or 4, Node 24, and a kubeconfig that may create
  namespaces and install the operator (the set-up below).
- For CI: a machine for a self-hosted runner, with Docker, that reaches the cluster's API. It
  builds the image for its own architecture: the cluster's nodes need the same.

## Set up (once)

```bash
npm ci
… | npm run k8s:smtp                     # the SMTP server for sign-in e-mails (below)
APP_URL=https://… npm run k8s:supabase   # the operator and this app's project (waits until ready)
npm run k8s:db                           # the app's tables
npm run k8s:env                          # the app's secret
npm run k8s:ghcr < token                 # the image pull secret (below)
npm run k8s:runner -- ~/.kube/cafeotheque-deployer   # CI's kubeconfig (below)
```

The commands act on kubectl's current context (`KUBE_CONTEXT` to pick another).

### E-mails

Auth sends the sign-in e-mails through an SMTP server: its settings in the environment, its
password on stdin (secret `supabase/cafeotheque-smtp`, which Auth reads when it starts):

```bash
SMTP_HOST=… SMTP_PORT=587 SMTP_USER=… SMTP_SENDER=noreply@… npm run k8s:smtp < password
```

`SMTP_SENDER` is the From address: one the SMTP provider lets this account send from. Run it
again to change a setting (it restarts Auth).

### GHCR

The image is private. The cluster pulls it with a GitHub token (classic) that has
`read:packages` only: GitHub → Settings → Developer settings → Personal access tokens → Tokens
(classic). Pipe it to `npm run k8s:ghcr` (secret `cafeotheque/ghcr`). CI pushes with the job's
own token.

### The self-hosted runner

1. In the repository's settings, Actions → Runners → New self-hosted runner: follow the steps,
   and give `./config.sh` the label `--labels cafeotheque`.
2. In its `.env` (next to `config.sh`): `KUBECONFIG=` the file `npm run k8s:runner` wrote,
   and `DOCKER_HOST=` when Docker is not on its default socket.
3. Run it as a service that starts at boot.
4. Turn the CI job on: `gh variable set DEPLOY --body true`.

CI's account (`cafeotheque/deployer`) may only update the app's Deployment and Service and
follow the rollout: no secrets, no other namespace. Deleting the secret
`cafeotheque/deployer-token` revokes its kubeconfig.

The runner runs whatever the workflow says, with Docker access. Keep the repository private: on
a public one, a pull request could change the workflow and run code there.

### The app's address

`APP_URL` is the app's address as people open it: sign-in links lead there (default
`http://localhost:8080`, through the port-forward above). It lives in the ConfigMap
`cafeotheque/settings`. To change it: `APP_URL=https://… npm run k8s:supabase`.

Browsers only open the camera on HTTPS (or `localhost`): from a phone, `APP_URL` is an HTTPS
address.

## Supabase with Helm

`npm run k8s:supabase` installs the charts of
[supabase-community/supabase-kubernetes](https://github.com/supabase-community/supabase-kubernetes)
(0.8.6, operator and project at the same version) with the Helm CLI, and applies
`deploy/supabase`:

- `supabase-operator`: the operator and its CRDs, once for the cluster.
- `cafeotheque` (chart `supabase-project`, values `cafeotheque-values.yaml`, with `${APP_URL}`
  filled in): this app's project: Postgres, Auth, PostgREST, Envoy (Realtime, Storage, Edge
  Functions and the pooler are off: the app does not use them; so are Studio and postgres-meta,
  which answer without credentials). Auth sends the app's French
  e-mail (`email/magic_link.html`, served by `cafeotheque-email.yaml`, kept equal to
  `supabase/templates/magic_link.html` by a unit test) through the SMTP server.
- `network-policy.yaml`: in `supabase`, Supabase's pods only take connections from each
  other and from the operator, and an app reaches its project through Envoy only (this one from
  `cafeotheque`). Another app adds its namespace there.
- **Another app** gets its own project: another release of `supabase-project` with its own
  values and `fullnameOverride`, so its own Postgres, keys and Auth settings.

`helm list -A` shows the releases.

### Migrations

`npm run k8s:db` applies `supabase/migrations` to the project's Postgres (`supabase db push`
through a port-forward; it only applies the new ones).

## Secrets (not in the image)

| Secret                       | What                                                                                                                                                | Made by              |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| `cafeotheque/web-env`        | `SUPABASE_URL` (the project's gateway inside the cluster), `SUPABASE_PUBLISHABLE_KEY` (from the project), `ANTHROPIC_API_KEY` if set | `npm run k8s:env`    |
| `cafeotheque/ghcr`           | the token that pulls the image                                                                                                                      | `npm run k8s:ghcr`   |
| `cafeotheque/deployer-token` | CI's account, in the runner's kubeconfig                                                                                                            | `npm run k8s:runner` |
| `supabase/cafeotheque-smtp`  | the SMTP server's address, login, password and From address | `npm run k8s:smtp`   |
| `supabase/cafeotheque-*`     | the project's Postgres password, JWT secret and API keys                                                                                            | the operator         |

To give the app the Claude key: `ANTHROPIC_API_KEY=… npm run k8s:env`, then
`kubectl rollout restart deployment/web -n cafeotheque`.

## By hand

`npm run k8s:deploy -- main-<run>-<sha>` rolls out any image CI built (a rollback, say); without
a tag it applies `deploy/k8s` again with the running one.

## Remove

`helm uninstall -n supabase cafeotheque` (the project, with its Postgres and its data),
`helm uninstall -n supabase-operator supabase-operator`,
`kubectl delete namespace cafeotheque supabase supabase-operator`, the runner in the
repository's settings, and `gh variable delete DEPLOY`.
