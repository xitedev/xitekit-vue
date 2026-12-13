# vue-mock playground

Vite app that pretends to be an Inertia host for `@xitedev/xitekit`.

Pages come from the spec fixtures vendored in `vendor/xitekit-spec`:

| Fixture | Route |
| --- | --- |
| `fixtures/auth/valid/<name>.json` | `/auth/<name>` |
| `fixtures/dashboard/valid/<name>.json` | `/dashboard/<name>` |
| `fixtures/form/valid/<name>.json` | `/form/<name>` |
| `fixtures/page/valid/<name>.json` (whole Xitekit pages with a `schema`, D16) | `/page/<name>` |
| `fixtures/table/valid/<name>.json` with synthetic rows in `props.data` | `/table/<name>` |
| synthetic: one lazy widget per failure answer | `/mock/dashboard-states` |
| `fixtures/page/valid/table.json` whose partial reloads leave `errors` out (D33, the absent case) | `/mock/table-without-errors` |

Each is served as the `Xitekit` Inertia component with `{schema, xk, errors}`. `xk` comes from `fixtures/shared-props/valid/full.json` (app pages: dashboards, forms, `profile.*` presets) or `fixtures/shared-props/valid/auth-page.json` + `fixtures/layout/valid/auth.json` (`auth.*` presets, always the `auth` layout, D18), with the dictionary of the current locale. `page/valid` fixtures are served exactly as they are. `/` (and `/admin`, the menu fixture's dashboard link) lists all routes; any other path answers 404 with the `XitekitError` page.

Table pages (`/table/full`, `/table/minimal`, `/page/table`): the rows are synthetic (57, 30 and 48 rows shaped like the `table-data` fixtures). The host reads the Spatie query string of §8.1 (`page`, `perPage`, `sort`, `search`, `search[field]`, `strict`, `filter[x]`, `filter[x][]`, `filter[x][from|to]`), filters, searches, sorts and pages, and answers `meta` with the applied state and `meta.ignored` (Q13: `unknown`, `masked`, `not_allowed`, `disabled`). A partial reload (`X-Inertia-Partial-Data: data`) answers `props.data` and `props.errors` (`{}` when there are none, as D33 recommends; `/mock/table-without-errors` leaves `errors` out, which is still valid); a filter value the filter cannot take answers `422 {errors: {"filter.x": [...]}}` as JSON to the partial reload, and the unfiltered page with `props.errors` on a first load. `GET {endpoint}/options/{name}?search=&limit=&cursor=` answers the async filter options (`{items, hasMore, cursor}`, `brand_id` of `/table/full`).

Row commands on `/table/full`: the fixture's global `create` link, a synthetic row link `open` (each row's `links.open` searches the table for that row) and the fixture's `archive` action (with its confirmation). `POST /_xk/table/admin.items/buttons/archive {rowKey}` changes nothing (demo only): an Inertia visit gets a 303 back to `/table/full` with an `xk.notify` toast, a plain JSON client the spec `buttonResponse` `{redirect, notify}`. A `rowKey` that is not a key answers 422, a row that does not exist (or does not list the command) 404, and every 13th row 403, to show the renderer's error toast. The fixture's `edit` command is `kind: "modal"`, which the renderer does not render yet.

Lazy dashboard widgets: `GET {url}` of every lazy widget in the dashboard fixtures answers `{table, data}`: the table of `fixtures/dashboard/defs/tableWidgetResponse/valid/recent-orders.json` with a search, sort, status filter and 5-row pagination added, over 23 synthetic orders. Only the query parameters the widget's `features` enable (D14) are applied; the others are reported as `disabled` in `meta.ignored`. Any other `/_xk/dashboard/...` URL answers 404 `{message}`. The states dashboard's widgets answer 403, 404, 500, 401 and an HTML 200, and one has a URL outside `/_xk/` that the renderer refuses without a request.

D24: every request under `/_xk/` that is not an Inertia visit (`X-Inertia: true`) must carry `X-Xitekit: 1`; otherwise the host answers `400 {message}` before routing.

D30: the asset version is `dev`. An Inertia `GET` visit whose `X-Inertia-Version` is missing or different answers `409` with `X-Inertia-Location` (the requested URL) and no body; the Inertia client then loads that URL in full. Only Inertia `GET` visits are checked: first loads, saves and plain-JSON calls are not.

The host also answers `POST /_xk/locale` (cookie `xk_locale`), `POST /_xk/auth/logout` (303 to `/auth/login`) and the save endpoints of the fixtures, with the canonical protocol of `docs/inertia-compat.md`:

- validation failure (empty required field, mismatched confirmation): `303` back to the same form page; the errors travel in the short-lived cookie `xk_errors` and arrive as `props.errors` of that GET, one string per key (D23);
- success: `303` to `/dashboard/overview` after an auth step (login → dashboard), else to `page.redirectAfterSave` or the form page, with a toast in `xk.notify` (cookie `xk_flash`).
- rate limit (D26) on `POST /_xk/auth/login`: the password `wrong-password` fails the login (`auth.failed` under `email`); after 3 failures for one email the next submits for 60 seconds are throttled. An Inertia visit gets the `303` back with the message under `email` (D27, no `Retry-After`), a JSON client `429` with `Retry-After` (whole seconds, at least 1) and `{message}`. The message is synthetic text from the mock, and no answer echoes the password.

The tolerated plain-JSON answers (422 `validation-error`, 429 `{message}`, or 200 with the auth `response` / `saveResponse` fixtures) are served to a client without `X-Inertia: true` (a JSON client, D22), and to the renderer's Inertia visits on request: open a page with `?protocol=json` (e.g. `/auth/login?protocol=json`), or send the header `X-Xk-Protocol: json`. That switch exists to test the fallback; a real backend must not make it the default.

```bash
npm run dev:playground
```
