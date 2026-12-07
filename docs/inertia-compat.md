# Inertia compatibility: inertia-laravel-rust 0.1.1

Status: **pending**. Nothing in this repository has been run against
`inertia-laravel-rust` 0.1.1 yet, and this repository does not depend on it.
The renderer is tested against `@inertiajs/vue3` 3.11.0 (the minimum of
its peer range `^3.11.0`; `scripts/check-peer-range.sh` tests the newest
in range) and the mock host in
`playground/vue-mock` only.

This page lists what the check will cover, so a backend built on
`inertia-laravel-rust` can serve xitekit pages unchanged.

## What the renderer expects today

Spec: `xitekit-spec` 0.5.0-alpha.5 (`a60d884`), decisions D16–D62 in its
`docs/decisions.md`. What changed with 0.3.0-alpha.2 is listed in
"Spec 0.3.0-alpha.2 (D35–D53)" below, with 0.4.0-alpha.0 and
0.5.0-alpha.0 in "Spec 0.4.0-alpha.0 and 0.5.0-alpha.0 (D54–D57)", and
with 0.5.0-alpha.1 and 0.5.0-alpha.2 in "Spec 0.5.0-alpha.1 and
0.5.0-alpha.2 (D58, D59)", with 0.5.0-alpha.3 in "Spec 0.5.0-alpha.3
(D60)", and with 0.5.0-alpha.4 and 0.5.0-alpha.5 in "Spec 0.5.0-alpha.4
and 0.5.0-alpha.5 (D61, D62)".

| Topic | Expectation | Where |
| --- | --- | --- |
| Page component | `Xitekit` for every schema page whatever its kind (D16), `XitekitError` for HTTP error pages (both renamable via `createXitekit({ pageComponent, errorComponent })`) | `src/plugin.ts` |
| Schema page props | `schema` (the page payload, told apart by `kind`: `form`, `table`, `dashboard`, `detail`), `xk` (`shared-props.schema.json`), `errors` (one string per key, D23) and, on table pages only, `data`. Other props are ignored and never reach the DOM. | `src/components/XitekitPage.vue` |
| Error page props | `status`, optional `message`, `xk` | `src/components/XitekitErrorPage.vue` |
| Layout | `auth` for a form with an `auth.*` preset, always (D18); otherwise `xk.layout.kind` (`app`, `guest`, `auth`); `guest` without a layout (open question 9) | `src/layouts/chrome.ts` |
| Save responses | Canonical (D20): Inertia 303 back to the form page, with `props.errors` on validation failure, and on a rate-limited submit (D26, the message under one key, `email` on `auth.*`). Tolerated fallback: plain JSON (422 `validation-error`, 409 `conflictResponse`, 429 `{message}`, 2xx auth `response` / `saveResponse`) | `src/form/useSchemaForm.ts`, `src/form/model.ts` |
| Form payloads | Input names unique (D28): a form that repeats a name, or uses the `<name>_confirmation` of a field with `confirmation: true`, is not rendered. Application fields on preset forms carry `label` (D29); without it the humanized name is shown | `src/form/FormRenderer.vue`, `src/form/FormBody.vue` |
| Asset version | Every Inertia `GET` visit sends `X-Inertia-Version` (the `version` of the last page; Inertia 3.11 leaves the header out when it is `""`); a 409 with `X-Inertia-Location` is a full page load (D30) | Inertia client |
| Plain-JSON calls under `/_xk/` | `Accept: application/json`, `X-Xitekit: 1` (D24), the `XSRF-TOKEN` cookie echoed as `X-XSRF-TOKEN`; the server answers 400 without `X-Xitekit` | `src/http.ts` |
| Locale switch | `POST /_xk/locale {locale}` (plain JSON, D24) answers 204, then a full reload; a 429 shows its `{message}` (D50) | `src/layouts/locale.ts` |
| Lazy dashboard widgets | `GET {url}` under `/_xk/` (plain JSON, D24), with `?{query}` when the widget's `features` enable controls, answers the bare `{table, data}`; 403/404 with an empty body or `{message}`; 401/419 go to `onSessionExpired` | `src/dashboard/lazy.ts` |
| Table pages | Inertia partial reload `GET {page path}?{§8.1 query}` with `only: ["data"]` answers the page with `props.data` and `props.errors` (`{}` when empty; SHOULD, D33); a filter value the filter cannot take is dropped and its message is in `props.errors` (200, D48; a raw 422 is still shown); a boolean filter without `options` is `filter[x]=1` / `0` (D32, D35); a cleared filter with a `default` is sent blank (`filter[x]=`, D36, D37); `meta.filters` is typed (D38) | `src/table/TableRenderer.vue`, `src/table/query.ts` |
| Async filter options | `GET {endpoint}/options/{name}?search=&limit=25` (plain JSON, `X-Xitekit: 1`) answers `{items, hasMore, cursor?}`; a 429 shows its `{message}` and nothing is asked again before `Retry-After` (D50) | `src/table/options.ts` |
| Row and global actions | Page table: Inertia visit `POST {endpoint}/buttons/{key}` `{rowKey?, return}` (`return` = the current page URL) answers `303` to `return` with a flash toast in `xk.notify`, or with the refusal (422, 409, 429) in `props.errors` under the command key (D39, D40); 403/404 `{message}` stay statuses. Widget table: the same target as a plain-JSON call without `return`, answered with `buttonResponse` (or 204) | `src/table/useTableCommands.ts` |
| Rate limits on plain-JSON calls | Every call under `/_xk/` may answer 429 with `Retry-After` and `{message}`: the message is shown as escaped text in that call's error state, a `Location` is never followed, and nothing is retried by itself (D50) | `src/http.ts` |

## Page forms: save protocol (decided)

These points were decided by the owner for R1.3a, where spec `8a5f6a1` was
silent. Since 0.3.0-alpha.0 the spec pins the protocol in D20 (303 back to the
form page, errors in the next visit, no password echo), D22 (preset
endpoints speak Inertia first) and D23 (one string per key in
`props.errors`); the renderer already behaved that way.

- **Component and props.** Every schema page is the Inertia component
  `Xitekit` with props `schema`, `xk` and `errors` (plus `data` on table
  pages, D16).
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
  `props.errors` (or the 422 body). `props.errors` has one message string
  per key (D23); the 422 body has a list per key (Q7). The renderer never
  joins or splits messages: a list that arrives in `props.errors` anyway
  (a contract violation) is read like the 422 list, the field shows its
  first message.
