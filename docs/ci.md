# CI

`.github/workflows/ci.yml` runs on the xitedev self-hosted runner, **only when a maintainer starts it** (`workflow_dispatch`, owner decision 2026-12-07): there are no push or pull request triggers, so routine work does not start CI runs. Day-to-day checks run locally with `scripts/check-all.sh`, which runs the same checks in the same order. CI mirrors that script; it is not the only place the checks live.

| Job | What it runs |
|---|---|
| `ci` | `npm ci`, lint, `check:spec`, typecheck, vitest, library and playground builds, `typecheck:playground`, `check:licenses`, `check:scrub`, `check:agents`, `check:pack` |
| `e2e` | Playwright (Chromium) against the built playground; screenshots and the report are uploaded when it fails |
| `gitleaks` | gitleaks 8.28.0 (pinned sha256) over the whole history |

Locally:

```sh
bash scripts/check-all.sh            # everything
bash scripts/check-all.sh --no-e2e   # without the browser tests
bash scripts/check-all.sh --trailers   # no AI or co-author trailers in origin/main..HEAD
bash scripts/check-peer-range.sh       # newest peers inside the ^ranges (scratch copy of the index; before a release)
```

The full and `--no-e2e` runs end with the trailer check over the new commits (`BASE`, default `origin/main`, to `HEAD`). Older squash merges on `main` carry `Co-authored-by` trailers from GitHub, so pick `BASE` on or after the last pushed commit. gitleaks comes from `GITLEAKS_BIN`, a gitleaks 8.28.0 on `PATH`, or the pinned linux x64 release. `npm ci` reinstalls `node_modules` on every full run.

## Runner labels

Jobs use `runs-on: ["self-hosted","linux","x64"]` unless the repository variable `XK_RUNS_ON` is set (a JSON array of labels). Switching runners is a change of that variable, not of the workflow. A GitHub-hosted runner is not a drop-in fallback: it lacks ripgrep and Chromium's system libraries, which this workflow does not install.

## Runner image

The job user has no sudo, so the image carries everything up front. In the `ci` job a missing tool fails the `Tools on the runner` step with `tool X missing on runner`; the `e2e` and `gitleaks` jobs fail at the step that needs it (gitleaks needs curl, tar and sha256sum).

- Node 22 (`.nvmrc`); `actions/setup-node` installs it when the image lacks it, which needs egress to nodejs.org.
- git, curl, tar, sha256sum, ripgrep (`rg`, for `check:scrub`).
- Chromium's system libraries for Playwright. The job runs `npx playwright install chromium` without `--with-deps`. Set `PLAYWRIGHT_BROWSERS_PATH` to reuse a preinstalled browser.
- Egress: registry.npmjs.org, github.com (actions, gitleaks release), objects.githubusercontent.com, the Playwright CDN (playwright.azureedge.net and its mirrors), nodejs.org.

## Threat model (public repository, self-hosted runner)

A self-hosted runner executes the code of whatever triggers a job, so these hold:

1. **Ephemeral runners.** Register with `--ephemeral` (or JIT config): one job per clean VM or container, nothing kept between jobs.
2. **No fork code.** The only trigger is `workflow_dispatch`, which needs write access to the repository, so code from a fork or a pull request never runs here unless a maintainer has merged it. Anyone with write access can dispatch any branch of this repository, so write access is the trust boundary. If a pull request trigger is ever added, it must skip forks (`github.event.pull_request.head.repo.full_name == github.repository`) and require approval for outside collaborators.
3. **No elevated triggers or secrets.** No `pull_request_target`, no `workflow_run`. The token is `contents: read`, checkout runs with `persist-credentials: false`, and the workflow uses no secrets.
4. **Isolation.** A runner group limited to the `xitedev/xitekit-*` repositories. The runner runs as an unprivileged user, with no `docker.sock` mounted, no credentials or keys on disk, and egress limited to the hosts above.
5. **Pinned actions.** Third-party actions are pinned to full commit SHAs (the tag in a comment). Organisation settings allow only these actions.
6. **Bounded jobs.** Every job has `timeout-minutes`; a new run on the same ref cancels the previous one (`concurrency`).

