# Contributing

Thanks for helping. xitekit-vue renders the [xitekit-spec](https://github.com/xitedev/xitekit-spec) contract with Vue 3, Inertia and Nuxt UI. The spec is the source of truth: a behaviour change starts as a spec decision, then lands here.

## Setup

Node 22 (`.nvmrc`), then:

```sh
npm ci
npx playwright install chromium   # once, for the browser tests
```

## Checks

Run everything CI runs before you push:

```sh
bash scripts/check-all.sh            # npm ci, lint, spec lock, typechecks, vitest, builds, licences, scrub, e2e, gitleaks, trailers
bash scripts/check-all.sh --no-e2e   # without the browser tests
```

While you work, the narrower commands are enough: `npm run lint`, `npm run typecheck` and `npx vitest related <files> --run`. CI runs only when a maintainer starts it; see [docs/ci.md](docs/ci.md).

## Changes

- One topic per pull request. Write the title and the body in English: what changed, why, how you verified it, and anything you deferred.
- Commit messages and pull request titles follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat(form): …`, `fix(table): …`).
- No `Co-authored-by`, `Made-with`, `Generated-with`, `Generated-by` or `Claude-Session` trailers (`scripts/check-all.sh --trailers` checks the new commits).
- Maintainers track work with internal `XIT-NNN` numbers at the end of the subject (`feat(phone): non-geographic numbers [XIT-230]`). External contributors do not need one.
- Never edit `vendor/xitekit-spec` by hand. Repin with `npm run check:spec -- --write --commit <sha>` and `npm run sync:spec`.
- Tests and the playground use synthetic data only (`example.test` addresses, made-up people). Do not name real applications, companies, hosts or people; `npm run check:scrub` checks this.
- Add tests for every behaviour change, including the refusal paths (a payload the renderer must not show or send).
- Record user-visible changes in [CHANGELOG.md](CHANGELOG.md).

## Security

Do not report vulnerabilities in issues or pull requests; see [SECURITY.md](SECURITY.md).

## Licence

Contributions are accepted under the repository's [MIT licence](LICENSE).
