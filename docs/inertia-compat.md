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
| Save responses | Canonical: Inertia 303 redirect, with `props.errors` on validation failure. Tolerated fallback: plain JSON (422 `validation-error`, 409 `conflictResponse`, 2xx auth `response` / `saveResponse`) | `src/form/useSchemaForm.ts`, `src/form/model.ts` |
| Locale switch | `POST /_xk/locale {locale}` answers 204, then a full reload | `src/layouts/locale.ts` |

## Page forms: save protocol (decided)

These points are decided by the owner where spec `8a5f6a1` is silent. The
spec itself says page forms save through `router.post/put` with `errors` in
props (§5), and `/_xk/auth/*` answers "422 or a redirect" (§8.6).

- **Component and props.** Every schema page is the Inertia component
  `Xitekit` with props `schema`, `xk` and `errors`.
- **Canonical answer: Inertia 303 + `props.errors`.** The client sends
  `POST {endpoint}` (create) or `PUT {endpoint}/{key}` (update) as an Inertia
  visit with the body `{values, updatedAt?, locked?}`. The backend answers:
  - success: `303 See Other` to the next page (the edit page, the list, the
    same page, or the form's own `page.redirectAfterSave`); flash toasts go in
    `xk.notify` of that page;
  - validation failure: `303` back to the **same path** as the form page
    (the path the form was served on, not a canonicalised or different
    URL), whose props carry `errors`. The renderer keys the form on the
    page path, so a redirect to another path mounts a fresh form and the
    typed values are lost. The renderer keeps the typed values only in this
    case (`preserveState: 'errors'`), except password inputs and their
    confirmations, which it clears on every form; on success the next page
    mounts fresh,
    so no typed value, open dialog or revealed password carries over, and
    password values are cleared;
  - an error page (403, 500, ...): an Inertia response (`X-Inertia: true`) for
    the `XitekitError` component with the real status. The renderer lets
    Inertia render it;
  - `419` (CSRF token expired): the renderer shows a warning and reloads the
    page props, keeping the typed values except passwords.
- **Password inputs after a failure.** On a validation failure (Inertia
  `props.errors` or a 422 body) the renderer keeps the typed values except
  `inputType: password` inputs and their confirmations, which it clears, on
  every form (owner decision). It clears them, on every form with or without
  a preset, after every other outcome too: 409, 419, any other 4xx or 5xx, a
  2xx that is not a save answer, a network error (no answer at all), a save
  cancelled by another sync visit or `router.cancelAll()` (Inertia then
  calls only `onCancel`), and a save URL it refuses to send to. A password
  never outlives the attempt that sent it.
- **Password inputs start empty.** A value the server sends in `values` for
  an `inputType: password` input (or its confirmation) is ignored: the input
  starts empty and the value is not rendered anywhere.
- **`currentPassword: true` is a password input**, whatever `inputType`
  says (the spec allows it without `inputType`): it renders as
  `type="password"`, starts empty and is cleared after every outcome like
  the other password inputs.
- **Error keys are relative to `values`.** The body nests the fields under
  `values`, but error keys name the field itself: `email`, `name.uk`,
  `items.0.name`, never `values.email`. A backend whose validator reports
  `values.email` must strip the `values.` prefix before it fills
  `props.errors` (or the 422 body). Both `{key: "message"}` and
  `{key: ["message", ...]}` (spec `ErrorBag`) are accepted.
- **Errors no field shows go to the form alert.** A key that no rendered
  field shows next to itself (an `inputType: hidden` field such as a reset
  `token`, a field the server hid with `visible: false`, `values.email`, a
  locale a translatable field does not list, an unknown key) is not
  dropped: its messages are listed, as plain text, in the form's error
  alert. Only the messages are shown, never the key or a value.
- **`translatable` fields are not editable yet.** A `text` or `textarea`
  field (or any other built-in field type) with a non-empty `translatable`
  list renders a visible "not supported yet" notice instead of an input.
  Its `{locale: text}` value is sent back exactly as it came, and errors on
  `name` and `name.<locale>` are shown under the notice. A host component
  registered for the type gets the field as it is.
- **Tolerated fallback: plain JSON.** A save endpoint may still answer the
  Inertia visit with plain JSON, without `X-Inertia`; the renderer handles it
  in `onHttpException`: 422 `validation-error` goes to the fields (and
  `message` to an alert), 409 `conflictResponse` to an alert. A 2xx counts
  as a success only when its body is a spec `saveResponse` (`status`
  `created|updated|submitted`, no other keys), an auth `response`
  (`{redirect, message?}`, forms with a `preset` only), or empty with
  status 204. With `redirect` it navigates; otherwise it shows a toast,
  takes `model.updatedAt` as the lock token for the next save, and follows
  `page.redirectAfterSave` when the form has one. Any other 2xx (an HTML
  login page after the session expired, `{}`, extra keys) shows an error
  alert: nothing is followed, and only the password inputs are cleared. New backends should use
  the canonical answer; this path exists for endpoints shared with modal
  forms (`GET`/JSON protocol, §5).
- **`page.redirectAfterSave`** (spec §4). On the canonical path the server's
  303 decides where the client goes, so the backend should redirect there
  itself; the renderer does not navigate a second time. The renderer reads
  it only on the JSON fallback, after a 2xx answer without its own
  `redirect`.
- **A refused redirect after a successful save.** When a save succeeded (a
  `saveResponse` or an empty 204) but the renderer refuses where it should
  go next (the answer's own `redirect` or `page.redirectAfterSave`, see the
  next section), the values *were* saved: the renderer shows the success
  toast and a warning alert titled `ui.state.saved` on the form, and stays
  on the page. It does not show the error alert, which would invite a
  second submit (a duplicate on a create form). The spec dictionaries have
  no key that says "saved, but not redirected"; see the questions file. An
  auth answer whose redirect is refused still shows the error alert.

## Links and redirects the renderer refuses

The renderer re-checks every server URL instead of trusting the backend's
validation (`src/security/href.ts`, `src/security/attrs.ts`):

- **Links** (menu items, breadcrumbs, back, brand link and logo, topbar url
  actions, user avatar) must match the spec `href` pattern
  `^(/(?![/\\])|\?|#|https?://|mailto:|tel:)` and contain no control
  characters, backslashes or surrounding whitespace. A failing link is
  dropped: the item renders as text, the back link is absent, a topbar url
  action is a disabled button.
- **Redirects** the renderer follows on its own (save and auth answers,
  `page.redirectAfterSave`) must also be same-origin: `/path`, `?q`, `#h`, or
  an absolute `http(s)` URL whose origin equals the page origin (reduced to
  its path). `//host`, `/\host`, other origins, `mailto:`/`tel:`,
  `javascript:`, `data:` and `vbscript:` are not followed, nor is a path
  with a percent-encoded dot, slash, backslash or control character, also
  double-encoded (`/a/%2e%2e/admin`, `/%2f%2fhost`; the query and fragment
  may carry them, as in `?next=%2Fadmin`). The form shows an error alert,
  or, after a successful save, the success toast and a warning alert (see
  above). A redirect to another site must be a `409` with
  `X-Inertia-Location` instead.
- **The save target** must be a same-origin app path. The check runs on
  `form.endpoint` and on the URL actually sent, after the model key is
  appended (`{endpoint}/{key}`, the key URL-encoded): `endpoint: "/"` with
  `model.key: "evil.example"` would otherwise build `//evil.example`. Both
  must match the spec `endpoint` pattern `^/[^\s?#]*$` and contain no empty
  segment (`//` anywhere, so no trailing `/` on an endpoint with a model), no
  dot segment (`.`, `..`), no backslash or control character, and no
  percent-encoded dot, slash, backslash or control character, also
  double-encoded (`%2e`, `%2F`, `%5c`, `%252e`, `%0a`, case-insensitive). A
  model key containing `/`, `\`, `%` followed by such a code, or a control
  character, or equal to `.` or `..`, therefore cannot be saved. The spec
  pattern alone admits `//evil.example/collect`. Otherwise the form shows an
  error alert and sends nothing; the form values, passwords included, go
  nowhere else.
- **`field.attrs`** follow the spec name rule (no `on*`, no `style`), and
  only an allowlist of plain input attributes is bound: `aria-*` (except
  `aria-invalid`), `data-*` (except `data-slot`), `inputmode`, `pattern`,
  `title`, `spellcheck`, `autocapitalize`, `autocorrect`, `enterkeyhint`,
  `dir`, `lang`, `tabindex` and `accept`. Names are compared
  case-insensitively and are bound lowercase. Every other name is dropped,
  in particular the attributes the renderer binds itself (`type`, `name`,
  `id`, `value`, `form*`, `autocomplete`, `placeholder`, `minlength`,
  `maxlength`, `min`, `max`, `step`, ...) and every prop of the Nuxt UI
  `UInput`/`UTextarea` components in any spelling Vue maps to the prop
  (`as`, `model-modifiers`/`modelModifiers`, `default-value`,
  `autofocus-delay`, `color`, `variant`, `size`, `icon`, `loading`, ...).
  Bound as props, these would change the component, not the input: `as`
  replaces the element that wraps the input, and `model-modifiers` trims the
  typed value, passwords included. A `masked` field gets no server attrs at
  all: `title`, `aria-*` or `data-*` must not carry its unmasked value into
  the DOM.

## Flash toasts

`xk.notify[]` toasts are shown once per id in a browser tab. The ids the
renderer has shown are remembered (the last 200, mirrored to
`sessionStorage`), so a page restored from history with the same props
does not show them again. Server ids must therefore be unique (§8.9).
`timeout` is in **milliseconds** and `null` keeps the toast until
dismissed, as the spec states (`notifications.schema.json#/$defs/toast`:
"`timeout` is milliseconds, `null` keeps it until dismissed"): `4000` shows
the toast for 4 s. The spec does not say what an absent `timeout` means; the
renderer uses the Nuxt UI default (5 s).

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
   `items.0.name`), relative to `values` (see above). The renderer accepts
   both `{key: "message"}` (Laravel style) and `{key: ["message", ...]}`
   (spec `ErrorBag`); which one the backend sends is still to be confirmed. Error bags (`errorBag` option) are
   not used by xitekit yet.
