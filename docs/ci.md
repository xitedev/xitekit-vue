# CI

`.github/workflows/ci.yml` runs on the xitedev self-hosted runner on every push to `main`, on pull requests into `main` from branches of this repository, and by hand (`workflow_dispatch`); owner decision 2026-12-15. Day-to-day checks still run locally with `scripts/check-all.sh`, which runs the same checks in the same order. CI mirrors that script; it is not the only place the checks live.

| Job | What it runs |
|---|---|
| `ci` | `npm ci`, lint, `check:spec`, typecheck, vitest, library and playground builds, `typecheck:playground`, `check:licenses`, `check:scrub`, `check:agents`, `check:pack`, `check:ci-image` |
| `e2e` | Playwright (Chromium) against the built playground; screenshots and the report are uploaded when it fails |
| `gitleaks` | gitleaks 8.28.0 (pinned sha256) over the whole history |

Locally:

```sh
bash scripts/check-all.sh            # everything
bash scripts/check-all.sh --no-e2e   # without the browser tests
bash scripts/check-all.sh --trailers   # no AI or co-author trailers in origin/main..HEAD
bash scripts/check-peer-range.sh       # newest peers inside the ^ranges (scratch copy of the index; before a release)
```

The same run inside the CI image, isolated from the host. Use a throwaway clone in `$PWD`: the container runs as root, so `node_modules`, `dist` and test results it writes there belong to root (behind a proxy also pass its variables and CA bundle):

```sh
docker run --rm --init --shm-size=1g -v "$PWD":/work -w /work <image from ci.yml> \
  bash -c 'git config --global --add safe.directory /work && bash scripts/ci-tools.sh && bash scripts/check-all.sh'
```

## Job container

Owner rule 2026-12-09: every job that runs repository code runs isolated in Docker, nothing from the host. Each job of `ci.yml` and the release `check` job set `container:` to the official Playwright image `mcr.microsoft.com/playwright:v<@playwright/test version>-noble`, **pinned by digest**, with `--init --shm-size=1g`. The image carries Node, npm, git, curl, tar, sha256sum, Chromium and its system libraries (`PLAYWRIGHT_BROWSERS_PATH=/ms-playwright`, so e2e downloads no browser). `scripts/ci-node.sh` installs the `.nvmrc` Node (pinned nodejs.org release, sha256-checked) into the container's `/usr/local` (`actions/setup-node` is not used in `ci.yml`: on a self-hosted runner it always installs into the host-mounted tool cache `/__w/_tool`); `scripts/ci-tools.sh` installs the pinned ripgrep release (sha256-checked) into the container's `/usr/local/bin` and refuses to run outside a container; gitleaks comes the same way from `check-all.sh --gitleaks`. Each job marks its workspace as a git `safe.directory` (the container user is root, the checkout belongs to the runner).

`scripts/check-ci-image.mjs` (`npm run check:ci-image`, in `check-all.sh` and both workflows) knows the job set of both workflows (a new job fails it until it is listed) and fails when a job other than release `publish` and `publish-stub` has no container, an image is not pinned by `@sha256:`, or an image is not the Playwright image of the `@playwright/test` version. It does not look at `services:` or `docker://` steps; the workflows have none. A Playwright bump therefore changes the image tag and digest in the same commit: read the new digest with `docker buildx imagetools inspect mcr.microsoft.com/playwright:v<version>-noble` (the index digest). The runners are linux x64; `scripts/ci-tools.sh` refuses other architectures.

The release `publish` job runs no repository code (no checkout, no `npm ci`): it publishes the tarball `check` built, on the host's Node 24, so it has no container. `publish-stub` is the other job without a container: GitHub-hosted Node 24, OIDC, a checkout (sparse-checkout `stub`; root files such as `package.json` are still present), and `npm publish` from `stub/` after a name and version guard.

The full and `--no-e2e` runs end with the trailer check over the new commits (`BASE`, default `origin/main`, to `HEAD`). Older squash merges on `main` carry `Co-authored-by` trailers from GitHub, so pick `BASE` on or after the last pushed commit. gitleaks comes from `GITLEAKS_BIN`, a gitleaks 8.28.0 on `PATH`, or the pinned linux x64 release. `npm ci` reinstalls `node_modules` on every full run.

## Runner labels

