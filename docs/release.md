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
- Version `1.0.0`, `private` removed (XIT-315, owner word 2026-12-08). The tag is now the only latch: `release.yml` runs only on a pushed `v[0-9]*` tag, which only the owner creates.

## Owner decisions

1. **Package name.** `@xitedev/xitekit`. The npm organisation `xitedev` exists (owner, 2026-12-08); the package name is still free (`npm view @xitedev/xitekit` answers 404, read-only).
2. **Version numbering.** The package has its own semver, separate from the spec's. Recommended: `1.0.0` together with spec `1.0.0`, then independent minors and patches; the compatibility table in the README maps package to spec versions.
3. **Publishing path.** Decided (owner, 2026-12-08): npm trusted publishing (OIDC) from `release.yml` on a GitHub-hosted runner (CI here runs on a self-hosted runner, where provenance does not work). Trusted publishing needs npm 11.5.1 or newer (Node 22 bundles npm 10; the workflow installs a pinned npm 11).
   - **First release.** A trusted publisher is set on the settings page of a package that already exists, so the very first publish cannot use it. Recommended: the owner creates a granular npm token with read and write on the `@xitedev` scope (a token cannot select a package that does not exist yet) and a one-day expiry, stores it only as a secret of the protected `npm` environment, runs the workflow once (with `NODE_AUTH_TOKEN` from that secret), then sets the trusted publisher, deletes the secret and revokes the token. Check the current npm docs on trusted publishing before the first release; nothing here may put a token into the repository, a log or a chat.
4. **Tags and GitHub Release.** Tag `v1.0.0` on the release commit, after the spec's `v1.0.0`.

## Release steps (in order)

1. Spec: `1.0.0` released and tagged (spec first).
2. Repin: `node scripts/check-spec-lock.mjs --write --commit <spec release sha> --from ../xitekit-spec`, then `node scripts/sync-spec.mjs --from ../xitekit-spec`; add contract-map rows for any new decision.
3. Done in XIT-315: `private` removed, `version` `1.0.0`, README status and compatibility row, `CHANGELOG.md` `## [1.0.0] - Unreleased`. At the tag: set the date in that heading and the README row's spec version after the repin of step 2.
4. Locally: `bash scripts/check-all.sh` (with e2e), `bash scripts/check-peer-range.sh`, `npm pack --dry-run` (read the file list), `npm publish --dry-run` (without `--ignore-scripts` it runs `prepublishOnly`, the same checks the workflow's `check` job runs, and packs; it must pass. A dry run never reaches the registry and does not check `private`, so provenance and the latch are first exercised by the real publish).
5. Commit `chore: release 1.0.0 [XIT-NNN]`, push, tag `v1.0.0` (owner).
6. Pushing the tag starts `release.yml` (first release: with the one-day token in the `npm` environment, see owner decision 3); the `npm` environment's reviewer approves the publish job.
7. Check: `npm view @xitedev/xitekit@1.0.0 dist.attestations`, `npm audit signatures` in a scratch project, a scratch Vite + Inertia app installs and builds against the registry package.
8. GitHub Release from the tag with the changelog section.

## Publish workflow

`.github/workflows/release.yml` (XIT-310), described in [`docs/ci.md`](ci.md#release-workflow): checks, build and `npm pack` in a job without `id-token`, then a publish job that only publishes that tarball, on a GitHub-hosted runner with OIDC trusted publishing and provenance, `NPM_TOKEN` only as the first-release fallback. The npm package's trusted publisher is set to this repository, this workflow file and the `npm` environment.
