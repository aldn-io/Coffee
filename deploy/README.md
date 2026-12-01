# Kubernetes

The app and its Supabase run in a [kind](https://kind.sigs.k8s.io) cluster:

| Namespace           | What                                                                                                                  | Open                                                                                              |
| ------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `cafeotheque`       | the app (`deploy/k8s`)                                                                                                | http://localhost:8080                                                                             |
| `supabase-operator` | the Supabase operator, shared by every app (Helm chart `supabase-operator`)                                           | —                                                                                                 |
| `supabase`          | one Supabase project per app, each with its own Postgres; this app's is `cafeotheque` (Helm chart `supabase-project`) | Studio: `kubectl port-forward -n supabase svc/cafeotheque-envoy 8000`, then http://localhost:8000 |
| `supabase`          | Mailpit, shared: every project's e-mails (sign-in links and codes) land there                                         | http://localhost:8025                                                                             |
| `flux-system`       | Flux 2.10.1: installs the Helm releases and the app from main                                                         | `flux get all -A`                                                                                 |

Ports 8080 and 8025 are open on the host's network too (`deploy/kind/cluster.yaml`). Local
development and e2e keep using the Supabase CLI stack (`npm run db:start`); the cluster's
Supabase is separate, with its own data.

```
push to main ─► GitHub: check ─► green
                                   │
     self-hosted runner: docker build ─► localhost:5001/cafeotheque:main-<run>-<sha>
                                   │
     Flux sees the new tag, writes it into deploy/k8s on main ("deploy: … [skip ci]"),
     then applies deploy/supabase (Helm releases) and deploy/k8s ─► rollout
```

- A self-hosted runner next to the cluster builds the image and pushes it to a registry
  container (`kind-registry`, port 5001, local only). No registry account, no token.
- Each deploy is a commit on main from Flux: `git pull` before pushing.
- One cluster follows main at a time: each would push its own tags.

## Requirements

- Docker, [kind](https://kind.sigs.k8s.io) 0.33,
  `kubectl`, the [Flux CLI](https://fluxcd.io/flux/installation/) 2.10.1, Node 24, and the
  GitHub CLI signed in (`gh auth login`: it adds Flux's deploy key).
- Docker starting at boot: the registry and the cluster start with it.

## Set up (once)

```bash
npm ci
npm run k8s:kind        # the cluster and its registry
npm run k8s:flux        # Flux, its deploy key on the repository, the public addresses, deploy/flux
npm run k8s:supabase    # the operator and this app's project, with Helm (waits until ready)
npm run k8s:db          # the app's tables
npm run k8s:env         # the app's secret
npm run k8s:local       # build the working tree and run it (before CI has built an image)
```

The commands act on the kubectl context `kind-apps` (`KUBE_CONTEXT` to change it).

### Builds from CI: a self-hosted runner

1. In the repository's settings, Actions → Runners → New self-hosted runner: follow the
   steps, and give `./config.sh` the label `--labels kind`.
2. Run it as a service (`./svc.sh`), so it comes back after a restart.
3. Its user can run `docker`.
4. Turn the CI job on: `gh variable set KIND_DEPLOY --body true`.

The runner runs whatever the workflow says, with Docker access. Keep the repository
private: on a public one, a pull request could change the workflow and run code there.

### Addresses

| Setting       | What                                                                     | Default                 |
| ------------- | ------------------------------------------------------------------------ | ----------------------- |
| `APP_URL`     | the app's address as people open it: sign-in links lead there            | `http://localhost:8080` |
| `MAILBOX_URL` | Mailpit's, linked from the sign-in page                                  | `http://localhost:8025` |

They live in the ConfigMap `flux-system/cluster-settings`, which Flux substitutes into
`deploy/supabase`. To change one: `APP_URL=https://… npm run k8s:flux`, then `npm run k8s:env`.

Browsers only open the camera on HTTPS (or `localhost`): from a phone, put an HTTPS proxy in
front of port 8080 (for example `tailscale serve --bg 8080`), and make `APP_URL` its address.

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

`helm list -A` shows the releases.

### Migrations

`npm run k8s:db` applies `supabase/migrations` to the project's Postgres (`supabase db push`
through a port-forward; it only applies the new ones). Run it before the app that needs them is
rolled out.

## Secrets (not in the image)

| Secret                        | What                                                                                                                                              | Made by            |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| `cafeotheque/web-env`         | `SUPABASE_URL` (the project's gateway inside the cluster), `SUPABASE_PUBLISHABLE_KEY` (from the project), `MAILBOX_URL`, `ANTHROPIC_API_KEY` if set | `npm run k8s:env`  |
| `supabase/cafeotheque-*`      | the project's Postgres password, JWT secret and API keys                                                                                          | the operator       |
| `flux-system/cafeotheque-git` | Flux's deploy key (write: the image tag goes back to main)                                                                                        | `npm run k8s:flux` |

To give the app the Claude key: `ANTHROPIC_API_KEY=… npm run k8s:env`, then
`kubectl rollout restart deployment/web -n cafeotheque`.

## Without CI

`npm run k8s:local` builds the working tree into the tag `local` and runs it. Flux puts main's
tag back at its next sync (5 min), or `flux suspend kustomization cafeotheque` first (`flux
resume …` after).

## Remove

`kind delete cluster --name apps` (with the project's Postgres and its data),
`docker rm -f kind-registry`, Flux's deploy key in the repository's settings, and
`gh variable delete KIND_DEPLOY`.
