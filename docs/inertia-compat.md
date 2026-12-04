# Inertia compatibility: inertia-laravel-rust 0.1.1

Status: **pending**. Nothing in this repository has been run against
`inertia-laravel-rust` 0.1.1 yet, and this repository does not depend on it.
The renderer is tested against `@inertiajs/vue3` 3.11.0 and the mock host in
`playground/vue-mock` only.

This page lists what the check will cover, so a backend built on
`inertia-laravel-rust` can serve xitekit pages unchanged.

## What the renderer expects today

| Topic | Expectation | Where |
| --- | --- | --- |
| Page component | `Xitekit` for schema pages, `XitekitError` for HTTP error pages (both renamable via `createXitekit({ pageComponent, errorComponent })`) | `src/plugin.ts` |
| Schema page props | `schema` (object with `kind`), `xk` (`shared-props.schema.json`), `errors` | `src/components/XitekitPage.vue` |
| Error page props | `status`, optional `message`, `xk` | `src/components/XitekitErrorPage.vue` |
| Save responses | Inertia page with `props.errors`, or plain JSON: 422 `validation-error`, 409 `conflictResponse`, 2xx auth `response` / `saveResponse` | `src/form/useSchemaForm.ts`, `src/form/model.ts` |
| Locale switch | `POST /_xk/locale {locale}` answers 204, then a full reload | `src/layouts/locale.ts` |

## Checks to run

1. **Page object shape.** The initial `<script data-page="app" type="application/json">`
   payload and every `X-Inertia` JSON response carry `component`, `props`,
   `url` and `version` (`envelope.schema.json`), plus the Inertia v3 keys the
   client reads (`encryptHistory`, `clearHistory`, `flash`, `rescuedProps`,
   `mergeProps`, `deferredProps`). `<` in the embedded JSON is escaped.
   `url` is the request path and query, not an absolute URI.
2. **Version header.** `X-Inertia-Version` from the client is compared with the
   asset version; a mismatch on a GET answers `409` with `X-Inertia-Location`
   and the client does a full reload. An empty version means unversioned.
3. **Partial reloads.** `X-Inertia-Partial-Component` with
   `X-Inertia-Partial-Data` / `X-Inertia-Partial-Except` returns only the
   requested props (later: `table.rows`, `table.meta` for tables, §3), shared
   props included or excluded as Inertia specifies, and `errors` always present.
4. **Shared props.** `props.xk` is present on every page, filtered per actor,
   and validates against `shared-props.schema.json` (`i18n`, `locale` required;
   `menu`, `layout`, `page`, `notify`, `locales`, `user` optional). Flash
   toasts arrive once in `xk.notify[]` with server ids.
5. **Errors bag.** After a failed Inertia form visit, `props.errors` uses the
   dotted keys of `validation-error.schema.json` (`name`, `name.uk`,
   `items.0.name`). The renderer accepts both `{key: "message"}` (Laravel
   style) and `{key: ["message", ...]}` (spec `ErrorBag`); which one the
   backend sends is still to be confirmed. Error bags (`errorBag` option) are
   not used by xitekit yet.
6. **Redirects.** `303` after `PUT`/`PATCH`/`DELETE`, `409` +
   `X-Inertia-Location` for external redirects, and the behaviour of plain JSON
   answers (auth `response`, 422 body) on an `X-Inertia` request: the client
   handles them in `onHttpException`, so the backend must not wrap them in a
   page object.
7. **Status codes of error pages.** A 404/403/500 rendered as the
   `XitekitError` page keeps its HTTP status on both the HTML and the
   `X-Inertia` response.

## How it will be run

A later PR adds a job that starts an `inertia-laravel-rust` 0.1.1 example app
serving the same vendored fixtures the mock host serves, and runs the same
assertions as `tests/inertia-mock-host.test.ts` against it over HTTP. Until
then the mock host is the reference.
