# AGENTS.md — xitekit-vue

The Vue 3 renderer of the xitekit contract: an Inertia v3 page component (`Xitekit`) that draws server-built pages (forms, tables, dashboards, detail pages, auth pages) with Nuxt UI 4. The contract is xitekit-spec, vendored under `vendor/xitekit-spec/` and pinned by `spec.lock`. Never edit `vendor/` by hand.

Read this file, then `docs/agents/` for the task at hand. Humans read `README.md` and `docs/README.md`.

## Map

| Path | What |
|---|---|
| `src/index.ts` | Public API: everything a host imports. |
| `src/plugin.ts` | `createXitekit()`: options, registry, theme, head listener. |
| `src/spec.ts` | Contract types re-exported from `vendor/xitekit-spec/types/index.d.ts`, plus small guards. |
| `src/components/` | `XitekitPage.vue` (picks a kind and layout), `XitekitErrorPage.vue`, `XitekitShell.vue`. |
| `src/form/` | Forms: `FormRenderer.vue`, `useSchemaForm.ts` (save, resolve, validate), `model.ts`, `fields/*.vue` (one per field type, `fields/builtin.ts`). |
| `src/table/` | Table pages: `TableView.vue`, `TableFilters.vue`, `query.ts` (filters, sort, URL), commands, bulk, reveal, reorder. |
| `src/dashboard/` | Dashboards and widgets: `WidgetGrid.vue`, `model.ts` (`widgetView`), stat, table widgets, cells. |
| `src/chart/` | Chart widget (echarts). |
| `src/detail/` | Detail pages and blocks. |
| `src/layouts/` | App, auth, guest and error layouts, menu, palette, user menu, colour mode. |
| `src/security/` | Safe links (`href.ts`), attrs allowlist, masks, inline text. |
| `src/i18n/` | Translator and the renderer dictionary (`en`, `uk`). |
| `src/head.ts`, `src/theme.ts`, `src/contrast.ts`, `src/motion.ts` | Document head (D125), theme tokens and their contrast arithmetic, animations. |
| `tests/` | vitest (happy-dom); `tests/helpers/` mounts pages and loads spec fixtures. |
| `e2e/` | Playwright against `playground/vue-mock` (mock Inertia host, synthetic data). |
| `scripts/` | Spec sync, licence, scrub, agent-doc and CI scripts. |
| `stub/` | Unscoped npm alias `xitekit`: re-exports `@xitedev/xitekit`; published by `release.yml` `publish-stub`. |
| `docs/guide/` | Human guides: installation, rendering (every built-in feature), auth pages, app chrome, icons, realtime. |
| `docs/` | `README.md` (index), `security.md`, `inertia-compat.md`, `compatibility.md`, `theme.md`, `a11y.md`, `backlog.md` (tasks), `ci.md`, `release.md` (publishing checklist), `agents/`. |

## Commands

```bash
npm ci                                   # install (never commit what `npm install` writes to the lockfile)
npm run lint && npm run typecheck        # always
npx vitest related --run <changed files> # tests for what you touched
npm test                                 # full unit suite (before a release or a wide change)
npm run e2e                              # browser tests, when a renderer flow changes
npm run check:scrub                      # no private names
npm run check:agents                     # agent docs still match the tree
bash scripts/check-all.sh --no-e2e       # everything CI runs, locally
```

Details and what each failure means: `docs/agents/commands.md`.

## Rules

1. Work comes with a task number `XIT-NNN` from the project coordinator. Never invent one; never edit another repository's register.
2. Commit straight to `main` (owner rule), one Conventional Commit per task, subject ending in ` [XIT-NNN]`. The body lists the checks run locally and a "Cross-review" summary. `CONTRIBUTING.md` still describes pull requests; the owner rule wins while it stands.
3. An independent review of every diff before push: give the reviewer the diff and the brief, not your conclusions. Fix the findings or decline them with a reason in the commit body.
4. Never add `Co-Authored-By`, `Made-with`, `Generated-with`, `Generated-by`, `Claude-Session` or similar trailers. `bash scripts/check-all.sh --trailers` checks them.
5. Git identity only inside the repository (`git config user.name xitedev-cyber`), never `--global`.
6. No secrets in code, logs, fixtures or messages. Do not weaken gitleaks, CSP rules or the security tests.
7. Public repository: no private application, company, host or person names (say "a downstream app"). Fixtures and examples use synthetic data (`example.test`).
8. Do not start GitHub workflows by hand; CI runs on pushes to `main` and on pull requests.
9. Change the lockfile by hand only (pin, `resolved`, `integrity`), then verify with `npm ci`.
10. The contract wins. A behaviour the spec does not define is a spec question first, not a renderer invention. Repin with `node scripts/check-spec-lock.mjs --write --commit <sha> --from ../xitekit-spec`, then `node scripts/sync-spec.mjs --from ../xitekit-spec`.
11. Security is part of done: `docs/agents/security-checklist.md`.
12. Update `CHANGELOG.md` and the `docs/backlog.md` row with every task.
13. Docs: usage goes into a page under `docs/guide/` (or `docs/theme.md`, `docs/security.md`), never into `README.md`, which stays a short entry point (install, quick start, links; at most 100 lines, `npm run check:agents` checks it). A new release adds its row to `docs/compatibility.md`.

## Where decisions live

- Contract decisions: `xitekit-spec/docs/decisions.md` (D1…); the map to this repo's files is `docs/agents/contract-map.md`.
- Renderer decisions: `docs/backlog.md` (one row per task, with notes), `CHANGELOG.md`.
- How-tos: `docs/agents/howto-add-field.md`, `docs/agents/howto-add-filter.md`, `docs/agents/howto-add-widget.md`.
