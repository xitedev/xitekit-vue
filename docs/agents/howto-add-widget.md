# How to add a widget type (end to end)

Widgets live on dashboards and detail pages (`dashboard.schema.json`; lazy answers under `dashboard/defs/*Response`). Start in xitekit-spec.

## 1. Spec (xitekit-spec)

- `schema/dashboard.schema.json`: the widget branch (closed), its default `span` (D62), lazy `url` (`$defs/widgetUrl`, under `/_xk/`) and its answer schema; refresh rules if it updates (D78, D110).
- Fixtures under `fixtures/dashboard/` (valid, invalid, `defs/<answer>/`); i18n, `types/`, gates, decision, `CHANGELOG.md`.
- Traps: lazy answers are scoped and re-authorized on every refresh; 401/403 drop the data (SEC-1); numbers are safe integers or decimal strings (D68).

## 2. Backend (xitekit-rs)

- Widget type and data builder, the lazy endpoint answer, tests against the spec fixtures.

## 3. Renderer (this repository)

1. Repin (see `docs/agents/commands.md`).
2. `src/dashboard/model.ts`: `widgetView` returns a view for the new `type` (add a member to the `WidgetView` union) (anything unknown already becomes the "unsupported widget" notice) and `widgetSpan` its default span.
3. Component: `src/dashboard/<Name>Widget.vue` (see `StatWidget.vue` for a lazy, refreshing widget, `src/chart/ChartWidget.vue` for a large one), wired in `src/dashboard/WidgetGrid.vue`.
4. Lazy loading: a loader in `src/dashboard/lazy.ts` (same-origin `safeWidgetUrl`, `X-Xitekit`, 401/419 to `onSessionExpired`, 429 `Retry-After`); refresh timers start only after a first success (`src/chart/refresh.ts`).
5. Detail pages reuse widgets through blocks: `src/detail/DetailBlocks.vue`.
6. Tests: `tests/dashboard.test.ts`, a focused file (`tests/stat-refresh.test.ts` is a good model), hostile dashboard fixtures in `tests/hostile-fixtures.test.ts`.
7. Playground: the dashboard mocks in `playground/vue-mock/` (`/dashboard/overview`, `/mock/charts`); `npm run e2e`.
8. Docs: `docs/guide/rendering.md`, `CHANGELOG.md`, `docs/backlog.md`, `docs/agents/contract-map.md`.