## Release workflow

`.github/workflows/release.yml` publishes `@xitedev/xitekit` to npm (owner decision 2026-12-08). Unlike `ci.yml` it runs on a **GitHub-hosted** runner (`ubuntu-latest`), because npm provenance and trusted publishing work only there, and it starts on a pushed `v[0-9]*` tag or by hand on a tag (`workflow_dispatch`, "Use workflow from": the tag; a run from a branch does nothing).

| Job | Permissions | What it runs |
|---|---|---|
| `check` | `contents: read` | package `version` equals the tag without `v`; `scripts/check-release.mjs` (`src/version.ts` matches, `spec.lock` pins a released spec, a dated CHANGELOG heading); `npm ci`, lint, typecheck, vitest, `check:spec`, `check:licenses`, `check:scrub` (installs ripgrep when missing), `check:agents`, build, `check:pack`, `npm pack`; uploads the tarball as the artifact `package` |
| `publish` | `contents: read`, `id-token: write`; environment `npm` | downloads `package`, Node 24 with its bundled npm 11 (trusted publishing needs 11.5.1+, asserted), checks the tarball's name and its `package.json` carry the tag's version, `npm publish <tarball> --provenance --access public --ignore-scripts` |

Only the `publish` job can mint the OIDC token. It has no checkout, no `npm ci` and no build, so no dependency code runs there (only Node's bundled npm), and it publishes the tarball whose file list `check` asserted after packing. npm tries OIDC first and falls back to `NODE_AUTH_TOKEN`, which comes from the `NPM_TOKEN` secret of the `npm` environment when one exists. Since 1.0.0 `package.json` has no `private`, so the tag is the only latch (`docs/release.md`).

Owner steps, none automated (agents never tag, run this workflow or add secrets). Step 1 must be done before the release commit and its tag: a tag pushed earlier makes GitHub create the `npm` environment without a reviewer (without a token or a trusted publisher such a run still fails at publish).

1. Create the environment `npm` (Settings → Environments), with a required reviewer and deployment limited to `v*` tags; enable "prevent self-review"; protect `v*` tags with a ruleset so only maintainers create them and nobody updates or deletes them.
2. First 1.0 publish: a granular npm token with read and write on the `@xitedev` scope (a token cannot select a package that does not exist yet), allowed to publish without an interactive 2FA prompt, one-day expiry, stored only as the `npm` environment secret `NPM_TOKEN`; push the tag.
3. After it: on npmjs.com set the trusted publisher (repository `xitedev/xitekit-vue`, workflow `release.yml`, environment `npm`), delete the secret and revoke the token; then drop the `NODE_AUTH_TOKEN` line from `release.yml` (a task) so the file is OIDC-only too.

A prerelease tag (`v1.0.0-rc.1`) fails closed: npm 11 refuses a prerelease without an explicit `--tag`, which this workflow does not pass.

Locally, the same publish without the registry: `npm run build && npm pack --ignore-scripts && npm publish ./xitedev-xitekit-<version>.tgz --dry-run --provenance --access public --ignore-scripts`. A dry run never reaches the registry, so provenance is first exercised by a real publish.

## Owner steps (not automated)

Only the owner registers runners and changes settings. Runner tokens are never printed, logged or committed.

1. Build the runner image above and register an ephemeral runner with the labels `self-hosted,linux,x64` in a runner group limited to the xitekit repositories.
2. In the repository settings, Actions: allow only the pinned actions, require approval for outside collaborators, and keep the default token read-only.
3. Enable the `CI` workflow (it is disabled in the repository's Actions settings). Start a run from the Actions tab when one is wanted (before a release, after a larger change); nothing starts it automatically.
4. Turn on **Private vulnerability reporting** (Settings → Code security), which [SECURITY.md](../SECURITY.md) relies on.
