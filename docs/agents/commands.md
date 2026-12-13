# Commands (xitekit-vue)

Run from the repository root. Node version: `.nvmrc`.

| Command | When | A failure means |
|---|---|---|
| `npm ci` | after a pull, after a lockfile edit | the lockfile and `package.json` disagree: fix the hand edit (pin, `resolved`, `integrity`); never commit what `npm install` writes |
| `npm run lint` | every change | eslint, including the security bans (`v-html`, `innerHTML`, `eval`, `console.log` in `src/`) |
| `npm run typecheck` | every change | a type error in `src/`, `tests/`, `e2e/` or the scripts (`tsconfig.node.json`) |
| `npm run typecheck:playground` | playground changes | the playground no longer compiles against the library |
| `npx vitest related --run <files>` | every change | a unit test around the changed files fails; re-run only the failing file while fixing |
| `npm test` | before a release, or a change many files depend on (`src/plugin.ts`, `src/spec.ts`) | the full unit suite (about 3300 tests, 2 to 3 minutes) |
| `npm run e2e` | a renderer flow changed (navigation, forms, tables, modals, layouts, colours) | a browser test failed; `test-results/` holds the screenshot. `e2e/a11y.spec.ts` prints the axe rule and targets |
| `npm run check:spec` | after a repin | `spec.lock` and `vendor/` disagree with the pinned spec commit |
| `node scripts/sync-spec.mjs --check` | after a repin | the vendored files are not byte for byte the pinned commit: run `node scripts/sync-spec.mjs --from ../xitekit-spec` |
| `npm run check:licenses` | dependency changes | a dependency licence is outside the allowlist (`scripts/check-licenses.mjs`; MPL-2.0 only for the pinned dev-only axe packages) |
| `npm run check:scrub` | every change | a private name is in the tree: replace it with "a downstream app" |
| `npm run check:agents` | docs or file moves | a path named in `AGENTS.md`, `llms.txt` or `docs/agents/` is gone, a relative link in `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `docs/*.md` or `docs/guide/*.md` is broken, `README.md` is over 100 lines (move usage into `docs/guide/`), or `contract-map.md` misses a spec decision (with `--from ../xitekit-spec`) |
| `npm run build` | before a release | the library build (`dist/`) fails |
| `bash scripts/check-all.sh --no-e2e` | before a hand-off | everything CI runs, without the browser |
| `bash scripts/check-all.sh --trailers` | before a push | a commit in `origin/main..HEAD` carries an AI or co-author trailer: reword it before pushing |

Repin the spec:

```bash
node scripts/check-spec-lock.mjs --write --commit <sha> --from ../xitekit-spec
node scripts/sync-spec.mjs --from ../xitekit-spec
```

A new vendored spec directory goes into `VENDOR_PATHS` in `scripts/lib/spec-source.mjs` first.

Screenshots of the playground: `npm run build -w @xitedev/xitekit-playground-vue-mock`, then `npm run preview -w @xitedev/xitekit-playground-vue-mock -- --port 4173`, then Playwright against `http://localhost:4173` (restart the preview after mock changes).
