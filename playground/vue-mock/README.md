# vue-mock playground

Vite app that pretends to be an Inertia host for `@xitedev/xitekit`.

Pages come from the spec fixtures vendored in `vendor/xitekit-spec`:

| Fixture | Route |
| --- | --- |
| `fixtures/auth/valid/<name>.json` | `/auth/<name>` |
| `fixtures/form/valid/<name>.json` | `/form/<name>` |

Each is served as the `Xitekit` Inertia component with `{schema, xk, errors}`. `xk` comes from `fixtures/shared-props/valid/full.json` (app pages) or `guest.json` + `fixtures/layout/valid/guest.json` (auth pages), with the dictionary of the current locale. `/` (and `/admin`, the menu fixture's dashboard link) lists all routes; any other path answers 404 with the `XitekitError` page.

The host also answers `POST /_xk/locale` (cookie `xk_locale`) and the save endpoints of the fixtures: 422 `validation-error` for empty required fields, otherwise the auth `response` or `saveResponse` fixtures.

```bash
npm run dev:playground
```
