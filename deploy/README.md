# Kubernetes on this PC

Everything runs in Docker Desktop's Kubernetes:

| Namespace           | What                                                                           | Open                                                                                      |
| ------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `cafeotheque`       | the app (`deploy/k8s`)                                                         | http://localhost:8080                                                                     |
| `supabase-operator` | the Supabase operator, shared by every app (Helm chart `supabase-operator`)    | —                                                                                         |
| `supabase`          | one Supabase project per app, each with its own Postgres; this app's is `cafeotheque` (Helm chart `supabase-project`) | Studio: `kubectl port-forward -n supabase svc/cafeotheque-envoy 8000`, then http://localhost:8000 |
| `supabase`          | Mailpit, shared: every project's e-mails (sign-in links and codes) land there  | http://localhost:8025                                                                     |
| `flux-system`       | Flux 2.7.5: installs the Helm releases and the app from main                   | `flux get all -A`                                                                         |

Local development and e2e keep using the Supabase CLI stack (`npm run db:start`); the cluster's
Supabase is separate, with its own data.

```
push to main ─► CI green ─► image ghcr.io/antoninlaudon/coffee:main-<run>-<sha>
                                   │
            Flux sees the new tag, writes it into deploy/k8s on main ("deploy: … [skip ci]"),
            then applies deploy/supabase (Helm releases) and deploy/k8s ─► rollout
```

- Flux **2.7.5** is the newest release that runs on Docker Desktop's Kubernetes 1.32. Once a
  Docker Desktop update brings 1.35+, the current Flux can replace it (`FLUX_VERSION` in
  `scripts/k8s.mjs`).
- Each deploy is a commit on main from Flux: `git pull` before pushing.

## Supabase with Helm

`deploy/supabase` holds Flux `HelmRelease`s for the charts of
[supabase-community/supabase-kubernetes](https://github.com/supabase-community/supabase-kubernetes)
(0.8.6, operator and project at the same version):

- `operator.yaml`: the operator and its CRDs, once for the cluster.
- `cafeotheque.yaml` + `cafeotheque-values.yaml`: this app's project: Postgres, Auth, PostgREST,
  Studio, Envoy (Realtime, Storage, Edge Functions and the pooler are off: the app does not use
  them). Auth sends the app's French e-mail (`email/magic_link.html`, served by
  `cafeotheque-email.yaml`, kept equal to `supabase/templates/magic_link.html` by a unit test)
  through Mailpit.
- **Another app** gets its own project: a copy of `cafeotheque.yaml` and its values with another
  `fullnameOverride`, so its own Postgres, keys and Auth settings.

`helm list -A` shows the releases. Without Flux, the same charts install with
`helm upgrade --install supabase-operator supabase/supabase-operator --version 0.8.6 -n supabase-operator --create-namespace`
and
`helm upgrade --install cafeotheque supabase/supabase-project --version 0.8.6 -n supabase -f deploy/supabase/cafeotheque-values.yaml`
(after `helm repo add supabase https://supabase-community.github.io/supabase-kubernetes`).

### Migrations

`npm run k8s:db` applies `supabase/migrations` to the project's Postgres (`supabase db push`
through a port-forward; it only applies the new ones). Run it before the app that needs them is
rolled out.

## Configuration (not in the image)

| Secret                                | What                                                                                                                      | Made by                                 |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `cafeotheque/web-env`                 | `SUPABASE_URL` (the project's gateway inside the cluster), `SUPABASE_PUBLISHABLE_KEY` (from the project), `MAILBOX_URL`, `ANTHROPIC_API_KEY` if set | `npm run k8s:env`                       |
| `supabase/cafeotheque-*`              | the project's Postgres password, JWT secret and API keys                                                                  | the operator                            |
| `cafeotheque/ghcr`, `flux-system/ghcr` | a GitHub token with **read:packages only**, to pull the private image                                                    | `npm run k8s:ghcr`                      |
| `flux-system/cafeotheque-git`         | Flux's deploy key (write: the image tag goes back to main)                                                                | `npm run k8s:flux`                      |

To give the app the Claude key: `ANTHROPIC_API_KEY=… npm run k8s:env`, then
`kubectl rollout restart deployment/web -n cafeotheque`.

## Set up (once)

```bash
npm run k8s:flux        # Flux in the cluster, its deploy key on the repository, deploy/flux
npm run k8s:supabase    # the operator and this app's project, with Helm (waits until ready)
npm run k8s:db          # the app's tables
npm run k8s:env         # the app's secret
npm run k8s:local       # build the image here and run it (before CI has published one)
```

Then, for CI deploys: create a GitHub token (classic) with only `read:packages`, and hand it over
with `npm run k8s:ghcr < token.txt` (or paste it, then Ctrl-D), then `npm run k8s:flux` once
more so Flux gets it too.

## Without CI

`npm run k8s:local` builds the current tree into the tag `local` and restarts the app. Flux puts
main's tag back at its next sync (5 min), or `flux suspend kustomization cafeotheque` first.

## Remove

`kubectl delete namespace cafeotheque`, then the Supabase releases (`flux delete helmrelease
cafeotheque-supabase`, then `supabase-operator`: this deletes the project's Postgres and its
data), `flux uninstall`, and the deploy key in the repository's settings.