- **Rate-limited submits (D26, D27).** An Inertia submit over a rate limit
  gets the same 303 back as a failed submit, with the message in
  `props.errors` of the next visit under one key: `email` on `auth.*`
  presets, a field path of the server's choice elsewhere. Nothing special
  happens in the renderer: the field with that key shows it, and a key no
  rendered field shows goes to the form alert (next point), so the message
  is visible on `auth.twofactor` too. Typed values stay, password inputs are
  cleared (as after any failure). A plain `429` answer to the visit (a JSON
  client's answer, or a framework throttle that answers an Inertia request
  with 429 anyway) goes through the fallback below: its `{message}` is shown
  in the form's error alert (escaped text), typed values stay, password
  inputs are cleared, and a `Location` on the 429 is never followed. The
  submit button is not disabled for `Retry-After` seconds and no countdown
  is shown (deferred: the server's message already says how long to wait,
  and a countdown needs dictionary keys the spec does not have).
- **Errors no field shows go to the form alert.** A key that no rendered
  field shows next to itself (an `inputType: hidden` field such as a reset
  `token`, a field the server hid with `visible: false`, `values.email`, a
  locale a translatable field does not list, an unknown key) is not
  dropped: its messages are listed, as plain text, in the form's error
  alert. Only the messages are shown, never the key or a value. This is
  the D27 renderer rule. One difference in the safe direction: for a
  built-in field D27 counts a path below the name (`name.uk`,
  `items.0.name`) as that field's, but the built-in inputs show only the
  `name` key, so such a message goes to the alert instead of being dropped.
- **Unique input names (D28).** A form whose input names repeat (two fields
  with one `name`, also when one is hidden or `visible: false`, or a field
  named `<name>_confirmation` next to a `text` field `name` with
  `confirmation: true`) is not rendered: values and errors are keyed by
  name, and a clear-text field could show the confirmation typed for a
  password. The page shows the invalid-payload error (`ui.state.error`,
  `data-xk="form-invalid"`, `data-xk-reason="duplicate-names"`), no input
  and nothing that could submit; development builds warn with the names.
  `useSchemaForm` itself does not check: a host that builds its own form
  around it should call `duplicateInputNames` first.
- **Labels of application fields (D29).** A field without `label` is
  labelled from the dictionaries (`ui.password.new`, `ui.password.current`,
  `auth.field.<name>`, `ui.password.confirm` for the confirmation input),
  else with its humanized name (`first_name` -> "First name"). On a preset
  form the last case is a field the server added without the `label` it
  MUST carry: development builds warn once with its name, and the page
  renders. Labels are escaped text.
- **Remember-me is optional (D31).** An `auth.login` without `remember`
  renders no checkbox and sends no `remember` value.
- **`translatable` fields.** A built-in `text` (a plain input: not a
  password, number or hidden input, no confirmation) or `textarea` field
  with a non-empty `translatable` list renders one input per locale, in
  the list's order, named `name.<locale>` and labelled `Label (UK)`. Its
  value is `{locale: text}`; a change replaces that locale and keeps the
  others, including locales the field does not list. `name.<locale>`
  errors show on that input, an error on `name` below the inputs. Any
  other built-in type, or a value that is not an object (or `null`),
  renders a visible "not supported yet" notice and the value is sent back
  exactly as it came. A host component registered for the type gets the
  field as it is.
- **Dependent fields (§5).** After a change of a field that another field
  names in `dependsOn`, and 250 ms without another change of it, the form
  posts `{values, changed}` to exactly `endpoint + "/resolve"` (D25, plain
  JSON with `X-Xitekit: 1`). `values` are the values the form would save,
  without passwords and confirmations. Calls run one at a time in the
  order of the changes. The answer must be `{fields, values}` (closed):
  each field replaces the spec of the form field with its `name` (a field
  the form does not have is dropped, and an answer that would repeat an
  input name is refused, D28); each value of a field the form has is set.
  Any failure shows an error toast and changes nothing. Pending calls are
  dropped when the schema identity changes or the form unmounts.
  `disableUntilDependenciesSet` disables the field while a dependency is
  absent, `null`, `""` or `[]`. An `async_select` sends its dependencies
  with every options request as `values[name]=value` (lists as
  `values[name][]=`, booleans as `1`/`0`, `null` as empty; the spec does
  not fix this encoding yet) and drops options loaded for other values.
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

- **Display links** (menu items, breadcrumbs, back, brand link and logo,
  topbar url actions, user avatar, stat cards, table cells) must match the
  spec `href` pattern (app path, `?query`, `#fragment`, `http(s)://`,
  `mailto:`, `tel:`; no control character or whitespace anywhere) and
  contain no backslash; an absolute `http(s)` URL must parse. A failing link
  is dropped: the item renders as text, the back link is absent, a topbar url
  action is a disabled button, a stat card is not a link.
- **Navigation as an action** (save and auth redirects,
  `page.redirectAfterSave`, client action `url`, notification `url`) must
  be a spec `localHref`: a path starting with a single `/`, `pchar` segments,
  never empty, `.` or `..`, an optional query and fragment; no scheme, no
  `//host` or `/\host`, no backslash, whitespace or control character, and
  no percent-escape of `.`, `/` or `\` in the path (`%2e`, `%2F`, `%5c`).
  The renderer also refuses the double-encoded forms (`%252e`, `%252F`,
  `%255c`) and encoded control characters in the path, which the spec lets
  through (see the questions file). A redirect that fails is not followed:
  the form shows an error alert, or, after a successful save, the success
  toast and a warning alert (see above). A redirect to another site must be
  a `409` with `X-Inertia-Location` instead. Notification `url` (D21) uses
  the same rule (`notificationHref`): an inbox item with any other `url` is
  still listed, without a link.
- **Auth links** (`links.forgot`, `links.register`, D21) must be a spec
  `navHref`: a `localHref`, or an absolute `https://` URL with a plain host
  (letters, digits, `-`, `.`), optional port, no userinfo. They are rendered
  as links only, on `auth.*` presets only, and never fetched, submitted to or
  followed as a redirect. An absent or refused link is not rendered.
- **The save target** (D25) must be a spec `endpoint`: `/`-separated segments
  of `A-Z a-z 0-9 . _ ~ -`, never empty, `.` or `..`, no `%`, `\`,
  whitespace, query or fragment, never `/` and never a trailing `/`. The
  update target of a form with a `model` is exactly
  `endpoint + "/" + encodeURIComponent(String(model.key))`, and that whole
  URL must be a `localHref`. A key that is not a spec key (`.`, `..`, a
  string with `/` or `\`, a non-safe integer) builds no URL at all.
  Otherwise the form shows an error alert and sends nothing; the form
  values, passwords included, go nowhere else.
- **Lazy widget URLs** must match the spec `widgetUrl`: an `endpoint` whose
  first segment is exactly `_xk` and whose second starts with `a-z` or
  `0-9`. A widget with any other `url` (`//host`, `https://...`,
  `/admin/logout`, `/_xk/a/../../logout`, `/_xk/a/%2e%2e/logout`) shows an
  error without a retry button and requests nothing. The request does not
  follow redirects.
