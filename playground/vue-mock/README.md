# vue-mock playground

Vite app that pretends to be an Inertia host for `@xitedev/xitekit`.

Pages come from the spec fixtures vendored in `vendor/xitekit-spec`:

| Fixture | Route |
| --- | --- |
| `fixtures/auth/valid/<name>.json` | `/auth/<name>` |
| `fixtures/form/valid/<name>.json` | `/form/<name>` |

Each is served as the `Xitekit` Inertia component with `{schema, xk, errors}`. `xk` comes from `fixtures/shared-props/valid/full.json` (app pages) or `guest.json` + `fixtures/layout/valid/guest.json` (auth pages), with the dictionary of the current locale. `/` (and `/admin`, the menu fixture's dashboard link) lists all routes; any other path answers 404 with the `XitekitError` page.

The host also answers `POST /_xk/locale` (cookie `xk_locale`), `POST /_xk/auth/logout` (303 to `/auth/login`) and the save endpoints of the fixtures, with the canonical protocol of `docs/inertia-compat.md`:

- validation failure (empty required field, mismatched confirmation): `303` back to the same form page; the errors travel in the short-lived cookie `xk_errors` and arrive as `props.errors` of that GET;
- success: `303` to `/` after an auth step, else to `page.redirectAfterSave` or the form page, with a toast in `xk.notify` (cookie `xk_flash`).

The tolerated plain-JSON answers (422 `validation-error`, or 200 with the auth `response` / `saveResponse` fixtures) are served only on request: open a page with `?protocol=json` (e.g. `/auth/login?protocol=json`), or send the header `X-Xk-Protocol: json`.

```bash
npm run dev:playground
```