6. **Redirects.** `303` after `POST`/`PUT`/`PATCH`/`DELETE` (the canonical
   save answer above), `409` + `X-Inertia-Location` for external redirects,
   and the behaviour of plain JSON answers (auth `response`, 422 body) on an
   `X-Inertia` request: the client handles them in `onHttpException`, so the
   backend must not wrap them in a page object.
7. **Status codes of error pages.** A 404/403/500 rendered as the
   `XitekitError` page keeps its HTTP status on both the HTML and the
   `X-Inertia` response.

## How it will be run

A later PR adds a job that starts an `inertia-laravel-rust` 0.1.1 example app
serving the same vendored fixtures the mock host serves, and runs the same
assertions as `tests/inertia-mock-host.test.ts` against it over HTTP. Until
then the mock host is the reference, and it shows the **canonical** path:

- a failed save answers `303` back to the same form path; the mock carries
  the errors in a short-lived cookie (`xk_errors`, 60 s, read once) into
  `props.errors` of that GET. A real backend uses its session flash;
- a successful save answers `303` to the next page with a toast in
  `xk.notify` (cookie `xk_flash`);
- the plain-JSON fallback (422 / 200) is served only when asked for:
  `?protocol=json` on the save URL or the form page, or the header
  `X-Xk-Protocol: json`. Do not copy it as the default.