- **Table URLs** are built only from names the schema offers and are
  checked as a whole after they are built: the table page visit is the
  current page path, its own non-table parameters and the §8.1 table
  parameters (`tableVisitTarget`), and must be a `localHref`; a lazy widget
  query is the checked `widgetUrl` plus the query (`widgetQueryTarget`),
  and must still be a `localHref`; the options target is exactly
  `endpoint + "/options/" + encodeURIComponent(name)` (D25, `computedTarget`)
  plus `search`/`limit`/`cursor`, and must be a `localHref`
  (`optionsTarget`). Parameter names keep literal brackets
  (`filter[status][]`); every value is percent-encoded. A refused URL is
  never sent: the table shows an error, the filter shows no options.
- **Row keys** of widget tables and table pages must be spec keys (a safe integer, or a
  string of 1–191 characters that is not `.` or `..` and has no `/` or `\`).
  A table answer with any other key is not rendered (the widget or page
  shows an error, no row at all), so no URL can later be built from it.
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
  the DOM. A `select` or `async_select` uses the narrower D63 list instead
  (see "Spec 0.5.0-alpha.6 (D63)"). `masked` fails closed everywhere (fields, table cells): any value
  other than `false` or absent (`1`, `"true"`, `null`, invalid per spec)
  counts as masked (`isMasked`), so the field is readonly, never sent and
  gets no attrs, and the cell shows its mask only. A cell of a masked
  column that arrives without the flag shows nothing at all, and a masked
  column is never searched, sorted or filtered by the client (its name,
  sort path and filter are dropped from the controls, so they are never
  sent back).

## Dashboard pages (D14, D17, D19)

`kind: "dashboard"` renders in the layout `xk.layout` names (servers send
`app`). The title is `schema.title`, else `ui.dashboard.title`; widgets go on
a grid of `grid.cols` columns (12 without `grid`), one column on narrow
screens, each widget `span` columns (without `span`, D62: `ceil(cols / 4)`
for a stat, the full row for any other widget). An empty `widgets` list
shows `ui.state.empty`. Visibility is the server's: a widget on the wire is
shown, nothing on the client hides one.

- **Stats** format `value` with the display locale (`xk.locale`) through
  `Intl.NumberFormat`: an integer, a decimal string kept as a string (no
  float), money as currency with HALF_UP. A value outside the D19 encodings
  (`"128"`, `128.5`, `2^53`, a mask string) shows a dash, never the raw
  value, and no delta: a delta is shown only next to a formatted value. A delta shows its formatted magnitude, an arrow and the accessible
  label `ui.dashboard.delta_{up,down,flat}`; its `tone` picks the badge
  color (`danger` is the `error` color). An invalid delta is not shown; a
  zero `up`/`down` delta (invalid) is shown as `flat`, without an arrow.
  A stat has no masked form: a stat that carries a `masked` key anyway (any
  value) shows a dash and no delta, never its figure. A dashboard without a
  `widgets` list shows `ui.state.error`; an empty title counts as none.
- **Table widgets** use the table page's view: the columns of
  `table.columns` (checkbox and drag-handle columns left out; the
  `actions` column and the toolbar links work as on a table page, see
  "Table commands") and
  the rows of `data.rows`, every cell as escaped text (a masked cell shows
  its mask only), a link only for a cell `href` that passes the
  display-link rule. On a lazy widget, `features` (D14) turn on search,
  sort, filters and pagination (only a flag that is exactly `true` counts);
  the query goes to `GET {url}?{query}` and the rows stay on screen while
  it loads. When that query reload fails, the rows and controls stay and
  the failure shows above them, as on a table page: a 422 shows its
  messages (`normalizeErrors` of the body, no retry: the same query gets
  the same answer); a URL that fails the check (an over-long term, a value
  that cannot be encoded) is not sent and shows a refusal without retry;
  5xx, 400, a network error, a bad body and 401/419 (which also call
  `onSessionExpired`) show `ui.state.error` with a retry of that request.
  The controls go back to the rows on screen, so the query that failed can
  be changed. 403 and 404 replace the widget as on the first load.
  Embedded widgets enable only `selection` (see "Selection, bulk
  commands, reorder and reveal"). Each widget exposes its own
  `table.id` as `data-xk-table-id` (D17).
- **Lazy widgets** load after the page renders: `GET {url}`, same-origin,
  credentials `same-origin`, `redirect: "error"`, headers
  `Accept: application/json` and `X-Xitekit: 1`, no `X-Inertia`. A 200 must
  be exactly `{table, data}` (an HTML page, an Inertia page object or extra
  keys are an error). 403 shows `ui.state.forbidden`, 404
  `ui.state.not_found`, 5xx, 400, a network error or a bad body
  `ui.state.error` with a retry button; 401 and 419 call
  `createXitekit({ onSessionExpired })` (default: `router.reload()`, which a
  backend answers with its login redirect) and leave a retry button. One
  failing widget never blanks the page.
- **Widgets follow the page props.** A preserve-state visit to the same
  dashboard (`router.reload()`, polling) keeps the widgets mounted: an
  embedded widget shows the new `table`/`data` at once, without a request;
  a lazy widget loads again only when its `url` changes. An unchanged URL is
  never fetched again by itself, so a 401/419 followed by the default
  reload cannot loop; the user can retry.

## Table pages (D16)

`kind: "table"` renders the schema in `schema` and the rows in `data`
(`table-data.schema.json`). Every control change is an Inertia visit of the
page URL:

```ts
router.get(target, {}, { only: ['data'], preserveState: true, preserveScroll: true, replace: true })
```

- **Query.** §8.1 with literal brackets, in this order: `page`, `perPage`,
  `sort` (comma-separated, `-` for descending), `search`, `search[field]`
  (allowlist keys), `strict=1`, `filter[x]`, `filter[x][]` (list filters),
  `filter[x][from]` / `filter[x][to]` (ranges). Defaults are left out (page
  1, the schema's `perPage`, the default sort, an empty term). A select
  value must be one of the declared choices; a boolean filter without
  `options` sends `1` (`ui.common.yes`) or `0` (`ui.common.no`), with
  `options` the chosen option's value (D32). The applied state in
  `meta.filters` is read as `true`/`false` or `"1"`/`"0"` (open question 16
  of the spec). Clearing a sort goes back to the default sort.
- **State.** The controls show `data.meta` (the state the server applied
  after it cleaned the query), never the client's guess; a new `data` prop
  (the partial reload's answer, back/forward, a full reload) clears earlier
  failures and replaces the search draft and the filters whose value it
  changes. Other filter inputs keep text typed but not applied (see rapid
  changes below). `meta.ignored` is shown in a notice (see "Table
  commands" below for its texts).
- **Rapid changes.** While a visit (or a lazy widget reload) is on its
  way, its query is the base of the next change: Inertia cancels the
  earlier visit when the next one starts (a widget aborts its fetch), so
  the next one carries everything changed so far (two filters picked in a
  row, a sort then a page). A search term typed but not yet sent (the
  400 ms debounce) goes with any other change, and its debounce is dropped.
  Text typed while a visit is on its way stays when that visit's answer
  arrives, and is searched after the pause. Text typed (not yet applied)
  in a text, number or date filter stays too: an answer rebuilds only the
  filters whose value it changes. "Clear all" and a filter's
  `resetOnChange` drop the typed text of the filters they clear. The base goes back to
  `data.meta` when the answer arrives or the visit fails.
- **Answers.** The partial page with `props.data` and `props.errors`. A
  422 whose body has errors (`filter.status`, `filter.created.from`) shows
  the messages above the table and keeps the rows; `props.errors` of the
  page are shown the same way (a 303 back). 401/419 call
  `onSessionExpired`.
- **`errors` on partial reloads (D33).** A server SHOULD send `errors`
  (`{}` when empty) in every answer, partial reloads included; the error
  area above the table shows only what the latest answer carried, and an
  absent `errors` counts as `{}`. The client cannot tell absence apart
  after Inertia 3.11 has merged the answer: a partial answer is merged
  into the current props (`{...current, ...answer}`), so a left-out
  `errors` keeps the old object, and `preserveEqualProps` then swaps every
  prop that deep-equals the current one for the current object, so a bag
  the server sends again unchanged (the same `filter.x` message for
  another invalid value) is that old object too. The renderer therefore
  decides on the raw answer: while a table page is mounted it registers an
  Inertia visit response interceptor (`interceptors.onVisitResponse` of
  `@inertiajs/core`), which runs before the merge, and adds `errors: {}`
  to an answer of a partial reload (`only`, `except` or `reset`) of the
  same page component whose `props` have no `errors` key. Its own visits,
  a host's `router.reload({only: ["data"]})` and polling are all covered;
  an answer that carries a bag (even `{}`, even one equal to the bag
  on the page) is left as it is and shown. Without that, the old bag would
  stay in the page props and in the history entry (`replace: true` writes
  the merged page), and Inertia, which looks at the merged bag after the
  swap, would call `onError` instead of `onSuccess` and fire a global
  `error` event for a request that had no errors; with it, all three see
  `{}`. A host that asks for `preserveErrors: true` on such a reload still
  keeps its old bag (Inertia applies that after the merge). This is why
  `@inertiajs/core` is a peer dependency (it must resolve to the copy
  the app's `@inertiajs/vue3` depends on): the interceptor must be registered
  with the router instance the app uses. An Inertia error
  page (403, 500, ...) is rendered by Inertia. Any other failure or a
  network error keeps the rows and shows `ui.state.error` with a retry that
  repeats the same visit. A visit URL that fails the check is not sent.
- **Empty.** `ui.state.empty` without a query, `ui.state.no_results` when
  a search or filter narrows the rows.
- **Async filters** (`async_select`) load their choices when opened:
  `GET {endpoint}/options/{name}?search=&limit=25`, plain JSON with
  `X-Xitekit: 1`, `redirect: "error"`. The answer must be exactly
  `{items, hasMore, cursor?}` with a label and a string, integer or boolean
  value per item, or the whole answer is refused. The option search is cut
  at 255 code points. A failed load shows `ui.state.error` in the menu and
  loads again the next time the menu opens. `option.disabled` choices
  (declared or loaded) are shown but cannot be picked.
- **Encoding.** A value that cannot be percent-encoded (a lone UTF-16
  surrogate) refuses the whole URL: nothing is sent.

## Table commands (§2.3, decided for R1.4a)

`table.buttons.global` and `table.buttons.row` (`command.schema.json`) on
table pages and dashboard table widgets (`src/table/commands.ts`,
`src/table/useTableCommands.ts`).

- **What is rendered.** Global `link` commands with an `href`, and global
  `action` commands (D39), sit in the table toolbar. An `actions` column shows, per row, the row commands that
  row lists in `buttons` (in schema order; a row without `buttons` shows
  none); the column is left out when no row command can be shown. A row
  whose key is not a spec key gets no command, so no URL or body is built
  from it. A command is rendered only when it is valid against
  `command.schema.json` for its scope; otherwise it is not rendered at all:
  a key the schema does not define (`additionalProperties: false`, for
  example an old-style `action: {method, confirm}` or a `global` flag, so
  a confirmation nested there is never skipped), `fields`,
  `backgroundOnly` or `realtime` on a row or global command (bulk only), a
  global link without `href`, or a key, scope, kind, title, `icon`,
  `description`, `color`, `class`, `target`, `href`, `modal`, `size` or
  `confirm` that breaks its definition (on any kind). It is also hidden
  when the table's `can` sets its key to `false` (a UI hint; the server
  decides; D43: one `can.<key>` hides that key in every scope). Keys are
  unique within a scope (D39): a row `archive` and a global `archive` are
  both shown; a repeated key within one scope keeps its first command.
  `confirm: ""` still asks (D43).
  A `kind: "modal"` command opens its form in a dialog (D59, see "Spec
  0.5.0-alpha.1 and 0.5.0-alpha.2" below). Not rendered here: bulk
  commands (`table.actions` belong to the selection, see
  "Selection, bulk commands, reorder and reveal" below).
- **Links.** A row `link` goes to the row's `links[key]`, else the command
  `href`; both must be a `localHref`. A row link that is present but
  refused drops the command (it never falls back to the generic `href`).
  Same-tab links are Inertia visits (Nuxt UI's `ULink` with
  `router: 'inertia'`); `target: "_blank"` is a plain `<a target="_blank"
  rel="noopener noreferrer">`.
- **Links with `confirm`** (row or toolbar; `confirm` is allowed on every
  kind and "shown before a command runs"). Such a link is rendered as a
  button, not an anchor, so a middle click or "open in new tab" cannot
  skip the confirmation. The click opens the same dialog as an action;
  cancel, Escape or a click outside goes nowhere. The confirm button then
  follows the link it was rendered with (the row's `links[key]`, else the
  command `href`, checked again): `router.visit(href)`, or
  `window.open(href, '_blank', 'noopener,noreferrer')` for
  `target: "_blank"`. A link whose `confirm` breaks the schema is not
  rendered, like an action (it never navigates unconfirmed).
- **Actions on a page table are Inertia visits.** A row or global `action` shows its `confirm` first
  (title, message and labels as escaped text; without its own texts
  `ui.confirm.title`, `ui.action.confirm`, `ui.action.cancel`; a `danger`
  confirm has an error-colored button). Cancel, Escape or a click outside
  sends nothing. Then:

  ```ts
  router.post(endpoint + '/buttons/' + encodeURIComponent(key), { rowKey, return: page.url }, { preserveScroll: true })
  ```

  The target is a D25 computed target (`buttonTarget`: a spec `endpoint`, a
  command key of the spec pattern, the result a `localHref`), checked again
  right before the request; the body is `{rowKey, return}` for a row
  action (`buttonRequest`, the row key as the server sent it, number or
  string) and `{return}` for a global action (`globalButtonRequest`, D39).
  `return` is the current page URL, sent only when it is a `localHref`:
  the server uses it as the `Location` of its 303 when its path is the
  table page's, so the user lands on the table as they left it (filters,
  sort, page; D40). A refusal the user must read (422, 409, 429) comes
  back the same way, with the message in `props.errors` under the command
  key; the table's error area shows it and a short error toast says the
  action did not run.
  Why an Inertia visit and not plain JSON: the canonical answer is the same
  as for page forms (D20, D22): a **303** back to the table page with the
  flash toast in `xk.notify`, so the page props, the rows included, reload
  with the server's state and the toast comes through the normal flash
  path. Inertia sends its own CSRF handling (`X-XSRF-TOKEN` from the
  cookie) and `X-Inertia`, so D24's `X-Xitekit` is not needed for it. The
  visit keeps scroll and component state (`router.post` defaults to
  `preserveState: true`), and the table follows the new `data` prop.
- **One at a time, in the whole app.** Inertia cancels a sync visit when
  another starts, and there is one router per app. So while an action is
  on its way, every command of every table is disabled (the page table
  and every dashboard widget share one lock, provided by
  `createXitekit().install`); only the table that runs it shows the
  spinner. While a command of a table waits for its confirmation, that
  table's commands are disabled too. A double click therefore sends once,
  and no command, in this table or another widget, can cancel the action.
  Other visits are not blocked: a table control change (search, sort,
  filters, pagination of a page table), a menu link or a form save during
  the action still starts its own visit. The client then stops waiting
  for the action's answer (no toast; the lock is released), although the
  server may already have run it.
- **Failures** never pretend success and keep the table usable (the rows
  stay, the commands are enabled again): 403 (`ui.state.forbidden`), 404
  (`ui.state.not_found`), 409 (`ui.state.conflict`), 422 (the messages of a
  plain 422 body, or of `props.errors` after a 303 back; on a table page
  those also show above the table, like any `props.errors`), 5xx, 400 and
  network errors (`ui.state.error`) show an error toast. An Inertia error
  page (`X-Inertia` with a 4xx/5xx status) is **not** rendered for an
  action: the table stays and the toast says why. 401 and 419 show the
  toast and call `onSessionExpired`.
- **Tolerated JSON answer.** A backend that answers the visit with plain
  JSON (no `X-Inertia`) and a 2xx: an empty body (204) reloads the page
  props; a spec `buttonResponse` (`{redirect?, notify?}`, no other key)
  shows its toasts (well-formed ones, each id once) and follows `redirect`
  when it is a `localHref`, else reloads the page props. Any other 2xx
  body (an HTML login page, extra keys) is an error toast. New backends
  should answer the canonical 303.
- **Widgets.** Row links and commands work in dashboard table widgets
  whatever their `features` say (D14) and use the widget table's own
  `endpoint`. Their actions are plain-JSON calls (`postJson`: `X-Xitekit:
  1`, no `return`, no redirect followed by `fetch`), never Inertia visits,
  so an action never leaves the dashboard (D40). The answer is a
  `buttonResponse` (or 204, read as `{}`): its toasts are shown, its
  `redirect` followed when it is a `localHref`; otherwise a lazy widget
  loads its rows again with the query on screen and an embedded widget
  reloads the dashboard page (`router.reload()`: the whole page props, a
  partial reload would carry no widget). 401/419, 403, 404, 409, 422 (its
  messages), 429 (its `{message}`, D50) and 5xx are error toasts; the
  rows stay. D40 allows widget actions to run in parallel; the renderer
  still runs one action at a time in the whole app (see "One at a time").
- **Redirects the server chooses.** The 303 of the canonical answer is
  followed by the browser's XHR, like a page form save; a `409` with
  `X-Inertia-Location` is a full-page visit. Both are the backend's own
  answers and are not checked by the renderer (the same trust as for page
  forms); only a `redirect` in a JSON `buttonResponse` is checked.
- **`meta.ignored`** (Q13). A notice above the table (not an alert: no
  `role="alert"`) lists each parameter the server dropped, as
  `param` or `param=value` (cut to 120 characters, at most 20 entries),
  with `ui.table.ignored.<reason>`. The spec dictionaries have no such keys
  yet: the renderer ships them in its own dictionary (`en`, `uk`; other
  locales fall back to English) below the spec dictionaries, the app's
  messages and `xk.i18n`. Closing the notice hides that list; another list
  shows it again.

## Selection, bulk commands, reorder and reveal (§3, §6a.5, §8.3, D34)

Plain-JSON calls the table makes itself (`src/table/protocol.ts`,
`useSelection.ts`, `useBulkRun.ts`, `useReorder.ts`, `useReveal.ts`), on
table pages and dashboard table widgets. Each is a `fetch` with
`credentials: "same-origin"`, `redirect: "error"` (no redirect is
followed), `Accept: application/json`, `Content-Type: application/json`,
`X-Xitekit: 1` (D24) and, when the `XSRF-TOKEN` cookie exists, its value as
`X-XSRF-TOKEN` (Laravel's CSRF convention; a backend with another scheme
needs a same-origin cookie of that name or its own exemption for these
JSON routes). They are not Inertia visits: no `X-Inertia`, and the answer
never replaces the page. Every target is a D25 computed target, checked as
a whole (`localHref`) before anything is sent; a refused target sends
nothing and shows an error toast.

| Call | Request | Accepted answer |
| --- | --- | --- |
| Selection | `POST {endpoint}/selection` `{op: "add"\|"remove", keys}` (spec keys, 1–1000) or `{op: "all"\|"clear"\|"toggleShowSelected"}` | 2xx `selection.schema.json` (`{count, showSelected, state?}`) |
| Bulk run | `POST {endpoint}/actions/{key}` `{fields, background, state?}` | 2xx `runStarted` (`{runId, progress?}`) |
| Run progress | `GET {endpoint}/actions/runs/{runId}` | 200 `runProgress` |
| Reorder | `POST {endpoint}/reorder` `{op: "up"\|"down", key}` or `{op: "order", keys}` | any 2xx (204 in the spec) |
| Reveal | `POST {endpoint}/reveal` `{key, column}` | 2xx `{value}` (scalar, money or phone) |

- **Who shows what.** Selection and bulk commands: a table with
  `selectable: true` on a page, or in a widget with `features.selection:
  true` (D14). Reorder: a table page with `sortableRows: true`. Reveal:
  every masked cell (`masked: true` on the cell) of a column with
  `masked` and `revealable: true`, pages and widgets alike. A
  `ReadonlyTable` has none of them.
- **Selection state is the server's.** The count and `showSelected` come
  from the latest selection answer, then from `meta.selection` of each new
  page of rows. Nothing changes on screen before the answer; a failure
  leaves everything as it was. The answer has no key list, so which rows
  show a tick is remembered by the renderer from its own calls (the keys it
  added, or after `all` the keys it removed) and forgotten when the count
  is 0. The `state` token of the latest selection answer is sent back
  unchanged with a bulk run. After `toggleShowSelected` the rows load again:
  a page table with `router.reload({only: ["data"]})`, a lazy widget with
  its plain `GET`, an embedded widget with `router.reload()`.
- **Bulk runs.** Enabled with a non-empty selection. `confirm` first when
  the command has one; `fields` in a dialog rendered by the form field
  registry (a command with a field type nothing renders is not shown). The
  body is `{fields, background}` (`background: true` for
  `backgroundOnly`) plus the locked `state`. A 2xx `runStarted` with
  finished progress ends at once; otherwise the run is polled about every
  second, at most 600 times, and polling stops when the table unmounts.
  When it ends (finished, the cap, a failed poll) the rows load again; a
  finished run shows `ui.table.run_done` (with `ui.table.run_failed` when
  rows failed). A 422 with field errors keeps the dialog open with them.
  The start call holds the app-wide command lock (one at a time, like a
  row action); polling does not, but a table runs one bulk command at a
  time.
- **Reorder.** Move up / move down buttons (keyboard) and native HTML5
  drag and drop on the handle. The move is shown at once and rolled back on
  any failure; the rows load again after every call, so the order on screen
  is the server's. A move past the edge of the page is sent without the
  optimistic step. Enabled only while the rows are in the default order:
  no search, no filter, `sort` empty or `sort.default`, and not "show
  selected only" (the server swaps neighbours in the order column among
  all rows the actor sees, not among the rows shown). The call holds the
  command lock.
- **Reveal.** No value is in the DOM, in text or attributes, before a 2xx
  answer whose body is exactly `{value}` with a value of the spec shape; a
  money value is shown in the locale's currency format, a phone as its
  E.164 number, others like an unmasked cell. The hide button drops the
  value; new rows drop every revealed value. 403, 404, 422, 429, 5xx, a
  network error or a broken body keep the mask and show an error toast.
- **Failures** of all of them: 401/419 call `onSessionExpired`, 403
  `ui.state.forbidden`, 404 `ui.state.not_found`, 409
  `ui.state.conflict`, 422 its messages, 429 its `{message}` (nothing is
  retried or followed), anything else `ui.state.error`.

## Auth layout (D18)

A form whose `preset` starts with `auth.` renders in the `auth` layout,
whatever `xk.layout.kind` says: a centered card with the brand, the locale
switcher and the theme toggle, no menu, no topbar (topbar items a server
sends anyway are ignored), no user menu. The server must send
`layout.kind: "auth"` for these pages; a page without a layout falls back
to `auth`. Another kind (`app`, `guest`) is an invalid payload: the preset
still wins (owner decision, fails safe), and development builds of the host
(`import.meta.env.DEV`) log one `console.warn` naming the preset and the
kind the server sent. `profile.*` presets render in the
layout the server sends (`app`).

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
2. **Version header (D30).** `X-Inertia-Version` from the client is
   compared with the asset version on every Inertia `GET` (full visits and
   partial reloads); a mismatch answers `409` with `X-Inertia-Location` (the
   requested URL) and no page, and the client does a full page load. Inertia
   handles that answer before any visit callback, so the renderer's
   `onHttpException` hooks (table visits, saves) never see it and never
   show it as a failure or a save conflict (`tests/asset-version.test.ts`).
   Plain-JSON calls (`X-Xitekit: 1`) are not Inertia visits: they send no
   `X-Inertia-Version` and are not checked. An empty version means
   unversioned; note that Inertia 3.11 sends no header at all when the page
   `version` is `""`, so a backend must treat a missing header as a match
   when it has no versioned build. The mock host's version is `dev`; a
   missing or other version answers 409.
3. **Partial reloads.** `X-Inertia-Partial-Component` with
   `X-Inertia-Partial-Data` / `X-Inertia-Partial-Except` returns only the
   requested props (`only: ["data"]` for tables, D16), shared props included
   or excluded as Inertia specifies, and `errors` always present (D33,
   `page/valid/partial-data-with-errors.json`).
4. **Shared props.** `props.xk` is present on every page, filtered per actor,
   and validates against `shared-props.schema.json` (`i18n`, `locale` required;
   `menu`, `layout`, `page`, `notify`, `locales`, `user` optional). Flash
   toasts arrive once in `xk.notify[]` with server ids.
5. **Errors bag.** After a failed Inertia form visit, `props.errors` uses the
   dotted keys of `validation-error.schema.json` (`name`, `name.uk`,
   `items.0.name`), relative to `values` (see above), one message string
   per key (D23). Error bags (`errorBag` option) are not used by xitekit
   yet.
6. **Redirects.** `303` after `POST`/`PUT`/`PATCH`/`DELETE` (the canonical
   save answer above), `409` + `X-Inertia-Location` for external redirects,
   and the behaviour of plain JSON answers (auth `response`, 422 body) on an
   `X-Inertia` request: the client handles them in `onHttpException`, so the
   backend must not wrap them in a page object.
7. **`X-Xitekit` (D24).** A plain request under `/_xk/` without
   `X-Xitekit: 1` answers 400 before routing; an Inertia visit
   (`X-Inertia: true`, page form submits included) does not need it.
8. **Status codes of error pages.** A 404/403/500 rendered as the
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
- a rate-limited login (D26, after three `wrong-password` attempts for one
  email) answers an Inertia visit with the `303` back and the message in
  `props.errors.email`, a JSON client with `429`, `Retry-After` and
  `{message}`;
- the plain-JSON answers (422 / 429 / 200) go to a client without
  `X-Inertia: true` (a JSON client, D22); the renderer's Inertia visits get
  them only when asked for: `?protocol=json` on the save URL or the form
  page, or the header `X-Xk-Protocol: json`. Do not copy that switch as the
  default.

## Spec 0.3.0-alpha.2 (D35–D53)

What the renderer does for the decisions of 0.3.0-alpha.2 that constrain it.

- **D35, boolean filters.** The control offers the three states: any (the
  control cleared), yes (`1`) and no (`0`). No two-state switch is used.
- **D36, D37, filter defaults and blank values.** A filter whose schema has
  a `default` that `meta.filters` does not report (the user cleared it, or
  the server dropped an invalid value, D48) is kept as *cleared*
  (`TableQuery.cleared`), and every later request of the table sends its
  blank form: `filter[x]=` (scalar), `filter[x][]=` (list),
  `filter[x][from]=&filter[x][to]=` (range), until the user picks a value
  or resets (a visit of the page without parameters restores every
  default). "Clear all" and `resetOnChange` clear filters with a default
  the same way. A filter without a `default` is simply left out.
- **D38, D53.** The applied state in `meta.filters` is read typed
  (`true`/`false`, option values with their type); `"1"`/`"0"` are still
  read.
- **D39, D40, actions.** See "Table commands" above.
- **D42, `perPage`.** A table without `perPageOptions` shows no size
  control and never sends `perPage`; a page size the table does not offer
  is never sent either.
- **D43, commands.** Already conservative: invalid commands are dropped
  whole, row links win over `href` and a refused row link drops the
  command for that row, a `link` with `confirm` is a button. New: a global
  `action` is rendered, and `confirm: ""` asks.
- **D44, the `meta.ignored` notice** uses the spec dictionary keys
  `ui.table.ignored.*` (every shipped locale); the renderer's
  own copies of those keys are gone. Lines stay escaped text.
- **D45, `select` values.** A `multiple` select always sends a list (`[]`
  for nothing, also when the value it got was `null` or absent); a single
  value outside the options is kept and sent back until the user picks;
  options are compared by exact JSON value; `attrs` follow D63 since
  0.5.0-alpha.6 (below).
- **D48, invalid filters on Inertia visits.** The page (or the partial
  props) arrives with `props.errors` and without the invalid filter; the
  error area above the table shows the messages and the rows stay. A raw
  422 from an older server is still shown the same way.
- **D50, rate limits on plain-JSON calls.** `getJson` and `postJson` read
  a 429's `{message}` and `Retry-After`. A lazy widget shows the message
  in its error state (the user may retry); filter and field options show
  it in the menu and are not asked again before `Retry-After`; the locale
  switch, selection, bulk runs, reorder, reveal and widget actions show it
  in an error toast. Nothing is retried by itself, and a `Location` on a
  429 is never followed. No countdown (a MAY).
- **D51, forms.** A blank `label` counts as none. `ui.password.current`
  labels only the password input named `current_password` (not
  `currentPassword`, and not a `currentPassword: true` field of another
  name), and that input always gets `autocomplete="current-password"`.
  Repeated input names already fail closed (D28).
- **D53, the error area.** Already decided on the raw answer before
  Inertia's merge (`interceptAbsentErrors`).

## Spec 0.4.0-alpha.0 and 0.5.0-alpha.0 (D54–D57)

- **D54, detail pages.** `kind: "detail"` renders with `DetailRenderer`:
  props `schema`, `xk`, `errors` (no `data`). `back` and `breadcrumbs` at
  the top level feed the layout, as on a form page. Each item's `value` is
  a table cell and goes through `cellView` with a column made from the
  cell (`badge` with `color`, `media` with `media`, else `text`; `format`
  comes from the cell). A masked value shows its mask and a reveal button:
  `POST {endpoint}/reveal` `{key: model.key, column: name}`, plain JSON,
  the value kept in memory only until hidden, the record changes or the
  page unmounts; any failure keeps the mask and shows an error toast.
  Commands: `scope: "global"` `link` (a `localHref`) and `action` (confirm
  first, then `router.post(endpoint + "/buttons/" + key, {return})`, the
  303 lands back on the page). A refusal comes back in `props.errors`
  under the command key and shows above the sections. `row` and `bulk`
  commands are not shown; a `modal` command edits `model.key` (D59).
  Widgets use the dashboard grid and rules. Two items with the same `name`
  (the reveal column) or a missing `sections` list show `ui.state.error`
  and no value.
- **D55, stat value types.** `text` (1–120 characters), `date` (a real
  calendar date), `datetime` (a UTC instant with second precision and
  `Z`), `badge` (`{text, color?}`, a color token) and `link` (`{label,
  href}`, `localHref` only, no card `href`). `null` shows
  `ui.dashboard.no_value`. A `delta` next to a `valueType` or a value that
  breaks its encoding shows a dash and nothing of the value.
- **D56, lazy stats.** One `GET {url}` per mount (and per click on retry),
  `X-Xitekit: 1`, no redirect followed; the URL must be a `widgetUrl`, or
  nothing is requested. The answer must be exactly `{valueType?, value,
  delta?}`, with the widget's own `valueType`. 403 and 404 show
  `ui.state.forbidden` and `ui.state.not_found` without retry; 401/419
  call `onSessionExpired`; 429 shows its `{message}` and a retry that
  does nothing before `Retry-After`; anything else shows `ui.state.error`
  with a retry. No timer, focus or visibility reload. The money scale
  (S4) is a server-side rule and is not re-checked: money is formatted
  with the CLDR scale.
- **D57, integer keys.** Keys are already checked with `isSafeKey`
  (`Number.isSafeInteger` for numbers), so a row with an integer key above
  2^53−1 never gets a command, reveal or selection; table data with such a
  row shows the error state. String keys are sent back as strings.

## Spec 0.5.0-alpha.1 and 0.5.0-alpha.2 (D58, D59)

- **D58, dependency values.** An `async_select` with `dependsOn` sends
  `values[<name>]=…` for each name (lists as `values[<name>][]=…`, booleans
  `1`/`0`, `null` and absent empty, objects not sent), with literal
  brackets, and drops options loaded for other values. The renderer
  already sent this since VUE-5 (XIT-090).
- **D59, modal commands.** A `kind: "modal"` command (table row or
  toolbar, widget table, detail page) opens `ModalCommandDialog`:
  - load: `GET {formRef.endpoint}`, or `/_xk/form/` +
    `encodeURIComponent(form)` without one, plain JSON with
    `X-Xitekit: 1`, `key` (row key, or `model.key` on a detail page; none
    in a toolbar, which creates) and `fill[<name>]` in the D58 encoding
    (`$q` is the table's search text). The answer must be a bare form with
    unique input names (D28) and a `model` exactly when a key was sent
    (with that key); anything else, 403, 404, 429 and 5xx show
    `ui.state.*` in the dialog and no form. 401/419 call
    `onSessionExpired`.
  - presentation: `formRef.mode` overrides the form's `modal.mode`; `page`
    shows as a modal.
  - save: the form's JSON protocol (`POST {endpoint}` or `PUT
    {endpoint}/{key}`, `saveRequest` with `updatedAt` from the loaded
    `model`), never an Inertia visit. A 422 and a 409 keep the dialog
    open (a 409 offers to load the form again); a 429 shows its message.
  - after a save the dialog closes, `message` is a success toast, then a
    `redirect` (a `localHref`) is visited, or the origin is refreshed: a
    page table with `router.reload({only: ["data"]})`, a lazy widget with
    a new `GET` of its rows, an embedded widget and a detail page with
    `router.reload()`. Closing without a save refreshes nothing.
  - while the dialog is open the table's other commands are disabled.

## Spec 0.5.0-alpha.3 (D60)

- **`tags` and `text_list`** are built in. The value is read as a string
  array (missing, `null` or anything else is `[]`; items that are not
  strings are dropped) and always sent as one.
- `tags`: a multiple input menu over `suggestions` (plus the labels the
  value already has). A typed label is offered as a new item unless
  `allowCreate` is `false`. Every change is trimmed (Unicode White_Space),
  empty and control-character items and those over 255 code points are
  dropped, duplicates are dropped (the first wins), and with `allowCreate:
  false` only suggestions (or labels already in the value) are kept. A
  change that would grow the value past `maxItems` (at most 1000) is
  refused.
- `text_list`: one input per item (at most 255 characters), with remove and
  add (`addLabel`, else `ui.form.add_item`) until `maxItems` (at most 1000).
  Items are sent as edited; the server trims and drops empty items.
- Errors: `<name>` on the field; `<name>.<index>` (index as sent) under the
  item for `text_list`, and on the field prefixed with the label for
  `tags`. Neither goes to the form alert.

## Spec 0.5.0-alpha.4 and 0.5.0-alpha.5 (D61, D62)

- **D61, `nullable` filters.** The renderer reads no meaning from a
  filter's `nullable` and never adds a "not set" choice: a select shows
  only the valid `options` the server declares (a "not set" option is one of
  them, handled by the server's custom scope), and a blank parameter stays
  "not applied" (D37). Boolean filters keep their any / yes / no choices
  (D35).
- **D62, default widget span.** A widget without `span`, on a dashboard or
  a detail page, covers `ceil(cols / 4)` columns when it is a stat and the
  full row otherwise (`cols` is `grid.cols`, 12 by default). Widgets flow
  in order and wrap; narrow screens use one column.

## Spec 0.5.0-alpha.6 (D63)

- **D63, `attrs` on `select` and `async_select`.** Bound on the menu's
  trigger button only (the element that holds focus while the menu is
  closed), never on the popup, its search box or the options
  (`selectAttrs`). Allowed: `aria-*` other than the combobox state, the
  accessible name and id references (`aria-expanded`, `aria-controls`,
  `aria-label`, `aria-describedby`, ... as D63 lists them), `data-*` other
  than `data-xk` / `data-xk-*` (the renderer's hooks), `data-reka-*`,
  `data-slot`, `data-state`, `data-disabled`, `data-placeholder` and
  `data-highlighted` (the trigger's own Nuxt UI and reka-ui state), and a string
  `title`. Names are bound lowercase, numbers and booleans as their JSON
  text. Everything else (`role`, `tabindex`, `inputmode`, ...) is ignored,
  and attributes the renderer sets itself win. A masked field binds none.

## Spec 0.5.0-alpha.7 (D64)

- **D64, `delta.label`.** The comparison period of a stat delta (embedded
  or in a lazy answer) is shown as escaped text inside the delta badge,
  after the change, so the delta reads once as direction, change, period
  ("Increase 12.5% vs last month"). It is never a tooltip or `title`, and
  it wraps instead of being cut. A label that breaks D64 (empty, blank,
  over 60 code points, a control character or line break) is invalid: an
  embedded stat shows no delta, as for any invalid delta, and a lazy answer
  with one shows the widget's error state, as for any invalid answer.

## Spec 0.5.0-alpha.8 to 0.5.0-alpha.10 (D65, D66, D67)

- **D65, layout without `shared.xk.layout`.** A page renders in `guest`,
  an `auth.*` preset form in `auth`; a layout with an unknown `kind`
  counts as absent. `app` is never inferred from `user`, `menu` or the page
  kind. The layout follows the `xk` of the last full visit: a partial
  reload carries no `xk`, and Inertia keeps the one the page had.
- **D66, locked state tokens.** `state` (selection, bulk run) and `locked`
  (form) are opaque: the latest one received is sent back unchanged, only to
  that table's or form's own endpoints, and lives only in component state
  and the Inertia page object (never storage, cookies, URLs or logs). A
  refused request is never resent without the token or with an older one.
  A bulk run refused with `422` under the command key shows its message:
  in the fields dialog for a command with fields, else as an error toast,
  and the rows are loaded again so `meta.selection` brings a new `state`.
  A modal save refused with `422` under a key that is no field's (not a
  field name, `name.*` or `name_confirmation`, shown or hidden) keeps the
  modal open with the message in the form alert and a reload button, as
  for a `409`; a page form shows it in the form alert (the 303 of D20).
  `expiresAt` is not acted on.
- **D67, `model.version`.** A form whose `model` has `version` sends it
  unchanged in the save request next to `updatedAt`; after a `200` the
  `version` (and `updatedAt`) of `saveResponse.model` is sent with the next
  save; when that answer brings no `version`, the form does not save again
  (the conflict warning asks for a reload). A `409` never feeds its lock
  into a retry: a modal offers a reload of the form, and the lock of the
  conflict answer is ignored. A `saveResponse.model.version` that breaks
  `lockVersion` makes the answer invalid (not saved); a loaded modal form
  with one is not shown, and a page form with one never saves.

## Spec 0.6.0-alpha.0 (D68, breaking)

- **Numbers.** Figures are safe integers or canonical decimal strings, and
  the renderer does not turn a decimal string into a binary float. Number
  inputs (fields with `inputType: "number"`, `number` and `number_range`
  filters) are text inputs with `inputmode="decimal"`, because Nuxt UI
  parses `type="number"` with `parseFloat`; the typed text is brought to
  canonical form by string operations (`"1.50"` is `"1.5"`, `"1e5"` is
  `100000`). A field sends a safe integer as a JSON number and a fraction or
  a larger integer as a string (`numberInputValue`); a filter sends the
  canonical text, or what was typed when it is not a number. Revealed money
  is formatted from its amount string; a revealed number must be a safe
  integer.
  Numeric cells format safe integers and decimal strings; a fractional or
  unsafe JSON number is shown as sent, unformatted. Numbers in `attrs` and
  in `meta.filters` values are taken only as safe integers. Text field
  `min` / `max` / `step` are bound as given (strings included).
- **Display links.** Breadcrumbs, back links, the brand `href` and the stat
  card `href` must be `localHref`: anything else is dropped (plain text, no
  link). A menu item links outside only with `external: true`, then as a
  plain `get` anchor (another `method` drops the link); without it the
  `href` must be a `localHref` (`#`, `?query`, `mailto:` are not links), and
  its `method` is not used: menu items always navigate with a `GET`.
  Cell links, media and the brand logo keep the display-link rule.
- **`errors` on partial reloads.** Servers now always send it. The D33
  handling of an absent `errors` stays, as tolerance for older servers.
- **Unique names.** A form whose input names repeat still fails closed
  (D28, D51).
- **Reorder.** An `order` request carries at most 500 keys
  (`MAX_REORDER_KEYS`); a page larger than that is not reordered.
