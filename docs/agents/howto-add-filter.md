# How to add a filter type (end to end)

Filters are part of the table contract (`filter.schema.json`, `table-data.schema.json` for `meta.filters`). Start in xitekit-spec; render only what the pinned spec defines.

## 1. Spec (xitekit-spec)

- `schema/filter.schema.json`: the type and its closed branch; the query encoding (`filter[x]`, `filter[x][]`, `filter[x][from|to]`, D41); the typed state in `meta.filters` (D38); `default` (D36), blank values (D37), `nullable` (D61).
- Fixtures under `fixtures/filter/` and `fixtures/table-data/`, valid and invalid; i18n, `types/`, gates, decision, `CHANGELOG.md`.
- Traps: a filter value never names a secret column (D112); `options` sources are scoped (D101).

## 2. Backend (xitekit-rs)

- Filter type, query parsing (`TableQuery`), the typed state in `meta`, tests against the spec fixtures.

## 3. Renderer (this repository)

1. Repin (see `docs/agents/commands.md`).
2. `src/table/query.ts`: add the type to `FILTER_TYPES`, read its control and applied state, and encode it into the page URL exactly as D41 says (names percent-encoded, only `[` `]` literal).
3. `src/table/TableFilters.vue`: the control in the filter panel and its chip (label, value text, remove). Async choices go through `src/table/options.ts`.
4. Lazy table widgets keep their state under a namespace (D72): `src/dashboard/history.ts`.
5. Tests: `tests/table.test.ts` (URL in and out, chips, reset), `tests/table-protocol.test.ts` (typed `meta.filters`), `tests/widget-history.test.ts` for widgets; hostile table fixtures run in `tests/hostile-fixtures.test.ts`.
6. Playground: a table in `playground/vue-mock/mock-tables.ts`; `npm run e2e` (`e2e/table.spec.ts`).
7. Docs: `docs/guide/rendering.md`, `CHANGELOG.md`, `docs/backlog.md`, `docs/agents/contract-map.md`.