Jobs use `runs-on: ["self-hosted","linux","x64"]` unless the repository variable `XK_RUNS_ON` is set (a JSON array of labels). Switching runners is a change of that variable, not of the workflow. Since the jobs run in the job container, any Linux x64 runner with Docker can take them, a GitHub-hosted one included.

## Runner host

The runner host needs only the Actions runner and Docker (Linux x64); every tool comes from the job container. In the `ci` job a missing tool fails the `Tools in the container` step with `tool X missing on runner`.

- Ephemeral (threat model item 1) is required by the container model too: job containers run as root, so the workspace, `/github/home` and the tool cache they write on the host belong to root, and a reused host would trip over them.
- Egress: mcr.microsoft.com and `*.data.mcr.microsoft.com` (the image), registry.npmjs.org, github.com, objects.githubusercontent.com and release-assets.githubusercontent.com (actions, gitleaks and ripgrep releases), nodejs.org (`scripts/ci-node.sh`; `setup-node` in the release workflow).

## Host state

Every job of `ci.yml` runs in its container; nothing is shared with the host or between jobs
except what the GitHub runner itself bind-mounts into every job container: the work directory
(`/__w`, with the checkout, `_temp`, `_actions` and the tool cache `_tool`), the job's
`HOME` (`/github/home`) and `/var/run/docker.sock`. The workflows keep their own state off
those mounts: `GIT_CONFIG_GLOBAL`, `XDG_CACHE_HOME` and `NPM_CONFIG_CACHE`, and Node comes from `scripts/ci-node.sh` inside the container, not from `actions/setup-node` (which ignores an overridden `RUNNER_TOOL_CACHE` and installs into the host's `/__w/_tool`) point into the container's `/tmp`, so
`git config --global` (the `safe.directory` step), caches and tools vanish with the
container. The checkout is cleaned (`git clean -ffdx`) by `actions/checkout` at the start of
every job. The Docker socket mount is added by the runner and cannot be removed from a
workflow; no job uses it (none runs `docker`), so the runner host should drop it (runner
container hooks, a Docker socket proxy, rootless Docker) or be one throwaway VM per job. That
is a runner setting, not a workflow one.

## Threat model (public repository, self-hosted runner)

A self-hosted runner executes the code of whatever triggers a job, so these hold:

1. **Ephemeral runners.** Register with `--ephemeral` (or JIT config): one job per clean VM, nothing kept between jobs.
2. **No fork code.** Pushes to `main` need write access; on pull requests every job carries the fork guard (`github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository`), so the jobs of a pull request from a fork are skipped and never reach the runner. Anyone with write access can push a branch and open a pull request, so write access is the trust boundary. The organisation should also require approval for workflows from outside collaborators.
3. **No elevated triggers or secrets.** No `pull_request_target`, no `workflow_run`. The token is `contents: read`, checkout runs with `persist-credentials: false`, and the workflow uses no secrets.
4. **Isolation.** A runner group limited to the `xitedev/xitekit-*` repositories. The runner user is in the `docker` group, which job containers need and which is root-equivalent on the host, so the host is a dedicated, ephemeral VM for these jobs and nothing else. The runner mounts `docker.sock` into every job container; no job uses it, and the host should drop it ("Host state"); the host keeps no credentials or keys on disk, and egress is limited to the hosts above.
5. **Pinned actions.** Third-party actions are pinned to full commit SHAs (the tag in a comment). Organisation settings allow only these actions.
6. **Bounded jobs.** Every job has `timeout-minutes`; a new run on the same ref cancels the previous one (`concurrency`).

## Release workflow

A tag on a commit whose message says `[skip ci]` starts nothing ([`release.md`](release.md), step 3).

`.github/workflows/release.yml` publishes `@xitedev/xitekit` to npm (owner decision 2026-12-08). Unlike `ci.yml` it runs on a **GitHub-hosted** runner (`ubuntu-latest`), because npm provenance and trusted publishing work only there, and it starts on a pushed `v[0-9]*` tag or by hand on a tag (`workflow_dispatch`, "Use workflow from": the tag; a run from a branch does nothing).

| Job | Permissions | What it runs |
|---|---|---|
| `check` | `contents: read`; job container | package `version` equals the tag without `v`; `scripts/check-release.mjs` (`src/version.ts` matches, `spec.lock` pins a released spec, a dated CHANGELOG heading); `npm ci`, lint, typecheck, vitest, `check:spec`, `check:licenses`, `check:scrub` (ripgrep from `scripts/ci-tools.sh`), `check:ci-image`, `check:agents`, build, `check:pack`, `npm pack`; uploads the tarball as the artifact `package` |
| `publish` | `contents: read`, `id-token: write`; environment `npm` | downloads `package`, Node 24 with its bundled npm 11 (trusted publishing needs 11.5.1+, asserted), checks the tarball's name and its `package.json` carry the tag's version, `npm publish <tarball> --provenance --access public --ignore-scripts` |
| `publish-stub` | `contents: read`, `id-token: write`; environment `npm`; needs `publish` | Node 24, checkout (sparse-checkout `stub`), compares `stub/package.json` version with `npm view xitekit version`; if they match, skips the npm publish with a notice and succeeds (the `@xitedev/xitekit` release stays green); otherwise `npm publish --provenance --access public` from `stub/`. No npm token. The environment review runs even when the alias is unchanged; skip is after approval. |

`publish` and `publish-stub` can mint the OIDC token. `publish` has no checkout, no `npm ci` and no build, so no dependency code runs there (only Node's bundled npm), and it publishes the tarball whose file list `check` asserted after packing. `publish-stub` publishes from `stub/` (name guard so the root package is never published from that job). Both authenticate only through OIDC: no npm token is passed to the workflow (since 1.0.1; 1.0.0 was published once with a temporary `NPM_TOKEN`). Since 1.0.0 `package.json` has no `private`, so the tag is the only latch (`docs/release.md`).

Owner steps, none automated (agents never tag, run this workflow or add secrets). Step 1 must be done before the release commit and its tag: a tag pushed earlier makes GitHub create the `npm` environment without a reviewer (without a token or a trusted publisher such a run still fails at publish).

1. Create the environment `npm` (Settings → Environments), with a required reviewer (the owner, who approves the publish job of their own tag, so leave "prevent self-review" off, the default) and deployment limited to `v*` tags; protect `v*` tags with a ruleset so only maintainers create them and nobody updates or deletes them.
2. Done for 1.0.0: the first publish used a one-day granular token as the `npm` environment secret `NPM_TOKEN`; the trusted publisher is set on npmjs.com (repository `xitedev/xitekit-vue`, workflow `release.yml`, environment `npm`). `release.yml` no longer reads the secret (1.0.1): once 1.0.1 is published, delete it and revoke the token.
3. Each release: push the `v<version>` tag and approve both `publish` and `publish-stub` (the `npm` environment reviews each job). `publish-stub` still needs that approval when the alias version is unchanged; after approval it compares versions and skips the npm publish with a notice, so the `@xitedev/xitekit` release stays green. A rename of `release.yml` or the `npm` environment must be repeated in the trusted publisher on npmjs.com for both `@xitedev/xitekit` and `xitekit`, or the publish fails.
4. The unscoped alias `xitekit` (from `stub/`) needs its own trusted publisher on npmjs.com: owner `xitedev`, repository `xitekit-vue`, workflow filename `release.yml`, environment `npm`. 0.1.0 was published by hand; later versions go through `publish-stub`.

A prerelease tag (`v1.0.0-rc.1`) fails closed: npm 11 refuses a prerelease without an explicit `--tag`, which this workflow does not pass.

Locally, the same publish without the registry: `npm run build && npm pack --ignore-scripts && npm publish ./xitedev-xitekit-<version>.tgz --dry-run --provenance --access public --ignore-scripts`. A dry run never reaches the registry, so provenance is first exercised by a real publish.

## Owner steps (not automated)

Only the owner registers runners and changes settings. Runner tokens are never printed, logged or committed.

1. Install Docker on the runner host and register an ephemeral runner with the labels `self-hosted,linux,x64` in a runner group limited to the xitekit repositories.
2. In the repository settings, Actions: allow only the pinned actions, require approval for outside collaborators, and keep the default token read-only.
3. Enable the `CI` workflow (it is disabled in the repository's Actions settings). Start a run from the Actions tab when one is wanted (before a release, after a larger change); nothing starts it automatically.
4. Turn on **Private vulnerability reporting** (Settings → Code security), which [SECURITY.md](../SECURITY.md) relies on.
