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

While you work, the narrower commands are enough: `npm run lint`, `npm run typecheck` and `npx vitest related <files> --run`. CI runs on pushes to `main` and on pull requests from branches of this repository; see [docs/ci.md](docs/ci.md).

## Scripts

```bash
npm install
npm run lint
npm run typecheck
npm test
npm run build
npm run check:spec
npm run check:licenses
npm run check:scrub
npm run dev:playground
npm run e2e          # browser E2E against the playground (Playwright, Chromium)
bash scripts/check-all.sh   # everything CI runs (docs/ci.md)
```

### Playground and browser tests

`playground/vue-mock` is a Vite app with a mock Inertia host. It serves the vendored spec fixtures as pages: `fixtures/auth/valid/login.json` is `/auth/login`, `fixtures/dashboard/valid/overview.json` is `/dashboard/overview`, `fixtures/form/valid/create.json` is `/form/create`, `fixtures/page/valid/dashboard.json` is `/page/dashboard`, and `/` lists them all. `fixtures/table/valid/full.json` is `/table/full` with search, sort, filters and pagination over synthetic rows, the fixture's Create link, a row link and the `archive` row action (demo only, every 13th row answers 403), selection with two synthetic bulk commands (`tag` with a text field, `archive-selected` with a confirmation; runs report 5 rows per second) and reveal of the `phone` column, `/mock/table-reorder` is a `sortableRows` table (reorder, every 13th row answers 403), lazy widget URLs answer the spec's `tableWidgetResponse` table with the controls their `features` enable, `/mock/dashboard-states` shows every widget failure state, and plain requests under `/_xk/` without `X-Xitekit: 1` answer 400. A successful sign-in goes to the dashboard. Unknown paths answer 404 with the error page. Saves answer with the canonical Inertia protocol (303, `props.errors` on validation failure); a client without `X-Inertia` gets the plain-JSON answers, and the renderer gets them with `?protocol=json` (see [`playground/vue-mock/README.md`](playground/vue-mock/README.md)). The login is rate limited like a backend (D26: the password `wrong-password` fails; after three failures for one email the next submits for 60 s get the 303 with the message under `email`, or `429` with `Retry-After` for a JSON client). Inertia `GET` visits without the asset version `dev` answer `409` with `X-Inertia-Location` (D30). Table partial reloads carry `errors` (`{}` when empty, D33); `/mock/table-without-errors` leaves it out.

`npm run e2e` builds the playground, serves it with `vite preview` on port 4173 and runs the Playwright specs in `e2e/` in Chromium: sign-in (success, failure, throttle), the overview dashboard and its embedded table, a lazy widget with a feature query, the widget failure states, and on `/table/full` and `/page/table` search, sort, the boolean, select and async select filters, pagination, a row link, the `archive` row action (confirm, cancel, success toast, a 403 row), `meta.ignored` and a 422 filter. Requests that leave the mock host are blocked, so the run is offline and uses synthetic data only. Run `npx playwright install chromium` once first. Failures leave screenshots in `test-results/` (CI uploads them as an artifact). `/table/full` also has the spec's `active` boolean filter fixture (every third row is inactive).

## Spec sync

`vendor/xitekit-spec` holds the spec TS types, the i18n dictionaries and the fixtures the renderer uses, copied byte for byte from the commit in `spec.lock`. Do not edit those files by hand.

```bash
npm run check:spec -- --write --commit <sha>   # re-pin spec.lock (default: spec main)
npm run sync:spec                              # refresh vendor/xitekit-spec from the pinned commit
npm run check:spec                             # verify spec.lock and the vendored copy (CI)
```

All three accept `--from <path to a xitekit-spec checkout>` (or `XITEKIT_SPEC_DIR`) to read a local clone instead of cloning from GitHub. The list of vendored paths is `VENDOR_PATHS` in `scripts/lib/spec-source.mjs`.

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
