# Releasing `@xitedev/xitekit`

Publishing, tags, GitHub Releases and reserving the npm name happen only on the owner's explicit word; 1.0.0 is on npm (2026-12-09). This file is the checklist: what is already in place, the owner's decisions, and the steps in order.

## In place

- `package.json`: `name`, `description`, `keywords`, `license` (MIT), `repository`, `homepage`, `bugs`, `engines` (Node 22+), `type: module`, `sideEffects: false`.
- `exports`: `.` (`types` first, then `import` of `dist/index.js`) and `./package.json`. ESM only.
- `files`: `dist` and `THIRD-PARTY-NOTICES.md`; npm adds `package.json`, `README.md` and `LICENSE`.
- Peers are `^major` ranges from the tested minimum, `reka-ui` included but tested only at the version `@nuxt/ui` depends on, which hosts leave to `@nuxt/ui` (`docs/guide/installation.md`, "Peers"); runtime dependencies (`echarts`, `libphonenumber-js`, `uqr`) pinned exactly.
- `publishConfig`: `access: public`, `provenance: true`. The registry accepts provenance only from a cloud-hosted CI runner (a GitHub-hosted one here), so a plain publish from a laptop or a self-hosted runner fails. That is only a default: a CLI flag (`--provenance=false`) beats `publishConfig`.
- `prepublishOnly`: lint, typecheck, the full unit suite, `check:spec`, `check:licenses`, `check:scrub`, `check:pack`. `prepare` builds `dist/` before `npm pack` and `npm publish`.
- `npm run check:pack` (also in `scripts/check-all.sh` and CI): the tarball holds exactly `LICENSE`, `README.md`, `THIRD-PARTY-NOTICES.md`, `dist/index.d.ts`, `dist/index.js` and `package.json`; `dist/index.js` imports only declared peers and dependencies; `dist/index.d.ts` names no repository path; the metadata above is present.
- Version `1.0.0`, `private` removed (XIT-315, owner word 2026-12-08). The tag is now the only latch: `release.yml` runs only on a pushed `v[0-9]*` tag, which only the owner creates.

## Owner decisions

1. **Package name.** `@xitedev/xitekit`, in the npm organisation `xitedev`; 1.0.0 published 2026-12-09.
2. **Version numbering.** Decided: `1.0.0` together with spec `1.0.0`, then the package's own minors and patches, separate from the spec's; the compatibility table in `docs/compatibility.md` maps package to spec versions.
3. **Publishing path.** Decided (owner, 2026-12-08): npm trusted publishing (OIDC) from `release.yml` on a GitHub-hosted runner (CI here runs on a self-hosted runner, where provenance does not work). Trusted publishing needs npm 11.5.1 or newer: the publish job uses the npm bundled with Node 24 and asserts the version.
   - **First release (1.0.0).** A trusted publisher is set on the settings page of a package that already exists, so the very first publish could not use it: the owner created a granular npm token with read and write on the `@xitedev` scope and a one-day expiry, stored it only as a secret of the protected `npm` environment, ran the workflow once, then set the trusted publisher. Since 1.0.1 `release.yml` reads no token; the 1.0.1 publish is the first OIDC-only one and validates the trusted publisher (npm requires that within two days of setting it). Owner step once 1.0.1 is published: delete the `NPM_TOKEN` secret and revoke the token (deleting it earlier is safe too, nothing reads it). Nothing here may put a token into the repository, a log or a chat.
4. **Tags and GitHub Release.** Tag `v<version>` on the release commit; for 1.0.0 after the spec's `v1.0.0`.

## Release steps (in order)

For a release that changes the spec pin, the spec is released and tagged first and the package repinned: `node scripts/check-spec-lock.mjs --write --commit <spec release sha> --from ../xitekit-spec`, then `node scripts/sync-spec.mjs --from ../xitekit-spec`; add contract-map rows for any new decision. Then:

1. `version` in `package.json`, the root entries of `package-lock.json`, `src/version.ts` and `tests/registry.test.ts`; a dated `CHANGELOG.md` heading `## [<version>] - YYYY-MM-DD`; a `docs/compatibility.md` row.
2. Locally: `node scripts/check-release.mjs <version>` (the workflow runs it too), `bash scripts/check-all.sh` (with e2e), `bash scripts/check-peer-range.sh`, `npm pack --dry-run` (read the file list), `npm publish --dry-run` (without `--ignore-scripts` it runs `prepublishOnly`, the same checks the workflow's `check` job runs, and packs; it must pass. A dry run never reaches the registry, so provenance is exercised by the real publish).
3. Commit `chore: release <version> [XIT-NNN]`, push, tag `v<version>` (owner). The tagged commit must not say `[skip ci]`: GitHub then skips the tag's workflow too. The tag's `release.yml` is the one that runs, so a fix to the workflow needs a new version and tag; a fix on the npm side (trusted publisher fields) only needs a rerun of the failed job.
4. Pushing the tag starts `release.yml`, which publishes as soon as its `check` job passes. Nobody is asked first: the `npm` environment has no required reviewer (2027-01-02, [`ci.md`](ci.md#release-workflow), step 1). A published version cannot be replaced, so check the tag's name and commit before the push.
5. Check: `npm view @xitedev/xitekit@<version> dist.attestations`, `npm audit signatures` in a scratch project, a scratch Vite + Inertia app installs and builds against the registry package.
6. GitHub Release from the tag with the changelog section.

History: 1.0.0 (XIT-315) removed `private`, pinned spec 1.0.0 (`996c87f`) and was published with the one-day token; 1.0.1 (XIT-325) is the first OIDC-only publish.

## Publish workflow

`.github/workflows/release.yml` (XIT-310), described in [`docs/ci.md`](ci.md#release-workflow): checks, build and `npm pack` in a job without `id-token`, then a publish job that only publishes that tarball, on a GitHub-hosted runner with OIDC trusted publishing and provenance, OIDC only (no token since 1.0.1). The npm package's trusted publisher is set to this repository, this workflow file and the `npm` environment.

The unscoped alias `xitekit` lives in `stub/` and re-exports `@xitedev/xitekit`. Bump `stub/package.json` version when the alias itself should ship; `publish-stub` then publishes it after `@xitedev/xitekit`. It runs on every tagged release, in the same `npm` environment as `publish`. If the stub version already matches `npm view xitekit version`, the job skips the npm publish with a notice and succeeds. The alias package's trusted publisher is the same repository, `release.yml` and environment `npm`.
