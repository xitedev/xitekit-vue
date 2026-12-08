# Releasing `@xitedev/xitekit`

Nothing is published yet. Publishing, tags, GitHub Releases and reserving the npm name happen only on the owner's explicit word. This file is the preparation: what is already in place, the owner's decisions, and the steps in order.

## In place

- `package.json`: `name`, `description`, `keywords`, `license` (MIT), `repository`, `homepage`, `bugs`, `engines` (Node 22+), `type: module`, `sideEffects: false`.
- `exports`: `.` (`types` first, then `import` of `dist/index.js`) and `./package.json`. ESM only.
- `files`: `dist` and `THIRD-PARTY-NOTICES.md`; npm adds `package.json`, `README.md` and `LICENSE`.
- Peers are `^major` ranges from the tested minimum, `reka-ui` included but tested only at the version `@nuxt/ui` depends on, which hosts leave to `@nuxt/ui` (README, "Install from git"); runtime dependencies (`echarts`, `libphonenumber-js`, `uqr`) pinned exactly.
- `publishConfig`: `access: public`, `provenance: true`. The registry accepts provenance only from a cloud-hosted CI runner (a GitHub-hosted one here), so a plain publish from a laptop or a self-hosted runner fails. That is only a default: a CLI flag (`--provenance=false`) beats `publishConfig`.
- `prepublishOnly`: lint, typecheck, the full unit suite, `check:spec`, `check:licenses`, `check:scrub`, `check:pack`. `prepare` builds `dist/` before `npm pack` and `npm publish`.
- `npm run check:pack` (also in `scripts/check-all.sh` and CI): the tarball holds exactly `LICENSE`, `README.md`, `THIRD-PARTY-NOTICES.md`, `dist/index.d.ts`, `dist/index.js` and `package.json`; `dist/index.js` imports only declared peers and dependencies; `dist/index.d.ts` names no repository path; the metadata above is present.
- `private: true` and version `0.0.0` stay until the owner decides. `private: true` is the only hard latch: npm refuses to publish a private package whatever the flags.

## Owner decisions

1. **Package name.** `@xitedev/xitekit` needs the npm organisation `xitedev`. Checking that the name is free is read-only (`npm view @xitedev/xitekit` answers 404); creating the organisation or the package is the owner's step.
2. **Version numbering.** The package has its own semver, separate from the spec's. Recommended: `1.0.0` together with spec `1.0.0`, then independent minors and patches; the compatibility table in the README maps package to spec versions.
3. **Publishing path.** Recommended: npm trusted publishing (OIDC) from a GitHub-hosted runner, so no npm token is stored anywhere. The workflow below is a sketch to add only when the owner says so; CI in this repository runs on a self-hosted runner, where provenance does not work. Trusted publishing needs npm 11.5.1 or newer (Node 22 bundles npm 10).
   - **First release.** A trusted publisher is set on the settings page of a package that already exists, so the very first publish cannot use it. Recommended: the owner creates a granular npm token limited to `@xitedev/xitekit` with publish rights and a one-day expiry, stores it only as a secret of the protected `npm` environment, runs the workflow once (with `NODE_AUTH_TOKEN` from that secret), then sets the trusted publisher, deletes the secret and revokes the token. Check the current npm docs on trusted publishing before the first release; nothing here may put a token into the repository, a log or a chat.
4. **Tags and GitHub Release.** Tag `v1.0.0` on the release commit, after the spec's `v1.0.0`.

## Release steps (in order)

1. Spec: `1.0.0` released and tagged (spec first).
2. Repin: `node scripts/check-spec-lock.mjs --write --commit <spec release sha> --from ../xitekit-spec`, then `node scripts/sync-spec.mjs --from ../xitekit-spec`; add contract-map rows for any new decision.
3. `package.json`: remove `private`, set `version` (owner's number). Add the README compatibility row; move `CHANGELOG.md` `[Unreleased]` to `## [1.0.0] - <date>`; drop "alpha" from the README status line.
4. Locally: `bash scripts/check-all.sh` (with e2e), `bash scripts/check-peer-range.sh`, `npm pack --dry-run` (read the file list), `npm publish --dry-run` (runs `prepublishOnly` and packs; it must pass. A dry run never reaches the registry, so provenance is first exercised by the real publish).
5. Commit `chore: release 1.0.0 [XIT-NNN]`, push, tag `v1.0.0` (owner).
6. The owner runs the publish workflow on the tag (first release: with the one-day token, see owner decision 3).
7. Check: `npm view @xitedev/xitekit@1.0.0 dist.attestations`, `npm audit signatures` in a scratch project, a scratch Vite + Inertia app installs and builds against the registry package.
8. GitHub Release from the tag with the changelog section.

## Publish workflow sketch (not added)

The checks (`prepublishOnly`, `check:scrub` needs ripgrep) run in a job without `id-token`; only a minimal job that runs no dependency install scripts can mint the publish token. Dispatch the workflow on the tag itself (Run workflow, "Use workflow from": the tag), so the provenance statement names the tag's commit.

```yaml
name: publish
on: workflow_dispatch
permissions:
  contents: read
jobs:
  check:
    if: startsWith(github.ref, 'refs/tags/v')
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@<pinned sha>
        with: { persist-credentials: false }
      - uses: actions/setup-node@<pinned sha>
        with: { node-version-file: .nvmrc }
      - run: sudo apt-get install -y ripgrep
      - name: Tag matches package.json
        run: test "v$(node -p 'require("./package.json").version')" = "$GITHUB_REF_NAME"
      - run: npm ci
      - run: npm run lint && npm run typecheck && npm test && npm run check:spec && npm run check:licenses && npm run check:scrub
  publish:
    needs: check
    runs-on: ubuntu-latest        # GitHub-hosted: provenance does not work on self-hosted runners
    environment: npm               # protected environment, owner approval
    permissions:
      contents: read
      id-token: write              # OIDC for trusted publishing and provenance
    steps:
      - uses: actions/checkout@<pinned sha>
        with: { persist-credentials: false }
      - uses: actions/setup-node@<pinned sha>
        with: { node-version-file: .nvmrc, registry-url: 'https://registry.npmjs.org' }
      - run: npm install -g npm@<pinned 11.x, at least 11.5.1>
      - run: npm ci --ignore-scripts
      - run: npm run build && npm run check:pack
      - run: npm publish --ignore-scripts   # checks ran in `check`; publishConfig adds provenance
```

Actions are pinned by commit SHA, as in `ci.yml`. The npm package's trusted publisher is set to this repository, this workflow file and the `npm` environment.
