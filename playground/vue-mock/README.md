# vue-mock playground

Vite app that pretends to be an Inertia host for `@xitedev/xitekit`.

Pages come from the spec fixtures vendored in `vendor/xitekit-spec`:

| Fixture | Route |
| --- | --- |
| `fixtures/auth/valid/<name>.json` | `/auth/<name>` |
| `fixtures/dashboard/valid/<name>.json` | `/dashboard/<name>` |
| `fixtures/form/valid/<name>.json` | `/form/<name>` |
| `fixtures/page/valid/<name>.json` (whole Xitekit pages with a `schema`, D16) | `/page/<name>` |
| synthetic: one lazy widget per failure answer | `/mock/dashboard-states` |

Each is served as the `Xitekit` Inertia component with `{schema, xk, errors}`. `xk` comes from `fixtures/shared-props/valid/full.json` (app pages: dashboards, forms, `profile.*` presets) or `fixtures/shared-props/valid/auth-page.json` + `fixtures/layout/valid/auth.json` (`auth.*` presets, always the `auth` layout, D18), with the dictionary of the current locale. `page/valid` fixtures are served exactly as they are. `/` (and `/admin`, the menu fixture's dashboard link) lists all routes; any other path answers 404 with the `XitekitError` page.

Lazy dashboard widgets: `GET {url}` of every lazy widget in the dashboard fixtures answers the bare `{table, data}` of `fixtures/dashboard/defs/tableWidgetResponse/valid/recent-orders.json`; any other `/_xk/dashboard/...` URL answers 404 `{message}`. The states dashboard's widgets answer 403, 404, 500, 401 and an HTML 200, and one has a URL outside `/_xk/` that the renderer refuses without a request.

D24: every request under `/_xk/` that is not an Inertia visit (`X-Inertia: true`) must carry `X-Xitekit: 1`; otherwise the host answers `400 {message}` before routing.

The host also answers `POST /_xk/locale` (cookie `xk_locale`), `POST /_xk/auth/logout` (303 to `/auth/login`) and the save endpoints of the fixtures, with the canonical protocol of `docs/inertia-compat.md`:

- validation failure (empty required field, mismatched confirmation): `303` back to the same form page; the errors travel in the short-lived cookie `xk_errors` and arrive as `props.errors` of that GET, one string per key (D23);
- success: `303` to `/dashboard/overview` after an auth step (login → dashboard), else to `page.redirectAfterSave` or the form page, with a toast in `xk.notify` (cookie `xk_flash`).

The tolerated plain-JSON answers (422 `validation-error`, or 200 with the auth `response` / `saveResponse` fixtures) are served only on request: open a page with `?protocol=json` (e.g. `/auth/login?protocol=json`), or send the header `X-Xk-Protocol: json`.

```bash
npm run dev:playground
```
