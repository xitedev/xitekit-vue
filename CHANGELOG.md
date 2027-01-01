# Changelog

## [Unreleased]

## [1.10.0] - 2027-01-01

Pinned to xitekit-spec 1.13.0 (`58d3733`, D254–D256).

### Added

- Active sign-ins in the profile (D254, XIT-601): a page form with `preset: "profile.sessions"` lists where the actor is signed in (device icon, browser and system, address and place, relative times with the exact one on hover and focus, "This browser" on the current one), with "Sign out" on every other sign-in and "Sign out everywhere else". Both ask first in one dialog that names what ends and holds the password or code field. A state the renderer cannot trust shows an error and no buttons. `XitekitSessionSettings` shows the same block on an application's own profile page. New in `src/datetime.ts`: `formatRelative`.
- Remembered browsers (D255, XIT-604): a sign-in of `profile.sessions` with `rememberedUntil` shows "Remembered until …".
- Confirmation of a new browser (D256, XIT-607): the page `auth.browser` with one wide code field (digits or letters, emptied after every attempt), the "Trust this device" box as the server sent it, and "Send a new code", which waits 60 seconds after the page opened and after each answer, empties the field and says politely that a new code is on its way if one could be sent. An attempt that is over (`409`) reloads the page. A form of this preset with another field, endpoint or mode shows the invalid-form error; its `title` and `description` are not shown.
- One-time code inputs on every page (phone codes, two-factor, re-authentication) carry the marks that session-replay tools skip (XIT-607).

## [1.9.0] - 2026-12-31

Pinned to xitekit-spec 1.12.0 (`530ae86`, D253).

### Added

- Password confirmation before a protected call (D253, XIT-598). On a page with `xk.passwordConfirmation`, a call the user started (a modal form's load and save, generate, a plain command, a bulk run, a reorder, a reveal, an upload, an export, the profile settings actions and saved views) that answers `423` with `X-Xitekit-Confirm: password` opens the renderer's own dialog (dictionary texts, the actor's name, one `current-password` input). Calls refused together wait on one dialog and each is sent again once after the `204` of `POST /_xk/auth/confirm-password`; cancel or a page visit ends them with their `423`; `422` shows `auth.confirm.failed`, `429` keeps submit off until `Retry-After`, `401`/`419` hand over to session expiry. Background calls never prompt. The `auth.confirm` page gets its title, text (`auth.confirm.body`) and submit from the dictionaries. The exported `getJson` takes `prompt: true` (`GetJsonOptions.prompt`).

## [1.8.0] - 2026-12-27

Pinned to xitekit-spec main after 1.10.0 (`52af8cf`, D251, D252).

### Added

- A formatting locale and numeric dates (D252, XIT-593): `xk.datetime.locale` formats every date, time and instant (cells, stats, detail and activity values, chart axes and tooltips, notification and account times, the formatted line under date and time inputs, date filter chips, month names inside a pattern) apart from the interface language, and `dateStyle: "numeric"` shows `26.12.2026, 15:04` in `uk` (`26/12/2026` in `en-GB`, `12/26/2026` in `en-US`; month numbers on chart axes). Numbers, money and texts keep `xk.locale`. A locale the engine has no data for falls back to `xk.locale`. New exports in `src/datetime.ts`: `formatInstant`, `dateLocale`, `dateOptions`, `timeOptions`. Date filter chips now show formatted days (also under D88, where they showed ISO). Native date and time inputs (form fields, date filters) still take their segment order from the browser, which no page can change; with `locale` or `numeric` sent, the line under a date field shows the value as the app formats it.

### Fixed

- The link command stand-in (`i-lucide-arrow-right`) flips in RTL (`rtl:[&_svg]:-scale-x-100`), the same way wizard Next/Back do (XIT-588). Server-sent command icons stay as sent.

### Changed

- One or two commands on a phone are icon buttons (XIT-588): on a record page and a table toolbar, below `sm`, the label is dropped (the title stays the accessible name), and a command the server sent without an icon gets a stand-in (`i-lucide-arrow-right` for links, `i-lucide-zap` otherwise), as row commands already did. Wide screens are unchanged.
- Commands fold on phones (XIT-587): below the `sm` breakpoint a record page, a table page's toolbar or a table row with more than two commands shows one "More actions" menu (a borderless ellipsis like Back; titles and icons inside) instead of a row of buttons that wraps and stretches the page; two or fewer stay icon buttons, wider screens are unchanged. Actions and confirmed links still go through the runner's confirmation. The Back button is the arrow alone on phones (no label rendered; the name stays in `aria-label`). New `usePhoneScreen()` (`src/screen.ts`) follows the breakpoint after mount, so SSR markup is the wide one.
- Repin xitekit-spec 1.10.0 (XIT-584). D250 (own change-log events, notes, named logs) needs nothing of the renderer: the `log` filter is an ordinary table filter and an own event's `changes` block arrives as `updated`. The vendored dictionaries gain `ui.changes.filter.log` ("Log" / «Журнал»).

## [1.7.1] - 2026-12-21

Pinned to xitekit-spec 1.9.0, as 1.7.0.

### Fixed

- The release workflow's `Pack` step now expects `docs.json` in the tarball, so the 1.7.0 contents ship as 1.7.1 (the `v1.7.0` release run failed on that check and 1.7.0 never reached npm). No renderer change.

## [1.7.0] - 2026-12-21

Pinned to xitekit-spec 1.9.0 (`952394d`, D248, D249, additive; XIT-566, XIT-574).

### Added

- The `changes` detail block (D249, XIT-574): the fields one change-log entry changed, drawn as the event badge and a field / before / after table (no before column for `created`, no after column for `deleted`); a masked item shows `ui.changes.masked` in its value cells, an empty value `ui.changes.empty`, and a block with no items shows `ui.changes.empty` under the badge. Values are display text, rendered as text and cut at 1000 code points. A block with an unknown event, more than 200 items, a malformed item (a value that is not a string or `null`) or a repeated name is left out; a masked item never shows a value, whatever else it carries. Exported as `XitekitChangesBlock` with the types `DetailChangeView` and `ChangeEvent` (`src/detail/ChangesBlock.vue`, `src/detail/model.ts`). The change log list and entry pages are ordinary table and detail pages and need nothing else; the dictionary keys `ui.changes.*` come with the spec.

- Docs index for the development MCP server (D248, XIT-566). `npm run build` writes `docs.json` at the package root: every page under `docs/` except the maintainers' notes (`backlog`, `ci`, `release`) as a `docsIndex` with `source: "renderer"`, ids `renderer/<path>`, split into sections as the spec's `devDocsPage` vectors say (`scripts/lib/dev-docs.mjs`, `scripts/build-docs.mjs`). `package.json` carries the spec version as `"xitekit": { "spec": "<pinned version>" }`. A backend's `xitekit:mcp` server reads both from the installed package: `search-docs` and `read-doc` cover the renderer's docs, and `doctor` reports `spec.version-mismatch` when the versions differ. `check:spec` checks that `xitekit.spec` equals `spec.lock`, `check:pack` that `docs.json` ships with the package version; `prepublishOnly` rebuilds it. No renderer change.

### Fixed

- `scripts/check-peer-range.sh` works again with peers newer than the lockfile (XIT-561). Since `@inertiajs/core` 3.12.0 the `npm install --no-save` of the newest peers left the exact pins in `package.json` and `playground/vue-mock/package.json` behind, so npm kept the old copies beside the new ones and `npm ls` failed (`ELSPROBLEMS`, two `@inertiajs/core` versions). The script now resolves the newest version in each peer range, rewrites those pins in its scratch copy (root and workspaces; reka-ui, which no manifest lists, goes into the root devDependencies) and installs from them. It checks that reka-ui is the version the newest `@nuxt/ui` depends on and that `@nuxt/ui` is the chosen version, and prints the `npm ls` problems instead of ending the run silently.

## [1.6.0] - 2026-12-19

Pinned to xitekit-spec 1.7.0 (`9018021`, D245–D247, additive; XIT-559).

### Table export and saved views: D245, D246 (XIT-559)

- **Export (D245).** A table page whose schema carries `export` gets an Export button with an icon in its toolbar: one button for one format, a CSV / Excel (XLSX) menu for two. The file is fetched with `fetch` (`getFile`: same-origin with credentials, `X-Xitekit: 1`, `redirect: "error"`, `cache: "no-store"`), never opened as a plain link, with the table's current query minus `page` and `perPage`. Only a `200` of the requested media type is saved, under the `Content-Disposition` name (`filename*` first; path separators, reserved characters, controls and bidi/format characters removed, at most 120 code points, the extension forced to the format), through a revoked object URL. A `422` shows its messages (`too_many`), a `429` its message, `403` and `401`/`419` the usual toasts and session hook. Without `export` there is no control at all (`src/table/tableExport.ts`, `src/table/useTableExport.ts`, `src/table/TableExportButton.vue`).
- **Saved views (D246).** A table page whose schema carries `views` gets a Views menu next to the search: the actor's views (`GET {endpoint}/views` each time it opens, `no-store`), apply, save the current state (name and "open by default"), rename, mark or unmark as default, delete with a confirmation. Applying turns the view's state into the table's usual request on page 1, so the server checks every pair and the D44 notice shows dropped ones; a save sends the current query pairs without `page` (masked and hidden columns are never in them) and shows the pairs the server dropped in a toast. Name errors stay in the dialog; a `404` (a view gone) is the not-found toast; the save button is off at `max`. The default view (`views.defaultState`) is applied once with the usual replace visit when the URL the page opened with holds no table key. Nothing goes to web storage; names are escaped text (`src/table/views.ts`, `src/table/TableViewsMenu.vue`).
- `postJson` takes `method: "DELETE"` (sent without a body) and `getJson`/`postJson` a `cache` option.
- D247 is server-only (NULLS last, the key tie-breaker, `foldAccents`).
- Playground: `/table/full` offers export (CSV with the formula guard, a placeholder XLSX, `maxRows` 50 so the unfiltered export shows the `422`, every 5th export a `429`) and views (in memory, live `defaultState`).
- Not built in: widget views (D246 allows them for lazy widgets with `features.history`; the rs server offers page tables only) and an "export selected" choice (`selection=1`, no dictionary key yet).

- Unscoped npm alias `xitekit` lives in `stub/` and is published from `release.yml` (`publish-stub`) when its version is bumped and is not already on npm (XIT-546).

## [1.5.0] - 2026-12-13

Pinned to xitekit-spec 1.6.0 (`b098b06`, D244, additive; XIT-550).

### Idle-session warning: D244 (XIT-550)

- With `xk.session` `{idleSeconds, warnSeconds}` and a signed-in user, the app layout watches the idle session. Before warning it asks the server (`GET /_xk/session`, passive) for the time left, so activity in another tab or the server's own clock decides; the warning opens only when the answer is within `warnSeconds` (default 120). The warning is an `alertdialog` with the countdown, focus on "Stay signed in", Escape meaning stay, and a click outside doing nothing; a polite live region announces it at the start, at 60 s and at 10 s. "Stay signed in" posts `POST /_xk/session` (the only call that extends the session) and checks again a few seconds later; "Sign out" signs out. A `401`, `419` or `remaining: 0` goes to the session-expiry path; a `404` stops the watch; a `429` waits for `Retry-After`. Inertia visits restart the count; the notifications poll does not (`src/layouts/idleSession.ts`, `src/layouts/parts/SessionTimeout.vue`).
- `createXitekit({ endpoints: { session } })` moves the status and keep-alive calls (same-origin only).

### Docs

- Docs (XIT-545): `docs/compatibility.md` gains a table of the xitekit packages by spec version and the version policy, says xitekit-php is in development (no longer "deferred") and notes that the tag `v1.2.0` has no GitHub Release.

## [1.4.0] - 2026-12-13

Pinned to xitekit-spec 1.5.0 (`8e54b0c`, D241–D243, additive; XIT-525). XIT-515 is a server and case-runner rule.

- Resolve patches (XIT-516): a patch is refused when a phone value without `nonGeographic` carries `country: null` inside a group or repeater (D114, before only at the top level), or when a `file` or `media_gallery` value keeps an `{id}` that is none of the field's `existing` (D69 item 7).

### MCP consent and access pages: D241–D243 (XIT-523)

- `auth.consent`: the page where a signed-in actor approves an AI agent's MCP connection, in the auth layout. It shows the agent's name, host and a verified or unverified badge (never verified with a loopback redirect), the account, the host the answer goes to in large type, a loopback warning, the "started it yourself" line, a level radio (`read`, `write`, `full`; a level above the cap disabled) with the lifetime, and the re-authentication field only while the chosen level needs it. Allow and Deny post `{values, request, decision, level}` as plain JSON to the form's endpoint under `/_xk/auth/` (values only with an approval that needs them). The `{redirect}` answer is opened with `location.replace` only when it is `https` on the default port or loopback `http`, without userinfo or fragment, on exactly the shown host; anything else goes nowhere. A `409` shows `auth.consent.expired` and reloads. A state with an unknown key, a Unicode or malformed host, a short request id, a disallowed `requested` level or a re-authenticating level without its field shows an error and no buttons (`src/form/consent.ts`, `src/form/ConsentPage.vue`).
- `profile.mcp`: "How to connect" with the server address, personal tokens and connected apps with level badges, dates and one button per offered action; Create token and Change access dialogs (name, level with its description, lifetime within `limits.maxDays`; the re-authentication field inside the dialog for a create or a raise only); Revoke asks first. A secret from a create or a raise shows once in the secret dialog with `auth.profile.mcp.secret_once` (`.secret_rotated` after a raise), from component memory only, and the page reloads after it closes; an answer that does not match its call (a secret with a lower level, another id or prefix) is not shown. `403`, `404` and `409` reload. At `maxLevel: "none"` only Revoke; without the re-authentication field no create and no raise. A state with a secret, a long prefix, an unknown action or key, a duplicate id or a non-`https` address shows an error (`src/form/mcp.ts`, `src/form/McpSettings.vue`).
- `SecretDialog` takes an optional `notice` in place of `ui.secret.notice`. One-time `code` inputs on both new presets are cleared after every call.
- D243 (the MCP server security profile) is server-only.

### Profile blocks for custom pages (XIT-517)

- `XitekitMcpSettings`, `XitekitTwoFactorSettings` and `XitekitSocialSettings` are exported: one `profile.mcp`, `profile.twofactor` or `profile.social` block (prop `form`, the server's form unchanged; optional `errors`) for an application's own profile page. The block renders and posts exactly as on a xitekit page, so the server keeps every guard. A form of another preset, or not a page form, fails closed: an error alert (`data-xk-reason="preset-mismatch"`) and nothing that submits (`src/form/ProfilePresetBlock.vue`).

### Docs

- The README is a short entry point (what it is, install, quick start, links). Usage moved to `docs/guide/` (installation, rendering, auth pages, app chrome, icons, realtime), the security model to `docs/security.md`, the gradient and motion options to `docs/theme.md`, the compatibility table to `docs/compatibility.md` (now listing 1.2.2 and 1.3.0), and the scripts, playground and spec sync to `CONTRIBUTING.md`. `docs/README.md` indexes every doc. No code change.
- `docs/inertia-compat.md` is the current Inertia protocol reference: the stale "pending" status, the alpha version labels and the obsolete run plan are gone; the expectations themselves are unchanged.
- `npm run check:agents` also keeps `README.md` within 100 lines and checks the relative links of the human docs.

## [1.3.0] - 2026-12-13

Pinned to xitekit-spec 1.4.0 (`7dfabfd`, D172–D240). D229–D240 are access cases and server duties (CSRF on submits, phone sign-up, the password change, `Range` on signed media); no renderer change. D189–D214 and D216–D227 changed only the case DSL; D215 adds `providers` on `auth.login`, the `profile.social` preset and `socialResponse`; D228 adds the `flow` detail block and the `waterfall` chart kind (all additive).

### Flow detail block and waterfall chart: D228 (XIT-492)

- `flow` block: the graph is laid out by the renderer itself (ranks by the longest path from a node with no incoming edge, edges closing a cycle left out of the ranking; `direction` `right` with lanes as rows or `down` with lanes as columns; nodes of one rank and lane stacked in the order sent), drawn as positioned boxes over an inline SVG of curved, arrowed edges with their labels, with no third-party origin, worker, inline script or `eval`. The graph scrolls inside its box (`height` `sm`, `md`, `lg`); there is no pan or zoom. Every node is focusable: a node with `href` is a link (an Inertia visit), one with `drawer` a button that opens a side panel of its rows (Escape or Close returns focus to the node; one panel at a time, closed on navigation or when the graph changes), any other one is focusable to be read. `state` shows as a labelled badge with an icon (`ui.flow.state.*`) and a border style; a removed node or edge stays, struck through and dashed. The list view (`ui.flow.show_list` / `ui.flow.show_graph`) shows nodes in the order sent, grouped by lane in the order of `lanes`, each with its badges, state, values and outgoing edges (target title, label, state). Node ids appear only as data attributes and inside ids prefixed with the block id. A block that breaks a rule of D228 (unknown key, duplicate node or lane, a lane missing or unsent, an edge to itself, to an unknown node or repeated, over 1000 drawer rows, a non-local `href`, `href` with `drawer`, an unknown `state`) is not drawn (`src/detail/flow.ts`, `src/detail/FlowBlock.vue`).
- `waterfall` chart kind: one series of changes, at most 100 labels, no gaps; `totals` (only on a waterfall) ascending label indexes whose value must equal the sum of the changes before it, compared exactly with decimal arithmetic (`sumFigures`); a lazy answer that breaks a rule shows the error state. Drawn as stacked bars with transparent bases on each side of zero, so a step that crosses zero still runs from its start to its end; increases (success color), decreases (error color) and totals (the series color or primary, with a hatched fill) also differ by a signed direct label; no legend; the tooltip shows the change and the running sum (`ui.chart.total`). The table view lists each label with its value, totals marked `(Total)` (`src/chart/model.ts`, `src/chart/options.ts`, `src/chart/ChartWidget.vue`).
- D216–D227 are access cases on the server (media `Range`, child scopes, CSRF on submits). No renderer change.

### Sign-in through an external identity provider: D215 (XIT-405)

- `auth.login` `providers`: one button per provider below the form, after an "or" divider, each a plain link with a full document load and `rel="nofollow"` (never an Inertia visit). Built-in inline SVG marks for `google` and `telegram`, a built-in icon or a generic sign-in mark for other ids; no remote image or third-party script. A provider whose `href` is not a `localHref` without query or fragment outside `/_xk/` is left out, as is a malformed or duplicate entry; at most 8 show. A server `icon` is used only when it is in the built-in set (never fetched from the Iconify API on the sign-in page) (`src/form/social.ts`, `src/form/AuthProviders.vue`, `src/form/ProviderMark.vue`).
- `profile.social`: "Connected accounts", one row per provider with its status, the account's display text and connection date, and one button per offered action; an action that contradicts the status is not shown. Connect and Disconnect post the re-authentication values and `provider` as plain JSON with `X-Xitekit: 1` to `{endpoint}/link|unlink` under `/_xk/profile/`; Disconnect asks first. A `redirect` answer (a `localHref` checked like `href`) is opened with a full document load; `status: "unlinked"` reloads the page; anything else, an absolute redirect or a key beside the known one included, is followed nowhere; a `403` or `409` (the offered actions changed) reloads the page. An `account` that looks like a subject id, a URL or a token is not shown. The buttons stay busy while the page is left or reloaded. Passwords and a re-authentication `code` are cleared after every call; a `422` shows under the field, a `429` counts down (`src/form/SocialSettings.vue`).
- D189–D214 are access cases and server duties; the renderer already reads the D198 and D206 cell values (percent in percent units, wall-clock time, enum `text` before `v`). No change.

### Spec 1.2.0, 1.3.0: D172–D188 (XIT-401)

- D172–D180, D184, D186–D188 are access cases on the server (remember-device binding, two-factor lock and `Retry-After`, sign-in head and robots, media `no-store`, child handles, created secrets, `include=`). The renderer sends no `include` and reads no `included`, and already handles a `429` with `Retry-After` and a refused sign-in under `email`. No renderer change.
- D181–D183 (detail `fields` and `meta` items as cells with `format`; header `status` and `meta`): the renderer already formats `v` by `cell.format` in the display locale (date, datetime, number) and shows `formatted` for money and phone; now pinned by tests, with an empty `{v: null}` and a masked item.
- D185 (no header status over a masked column): a badge has no masked form, so a `status` carrying any key besides `text` and `color` (`masked` above all) is left out instead of shown as text (`src/detail/model.ts`).

## [1.2.2] - 2026-12-11

Same spec pin (1.1.0, `83eedf3`). Additive; `navigationItems` takes an optional fourth argument. Tags `v1.2.0` and `v1.2.1` were never published: their trees did not carry the version in `src/version.ts` and `package.json`, and tags cannot be deleted, so the release is 1.2.2. The tag `v1.2.0` has no GitHub Release (its release run and that of `v1.2.1` failed); 1.2.2 has one.

### Nested menu groups (XIT-390)

- The sidebar menu shows its hierarchy: group titles are semibold and brighter than links, links below the first level are lighter, a nested group's chevron is smaller and its children sit on their own guide line (under the group's icon, or under its title without one), so a group inside a group no longer reads as one more link. On the open tree only the current page's link keeps the tinted pill; the groups on its trail are tinted and keep the highlight bar on each guide line; in the collapsed rail an active group's icon is tinted (`src/layouts/chrome.ts`).
- A menu icon Iconify cannot load (no registered set has it, the API is unreachable or refused by the CSP) is swapped for a generic one, a folder for a group and a dashed circle for a link, instead of an empty icon-sized box that pushed a top-level title to where a nested one sits (`src/layouts/menuIcons.ts`). `navigationItems` takes the missing names as an optional fourth argument.
- The playground menu has groups three levels deep and a group with an unknown icon.

## [1.1.0] - 2026-12-09

Pinned to xitekit-spec `1.1.0` (`83eedf3`). Additive; no API removed or changed.

### Spec 1.1.0: D168–D171 (XIT-353)

- D168 (signed-out page visit answers a bare `302` to sign-in): Inertia's XHR follows the redirect and renders the sign-in page; a full page load is the browser's. No renderer change.
- D169 (`Origin: null` is foreign; a cookieless `/_xk/` call answers a bare `401`): every plain-JSON `401`/`419` already goes to `onSessionExpired` (D161), whatever the body. No renderer change.
- D170 (`props.xk.notifications.channel` equals the authorized channel): the bell subscribes to exactly the channel the page names (the `private-` prefix goes to the realtime client's private-channel call) and to nothing it computes itself. No renderer change.
- D171 (a signed URL lives at most 15 minutes) and D134 item 1 ("a renderer that needs the file again reloads the payload that carries it"): a read-only media image that fails to load (detail media block, media detail values, table media cells) now asks the owner of its payload for fresh URLs: a lazy table widget refetches its own rows in the background (only a `ready` answer replaces them; an error keeps the rows on screen), anything else is one `router.reload()` of the current page (an async visit, so it never cancels one the user started). A burst of failing images shares one refresh, and the same payload is refreshed at most once every 5 minutes (`MEDIA_REFRESH_INTERVAL_MS`), only a refresh that started counts, so a page left open keeps working and a file that is really gone costs at most one refresh per interval, never a loop. Form file fields do not refresh, so nothing reloads under a form being edited. A file link or full-size image opened in a new tab after its URL expired still shows the server's `404`; a refresh of the page fixes it (`src/mediaRefresh.ts`, `tests/media-refresh.test.ts`, which also pins a bare `401` with no body for D169).

## [1.0.1] - 2026-12-09

No renderer change; same spec pin (1.0.0, `996c87f`).

- Published only through npm trusted publishing (OIDC) with provenance: `release.yml` no longer reads an npm token (1.0.0 was published once with a temporary token, before a trusted publisher could be set) (XIT-325).
- CI jobs run in a digest-pinned container (XIT-320); the release docs no longer suggest "prevent self-review" for the owner-approved `npm` environment (XIT-323).

## [1.0.0] - 2026-12-09

The first stable release of `@xitedev/xitekit`, pinned to xitekit-spec `1.0.0` (`996c87f`). The package has its own semver, separate from the spec's; the README compatibility table maps them.

### Spec 1.0.0

- Pinned to xitekit-spec `996c87f` (1.0.0). Against 0.8.0-alpha.24 only the spec version, the schema `$id`s and one case description changed; no renderer change.

### Spec 0.8.0-alpha.24: the frozen 1.0 security set, D144–D167 (XIT-314)

- Pinned to xitekit-spec `5789bc6` (0.8.0-alpha.24). D144 to D167 are access cases, runner rules and server duties; the notifications `page` rule (D156) and the `401` body (D161) change no renderer code.
- `createXitekit({ cspNonce })`: the theme's `<style data-xk-theme>` carries the document's CSP nonce (D163 draws a fresh nonce per document), set before the element is connected. It covers that element only: Nuxt UI's own `<style>` and `style` attributes still need the host's `style-src` (docs/theme.md).
- Checked against D161 and D162: every plain-JSON `401`/`419` goes to `onSessionExpired` (live validation now too; it only stopped before); an expired activity or palette cursor, answered like a forged one, ends the list without an error (new tests); sign-out follows the host's `303` and the sign-in page's `clearHistory`.

### Spec 0.8.0-alpha.5: D142, D143 (XIT-311)

- Pinned to xitekit-spec `88b6fa4` (0.8.0-alpha.5). D142 (nested form fields scope) and D143 (signed media served by stream or a short `302` to a storage temporary URL) are access cases and server duties; the renderer changes nothing.
- A static test keeps media loads redirect-safe: no `crossorigin` and no canvas `drawImage`, `Image` or `Audio` reads in `src` (a storage temporary URL allows no CORS reads).

### Release workflow and spec 0.8.0-alpha.3 (XIT-310)

- `.github/workflows/release.yml`: publishes `@xitedev/xitekit` on a pushed `v[0-9]*` tag (or by hand on a tag) from a GitHub-hosted runner: checks, build and `npm pack` in a job without `id-token`, then a job (Node 24, bundled npm 11) that only publishes that tarball with `--provenance --access public` with npm trusted publishing (OIDC) and `NPM_TOKEN` only as the first-release fallback; package `version` must equal the tag. Nothing is tagged or published; `private: true` still blocks a publish (`docs/ci.md`, `docs/release.md`).
- Pinned to xitekit-spec `e1421d7` (0.8.0-alpha.3). D141 (`include=` scope case) changes case schemas only.

### Spec 0.8.0-alpha.2 and the reka-ui peer range (XIT-305)

- Pinned to xitekit-spec `40e5962` (0.8.0-alpha.2). D139 (case DSL frozen at version 1) and D140 (search engine scope case) change only case schemas; nothing in the renderer.
- The `reka-ui` peer is now `^2.11.0` instead of exactly `2.11.0`, so a newer `@nuxt/ui` that depends on a newer reka-ui 2.x raises no peer conflict. The range alone does not prevent a second copy: hosts leave `reka-ui` out of their own dependencies (or pin it to exactly the version their `@nuxt/ui` depends on), as the README now says. `scripts/check-peer-range.sh` tests the newest in-range `@nuxt/ui` with the reka-ui it depends on, and still fails on a second copy.
- `repository.url` uses the `git+https` form that `npm publish` would otherwise normalize.

### Spec 0.8.0-alpha.0: D137 amendment (XIT-298)

- **Breaking (spec):** pinned to xitekit-spec `b441e5b` (0.8.0-alpha.0). `notifications.settings.channel` may no longer name a run channel (`private-xk.run.`) or an encrypted channel (`private-encrypted-`).
- `notificationsChannel` refuses both with exact, case-sensitive prefix tests; the bell does not subscribe and only polls, so a server still sending such a name gets no realtime updates. Every invalid `settings` fixture with a channel is refused in `tests/realtime.test.ts`.

### Spec 0.7.0-alpha.35: D136–D138 (XIT-295)

- Pinned to xitekit-spec `a6752ff` (0.7.0-alpha.35). D136 (widget reorder), D137 (notifications channel) and D138 (remember-device cookie) are access cases and server duties.
- Renderer hardening (not a D137 duty; the schema allows any private name): `notificationsChannel` refuses a `settings.channel` in the run namespace (`private-xk.run.`, reserved for runs by D82 item 2), so the inbox never listens on a run channel; the bell then only polls. Spec question raised: exclude the namespace in the schema pattern.
- The remember-device box (D76 item 5, D138) shows and can be `true` only while the code input is the one shown: in recovery mode and on a challenge without a `code` field it is hidden and sent `false`, and a tick does not survive a round-trip through recovery mode.
- Tests: the bell leaves its channel on another user, an actor change (`forgetActor`) and a sign-out, and never subscribes to a run channel.

### Spec 0.7.0-alpha.31: SEC-3 renderer duties, reviewed uk catalog (XIT-293)

- Pinned to xitekit-spec `24f21a1` (0.7.0-alpha.31). D135 pins session cookies, history clearing and `no-store` on secret answers for servers; the vendored `uk` catalog carries the reviewed texts (XIT-277), among them `ui.action.leave` «Залишити сторінку» and `ui.state.unsaved_changes`.
- Actor change (docs/security.md §7): `createXitekit` installs `listenForActor`. A page the server sends for another signed-in user (a guest signing in and a sign-out included), or with `clearHistory: true`, makes the renderer forget the previous actor before the page renders (`forgetActor`: recent palette pages, shown toast ids and the toasts on screen, the phone-code trail, inbox polls, chart and stat refreshes, realtime subscriptions). A save message shown right before its redirect is carried through the page answer of the visit it announces and nothing else (`carryToasts`, bound with that visit's `onBeforeUpdate`), so a sign-in or impersonation message stays; a sign-out drops every toast. A full page load with `clearHistory` forgets what storage kept (toast ids claimed by that load stay); back or forward into the app after a full load starts the count there. A visit that keeps the page component (`preserveState`) mounts the shell and the kind afresh, so no form value, revealed value or open dialog carries over. Inertia clears its history on that page itself. Sign-out from the user menu uses the same `forgetActor`.
- The one-time secret dialog (§5) is kept out of more session-replay and monitoring tools (Sentry, Datadog, Clarity, FullStory, OpenReplay) and now has its own tests: text only, copied only to the clipboard, closes only through its button (not Escape or a click outside), no copy in storage, history, the URL, the DOM after closing or the console, a redirect followed only after closing, and a save whose answer was lost is never resent.

### Lazy stats on the shared live-widget transport (XIT-280)

- `StatWidget` now uses `useLiveWidget` (as list and progress widgets do) instead of its own copy of the D56/D110 load and refresh loop. One difference: a stat whose shown value stops fitting after a locale change keeps refreshing (it used to stop), and the next answer is read in the new locale. `useLiveWidget` gains `refreshed` and an optional `deps` getter. Internal helper `readStatResponse` in `src/dashboard/lazy.ts` (not exported from the package); `loadStatWidget` keeps its signature and results.

### Spec 0.7.0-alpha.29: SEC-2 and SEC-3 cases (XIT-278)

- Pinned to xitekit-spec `2c432e7` (0.7.0-alpha.29). D128 to D134 are access cases and server duties; the renderer changes nothing. The vendored `en` and `uk` catalogs gain `form.validation.upload_invalid` (D128), shown under the file field like any `422`.
- Tests: a refused upload token shows the catalog message under the field, never the token (DOM, storage, URL, console), and a new upload replaces it; the child-form parent handle (D131) has no copy in the URL, web storage, history (beyond the page props as the server sent them), the DOM or the console.

### Ukrainian texts reviewed (XIT-272)

- Self-review of the renderer's `uk` texts against the spec dictionary: one term per idea (rows are "вибрані", a page is "оновлена"), the session-expired text no longer says "we" signed out, the pagination label no longer equals the palette's "Pages", upload progress no longer equals "Loading…", retry buttons read alike, one apostrophe (`'`, as in the spec). Owner's answers applied: «Номер запиту: {reference}», «Кратно {step}», «Текст» for the markdown source tab, «Підкреслення»/«Закреслення», upload = «завантажити».

### Error pages hide generic server messages (XIT-274)

- A `message` that only repeats the page (an HTTP reason phrase such as "Not Found" on any status, a framework's stock 4xx text in en or uk, or the page's own title, description or document title) is not shown, and neither is a framework text that carries internals (unsupported method with its route, "No query results for model", unknown route). Compared after Unicode normalisation, case folding without the runtime locale, apostrophe folding and trailing punctuation.

### Publishing preparation (XIT-271)

- Nothing is published. `package.json` gains `keywords`, `homepage`, `bugs`, `exports["./package.json"]`, `publishConfig` (`access: public`, `provenance: true`) and a `prepublishOnly` gate (lint, typecheck, full unit suite, spec, licence, scrub and pack checks); `private: true` and `0.0.0` stay until the owner decides the name and numbering.
- `npm run check:pack` (in `check-all.sh` and CI): the tarball holds exactly the built `dist/`, licence, notices, README and `package.json`; the bundle imports only declared peers and dependencies; the types name no repository path.
- README "Install" (npm, once released) with a compatibility table; `docs/release.md`: owner decisions, release steps in order, provenance plan and a publish workflow sketch for a GitHub-hosted runner (not added).

### Spec 0.7.0-alpha.19: error page props (XIT-270)

- Pinned to xitekit-spec `c1f7984` (0.7.0-alpha.19). D127 names the `XitekitError` props; the page already read them one by one and fails safe on each: a status outside 400–599 shows as 500 (status 0 stays the renderer's own offline page), `retryAfter` counts down only on 429 and 503 (no longer on 500, 502 or 504), a `reference` off the pattern is not shown, and a missing or empty `message` changes nothing and a message over 300 characters shows its start. Sign in on 401 and 419 goes to `errorPages.loginUrl`, else to `onSessionExpired` (D127 item 4). Unknown props are never rendered. The spec's `errorProps` and `errorPage` fixtures run against the page.
- The right-to-left test also accepts a button's icon flip (`rtl:[&_svg]:-scale-x-100`), which the wizard and error page buttons use.
- D124 (search engines) needs nothing here: matching is the server's. D126 is case-only.

### Head survives a server head marked for Inertia (XIT-268)

- `listenToHead` removes `data-inertia` from `title[data-xk-default]` and `meta[data-xk-head]` before Inertia mounts. Inertia v3's head manager removes every `data-inertia` element no `<Head>` renders, so a server that marked the renderer's title that way lost it right after it was set. Do not also pass these tags to Inertia's `serverHead`.

### Designed error pages and an offline page (XIT-265)

- `XitekitError` pages are drawn by the renderer now (Nuxt UI's `UError` is gone): the brand where the auth pages show it, the locale and theme controls, an icon, the status code in the accent gradient, a title and a short description per status (en, uk), and clear actions: Go back (only with history), Back to home (the brand `href`, else `/`), Sign in (401, 419), Try again (429, 5xx, offline) and Reload (409). Light and dark mode, phones stack the buttons.
- Statuses: 401, 403, 404, 405, 409, 419 (session expired), 429, 500, 502/504 (service not responding), 503 (maintenance), other 4xx and 5xx; status 0 is the renderer's offline page.
- Optional page props: `retryAfter` (whole seconds 1–86400; "Try again in N s" counts down on wall time before the retry is enabled, on 429 and 5xx) and `reference` (an opaque support reference, `[A-Za-z0-9][A-Za-z0-9._:-]{0,63}`, shown with a copy button). `message` is shown only on client errors a person can act on (400-range except 401 and 419), cleaned to one line of at most 300 characters; never on 5xx. No other prop reaches the DOM.
- Offline: a whole-page GET visit that gets no answer at all shows the offline page at the URL asked for (`router.push`, keeping the brand and locale of the page before), and reloads by itself when the browser is back online. Saves, commands, partial reloads and prefetches keep their own handling. `createXitekit({ errorPages: { offline: false } })` turns it off.
- `createXitekit({ errorPages: { loginUrl } })`: where "Sign in" goes on 401 and 419 pages (a same-origin path); without it the page reloads and the server answers with its login page. Error pages are always `noindex`.
- The document title stays the spec dictionary's short status text (D125), so it matches what a server renders first.

### Gradient primary from stops (XIT-259)

- `theme.primaryStops` (2 to 5 hex colours, e.g. `['#7c3aed', '#a855f7', '#ec4899']`) and `primaryStopsDark`: the gradient (135deg) paints every solid primary surface as before (primary buttons, badges, active nav and tab bars, selected states, progress bars, switches, checked boxes, the auth brand panel), and the solid `--ui-primary` for small text, form borders, focus rings, chart lines and icons becomes the middle stop, darkened in light mode and lightened in dark mode to 4.5:1 on the page and raised surfaces.. A theme with only `primaryGradient` keeps its old meaning (nothing derived).
- Contrast is computed, not hoped for: fills get a see-through shade layer (`--xk-primary-shade`) just strong enough for the foreground to reach 4.5:1 across the whole gradient, also on hover; the solid primary also passes on its own 10 % tints; and accent headings and borders use the stops moved to 3:1 on the page (`--xk-accent-gradient`), in light and dark mode, over the theme's own background when it sets one.
- New classes for apps and the renderer: `xk-accent-text` (gradient heading text via `background-clip: text`; large text only; the auth page title uses it) and `xk-accent-border` (a masked pseudo-element, so rounded corners stay rounded; pair it with `border border-primary` for the solid fallback). Both fall back to system colours under forced colours, and do nothing without a gradient theme.
- The auth brand panel no longer sets the gradient inline: the theme's surface rule paints it, with the shade.

### Spec 0.7.0-alpha.9: groups, repeaters, wizard forms (XIT-261)

- Pinned to xitekit-spec `4493bff` (0.7.0-alpha.9). D120 (`include=`) needs nothing here: `included` is ignored like any unknown key.
- D121 `group` fields: a fieldset with a legend; the value is an object, children render under dotted names (`address.street`) so server errors at dotted paths land on the child input. Up to depth 3 and 50 children, allowlisted child types only, no secrets, masks, generators or `dependsOn` inside.
- D122 `repeater` fields: rows in a list with add, remove and (with `sortable`) move up and down, bounded by `min` and `max` (at most 100); every change is announced in a polite live region (`ui.form.item_added`, `item_removed`, `item_moved`) and focus follows the row. No repeater inside a repeater; an editable repeater takes no readonly, disabled or invisible child.
- D123 wizard forms (`steps`): one step at a time with `ui.form.step_progress`, Back and Next (`ui.form.step_back`, `step_next`); Next runs the step's client rules (D84), the live `validate` call (D70) where it is on, and the browser's own input checks; one save from the last step. After a refused save (or a page that arrives with errors) the first step with an error opens; typing never moves the wizard. A read-only wizard can still step through. A step without a visible input is skipped. Modal forms step through the same way.
- A form that breaks any of these rules, or a value of the wrong shape, shows the error state with no input (`nested-fields` or `steps`). Bulk commands with a `group` or `repeater` field are dropped.

### Spec 0.7.0-alpha.7: list and progress widgets, unknown keys (XIT-257)

- Pinned to xitekit-spec `f876593` (0.7.0-alpha.7).
- D119: `list` widgets (up to 50 rows: label, second line, a value under the stat rules, icon, same-origin link; `[]` shows `ui.dashboard.list_empty`) and `progress` widgets (one bar, `role="progressbar"` with `aria-valuemin`/`max`/`now`/`valuetext`, the reading always shown as text, exact `floor(100 × value / max)` percent without `valueText`). Both are embedded or lazy and refresh with `refreshMs` like lazy stats (D110): stale marker on failed refreshes, 403/404 and 401/419 drop the data and stop. Without `span` they cover a quarter row. Detail blocks do not take them yet (D119 item 5): they show the placeholder.
- D115: payloads and JSON answers are read leniently: an object member the renderer does not know is ignored at any depth, except commands (a command or a row `confirms` entry with an unknown member is still dropped) and the plain-JSON command answer. Values such as money and phone drop unknown members, so they are never sent back.
- D115 unknown discriminators: a widget, detail block, chart kind or stat `valueType` from a later spec shows a neutral "Not supported in this version" placeholder (`ui.state.unsupported`) and nothing else from it; so does a cell of an unknown column type or format (a masked cell still shows only its mask). A form with a field type the renderer has no component for, or an unknown `inputType`, datetime `mode` or `submit.method`, shows the error state with no input and nothing that can submit (page forms, modal forms and `/resolve` patches alike). An unknown `robots` value counts as `noindex`. An unknown widget type used to show a developer warning instead.

### Docs for coding agents (XIT-163, vue part)

- `AGENTS.md` (map, commands, rules, where decisions live) and `llms.txt` at the root; `docs/agents/`: `contract-map.md` (every spec decision from D35 to its schemas, fixtures and vue files), `howto-add-field.md`, `howto-add-filter.md`, `howto-add-widget.md` (spec, rs and vue steps), `commands.md` (each command and what its failure means), `security-checklist.md`.
- `npm run check:agents` (in `scripts/check-all.sh` and CI): every path named in those documents exists, and with a spec checkout every decision has a map row.

### Accessibility checks, keyboard, right to left (XIT-240)

- `e2e/a11y.spec.ts` runs axe (`@axe-core/playwright` 4.14.1, a dev dependency; MPL-2.0 allowed for dev only by owner decision, enforced in `scripts/check-licenses.mjs`) on twelve playground screens in light and dark mode; `serious`/`critical` fail unless listed in `e2e/a11y-baseline.json` (empty).
- Fixed what it found: light-mode status colours now use shades 700/800 by default, a visible change for every host (server-rendered pages inline `themeCss()` to avoid a flip after hydration; custom status palettes need 700 and 800) (`theme.statusShades: 'stock'` restores Nuxt UI's 500), table stripes are lighter, the brand version and notification times use `text-muted`, and the user menu shows a person icon instead of initials without a picture. Three button names now include their visible text (WCAG 2.5.3): the palette button, the user menu, and the phone country select.
- A refused form save focuses the first invalid field.
- Right to left: the remaining physical classes are logical now, and back and forward arrows flip (`tests/rtl.test.ts` guards both). `e2e/keyboard.spec.ts` covers the skip link, the palette, the modal focus trap and return, focus on errors, and an RTL smoke run. `docs/a11y.md` holds the keyboard matrix.

### Theme tokens (XIT-239)

- `createXitekit({ theme })` takes `radius` (`--ui-radius`), `density` (`--spacing`), `fontSans`, `fontMono` (local family-name stacks only), `fontSizeBase`, `shadows: 'none'`, and `colors` (light) / `colorsDark` (dark) with status colours (`secondary`, `success`, `info`, `warning`, `danger`) and surface, border and text colours, next to the primary and gradient tokens. Font stacks are family names only; multi-word families are quoted by the library. Every value passes the existing style-sheet filter, and a refused value is skipped with a development warning. Motion stays with `createXitekit({ motion })` and `prefers-reduced-motion`. An unset token keeps the stock look: `themeCss({})` is still `''`. See `docs/theme.md`; the playground shows the tokens with `?theme=tokens`.

### Spec 0.7.0-alpha.3, document head (XIT-249)

- Pinned spec 0.7.0-alpha.3 (D125); `fixtures/head` is vendored.
- `createXitekit` installs an app-level Inertia listener that applies `shared.xk.head` after the first render and every full visit (push, replace, history, and visits that end with errors), on host pages too. It sets `document.title` from the D125 chain: `head.title`, the last breadcrumb, the payload title, then the dictionary title (preset title, `ui.dashboard.title`, an error page's status message). The app name is `head.appName`, else the brand title, joined by `titleTemplate` (default `{title} · {app}`) in one pass. It also adds, updates or removes only `meta[data-xk-head]` tags (description, theme-color, robots, og:*), adopting the ones the server rendered.
- `app` and `auth` pages (an `auth.*` preset always counts as `auth`) always get `noindex, nofollow` and no Open Graph. `robots: index` turns on Open Graph only on an explicit `guest` Xitekit page; anywhere else it counts as `noindex`.
- A page without `head` removes the managed tags and restores `<title data-xk-default>`. An app that never sends `head` keeps its own head.
- A `{light, dark}` theme colour becomes one tag with the active colour while the user forces a theme, at boot and on every toggle or cross-tab change.
- Invalid fields are dropped one by one (development builds warn). Titles and descriptions are cleaned like the server cleans them, never parsed as HTML.
- The error page no longer uses Inertia `<Head>`, whose title element would replace the root template's default title. Hosts that send `head` should not set titles with `<Head>` or a `title` callback either.
- New exports: `documentTitle`, `headText`, `readHead`, `listenToHead`.

### Peer dependency ranges (XIT-238)

- Peers are `^major` ranges from the tested minimum: `vue` `^3.5.47`, `@inertiajs/core` and `@inertiajs/vue3` `^3.11.0`, `@nuxt/ui` `^4.13.1`, `tailwindcss` `^4.3.5` (`@iconify/vue` stays `^5.0.5`). `reka-ui` stays exact (`2.11.0`, the version `@nuxt/ui` depends on): a second copy would split its injection contexts. Dev dependencies, the lockfile and the runtime dependencies (`echarts`, `libphonenumber-js`, `uqr`) stay exact. The lockfile tests the minimum; `scripts/check-peer-range.sh` (manual, before a release) installs the newest versions in range, fails on a duplicate `reka-ui`, `@inertiajs/core` or `vue`, and runs typecheck, vitest, the build and the licence check (and e2e with `--e2e`).

### Repository hygiene (XIT-237)

- `SECURITY.md` (supported versions, GitHub private vulnerability reporting, scope) and `CONTRIBUTING.md` (checks, Conventional Commits, no AI or co-author trailers, synthetic data). README: status alpha pre-1.0, the spec pin read from `spec.lock`, "Not built in yet" no longer lists realtime, palette server search or stat refresh, which exist.

### CI and local checks (XIT-236)

- `.github/workflows/ci.yml` runs on the self-hosted runner (`["self-hosted","linux","x64"]`, overridable with the `XK_RUNS_ON` variable) and only when started by hand (`workflow_dispatch`): no push or pull request triggers, read-only token, no persisted credentials, actions pinned by commit SHA, timeouts, no sudo. `scripts/check-all.sh` runs every check locally (with `--no-e2e`, `--tools`, `--gitleaks`, `--trailers`); `docs/ci.md` is the runbook and threat model.
- The pager's current-page pill is `data-xk="table-page-current"`; `data-xk="table-page"` is the table page root only.
- e2e: confirmations wait past the 300 ms confirm grace (D87) before confirming.

### Only en and uk ship (XIT-231)

- The renderer ships the `en` and `uk` dictionaries only (spec dictionaries, renderer dictionary, Nuxt UI strings); `ka` and `ru` are no longer vendored or built in and fall back to `en`, like any other locale. Other languages come later. An app can still bring its own: `createXitekit({ messages: { ka: {...} } })` makes `ka` a page locale again (its messages over `en`, and Georgian number and date formats); with only `xk.i18n`, a `ka` page gets the server's texts but English formats. The playground offers English and Ukrainian.

### Spec 0.7.0-alpha.2, non-geographic numbers (XIT-230)

- Pinned spec 0.7.0-alpha.2 (D114).
- **D114:** a phone field with `nonGeographic: true` (strictly `true`, and never on `auth.*` or `profile.*` forms) accepts +800, +808, +870, +878, +881, +882, +883, +888 and +979 numbers and sends them as `{number, country: null}`; they show in international form with no calling-code prefix or region of their own. Without the option they are refused as before. `parsePhone(text, region, { nonGeographic })`, `readPhone(value, { nonGeographic })` and `localNumber(number, region, { nonGeographic })`; `PhoneValue` is a union narrowed by `country`. A stored `country: null` value on a field without the option shows empty and is sent back unchanged (the server refuses it); a resolve patch that carries one for a patched phone field without the option is refused. Phone cells show such numbers in international form and link them with `tel:`; a cell whose `country` does not match its calling code (null with a geographic code, a region with a non-geographic one) gets no link. Reveals accept `{number, country: null}`, and a revealed phone now shows in international form (`+380 50 123 4567`), not raw E.164. When a resolve patch drops the option, a held `country: null` value stops showing. The number input autocompletes `tel` when it holds a full international number. Passes the new `phone/parse` vectors and the phone, field and form fixtures.

### Spec 0.7.0-alpha.1, full and partial masks (XIT-228)

- Pinned spec 0.7.0-alpha.1 (D113).
- **D113:** masks of kind `full` (`••••••••`) and `partial` (`•••• ` plus an ASCII tail) render like the `phone` mask: the masked string exactly as the server sent it, read-only, with nothing derived from it; a masked `null` shows as empty. The tighter `phone` rule (a tail only when `keep` ≥ 1 and the E.164 number has at least `keep + 7` digits) is the server's to apply; the renderer already shows `•••• ••` without a tail as sent. Tests render every output of `fixtures/mask/apply/case.json` in a cell and in text and phone fields.
- Masked `boolean`, `checkbox` and `radio` fields show their mask in a read-only input instead of a disabled control, which read as an unset value (D113 gives booleans and lists the `full` mask). Masked fields of every type show only a mask string: a raw list or number a server sends on a masked `tags`, `text_list`, `select` or `async_select` field shows as empty, not joined or stringified. A detail item's `masked` flag uses the same fail-closed check as cells.

### Spec 0.7.0-alpha.0, the breaking batch (XIT-225)

- Pinned spec 0.7.0-alpha.0 (D111 needs nothing from a renderer; D112 is breaking for servers).
- **D112 item 2:** `table.createForm` / `table.editForm` are gone from the spec; the renderer never read them, so nothing changes here.
- **D112 item 1:** secret `dependsOn` sources are never sent with an options request (`sendableDependencies`): passwords, masked and `sensitive` fields (D74), one-time codes, and `code` / `recovery_code` on both two-factor presets whatever their `autocomplete`; bulk command fields go through the same check.
- **D112 items 4, 5:** `current_password` keeps `current-password`; on `auth.twofactor`, `code` always gets `one-time-code` and `recovery_code` always `off`, whatever the server sends.
- **D112 item 6:** an `order` request names each row once by `String(key)`: `[1, "1"]` is refused before sending.
- **D112 item 8:** a lazy table widget with `history: true` and the id `filter`, `search`, `sort`, `page` or `strict` is invalid: error state, nothing fetched, nothing written to the URL.
- **D112 item 9:** a table whose cell names repeat (columns, stack children in place of the stack) is not shown (fail closed, as forms with repeated input names).
- **D112 item 10:** tag suggestions that are empty or longer than 255 characters are not offered; repeats were already dropped.
- **D112 item 3:** unlabelled preset fields keep the humanized name and the development warning; the server is the one at fault.

### Live lazy stats (XIT-222)

- Pinned spec 0.6.0-alpha.31 (D110).
- **D110:** a lazy stat with `refreshMs` (an integer from 15000 to 3600000; `refreshMs` without `url` or out of bounds makes the stat invalid, as on a chart) refreshes like a live chart: only in the `app` layout, while the page is visible (one request on return), in the page's four widget slots behind first loads. The value stays until the answer arrives; a failed refresh (429, 5xx, other 4xx, network, an answer that does not fit, another `valueType`) keeps it marked stale with `ui.dashboard.stale`, without a retry control or the 429 message, and backs off like a chart, never before `Retry-After` (also of a 503). 403/404 drop the value and stop; 401/419 drop it, stop and run session expiry. Timers stop on unmount, navigation, sign-out and a change of user. Refreshes are not announced and a refreshed value switches in place without the rise motion.
- The refresh timer of a stat and of a chart starts only after the first successful answer: a failed first load shows the error state with its retry and no timer (D110 amends D78 for charts).

### Phone accounts and the code page (XIT-223)

- Pinned spec 0.6.0-alpha.30 (D109).
- **D109:** auth forms with a `phone` field label it `auth.field.phone` (errors and throttle messages under `phone`); a phone reset request gets a message icon. New preset `auth.otp` (title `auth.otp.title`, submit `auth.otp.submit`). Code pages (`auth.otp`, an `auth.reset` with a `one-time-code` input) show one wide code input with `autocomplete="one-time-code"` and a numeric keyboard; the six-box input stays on the two-factor challenge.
- One-time code inputs on `auth.*` and `profile.*` forms, and the recovery code of the two-factor challenge, are treated like passwords: never pre-filled, cleared after every submit, never sent to live validation or resolve.
- "Send a new code" on code pages: after a 60 s courtesy wait (wall time, so it keeps counting while the user reads the message) it visits the number form (the page's `back` link, else the number form this app showed last, kept in memory); without either it is not shown. The spec has no resend endpoint, and a backend may still refuse a re-send silently. Renderer keys `ui.otp.resend`, `ui.otp.resend_in` (en, uk, ru).

### Chart value axis (XIT-212)

- Pinned spec 0.6.0-alpha.29 (D108; D101 to D107 need no change in this release).
- **D108:** the value axis of an unstacked `line` and of a `scatter` (both axes) is fitted to the data: never extended to zero for its own sake, a small margin rounded outward to a tick step, recomputed from every lazy or refreshed answer. `yScale: "zero"` keeps zero; `yMin` and `yMax` are the exact axis ends while the data lies within them and never clip it. Bars, areas and stacked lines keep zero.
- Tick labels never repeat on any value axis: the step is a multiple of `valueFormat.decimals` (the currency's own digits for money), otherwise the fewest fraction digits that keep labels apart; finer only when the precision cannot give two ticks. Compact notation only for large values and only while labels stay distinct. Tooltips and the table view are unchanged.
- The widget keys are checked as the spec says (only on unstacked line and scatter, `zero` with a positive `yMax` and no `yMin`, `yMin` below `yMax` compared exactly); a widget that breaks them shows the error state.

### Select actions as input-group addons

- The create (`+`), edit and clear buttons of `select` and `async_select` fields are attached to the menu as input-group addons: shared border, joined corners and the input's height, in light and dark themes and on mobile.

### Dashboard page commands (XIT-207)

- Pinned spec 0.6.0-alpha.21 (D100).
- **D100:** a dashboard's `buttons` (global `link` and `modal`) show in the page header like a detail page's commands. A modal opens its form without a key and reloads the dashboard after a save without `redirect`. `action` commands are dropped on dashboards.

### Activity block load more (XIT-205)

- Pinned spec 0.6.0-alpha.20 (D97, D98 need no renderer change; D99).
- **D99:** an activity block with `url` and `cursor` shows "Load more": `GET {url}?cursor=` (plain JSON, one at a time) appends older entries until the cursor is `null` or the block holds 1000. Errors keep what is loaded and offer a retry (after `Retry-After` on 429); 403/404 discard the block's entries and say why; 401/419 discard them and go to session expiry. Loaded entries are kept in memory only and dropped on the next visit.

### Record key on resolve and options, keyless modal create forms, row confirmation text (XIT-201)

- Pinned spec 0.6.0-alpha.18 (D94–D96).
- **D94:** an edit form sends `key` (its `model.key`) on `/resolve` and on its `async_select` options calls (`key=` after `cursor`, before `values[...]`); filter options never do. After a resolve refusal (403/404) or an options 403 no resolve or options call runs for that form until it loads again; an options 404 stops only that field. Nothing is retried without the key. **Backend requirement:** `resolveRequest` and the options request are closed, so the backend must be on spec 0.6.0-alpha.16 or later.
- **D95:** `formRef.keyless: true` on a global modal command loads the form without the page's key and creates (`POST {endpoint}`); a detail page reloads fully after the save. `keyless: true` on a row command or a field's `create` / `edit` ref drops it.
- **D96:** `rows[].confirms` rewords, for that row, a confirmation the command shows anyway (its `confirm` or the D87 default): the row's message, its title and labels over the command's, `danger` when either says so. An entry for an unconfirmed command is ignored. A malformed entry drops that command for the row; a malformed `confirms` drops every confirmed command of the row.

### Row reorder in lazy table widgets (XIT-177)

- Pinned spec 0.6.0-alpha.15 (D91, D92, D93).
- **D93 (behaviour change for page tables):** page tables follow the same rules: controls only in the schema's own `drag_handle` column (no handle column is added any more), only in the default order of the current data, moves only within the rows on screen with `{op: "order", keys}` (no more `up`/`down` across a page edge). The reload is a tracked partial visit; sort, filter, page and search changes made during a move wait for it; after a 403/404 the controls stay off until the next full visit; after a 429 until `Retry-After`.
- **D92:** a lazy table widget with `features.reorder: true` and a `sortableRows` table offers move up, move down and drag in its `drag_handle` column, only in the default order (else disabled with a hint). Moves send `{op: "order", keys}` of rows on screen; a failure rolls back and shows the server's message; the widget re-requests its rows after each call except 401/419 and 429. Embedded widgets never reorder.

### Column variants, relations, click to filter (XIT-187)

- Pinned spec 0.6.0-alpha.12 (D90).
- Badges take `variant` (`soft` default, `solid`, `outline`, `subtle`, `dot`) and `cell.icon`. **Visible change:** a badge without `variant` is now drawn `soft` (was Nuxt UI `subtle`, with a ring).
- Relations: single label, many as chips or text cut to `limit` with a linked "+N", counters muted at 0 and linked to the related table. Relation links are `localHref` only.
- Stack children draw without headers; `asRow` keeps them on one line; interactive and nested stack children are skipped.
- Click to filter: the value is the button (a link keeps a funnel button); `multiple` filters are replaced by the value; boolean and range filters never; a click on the applied value does nothing.
- The actions column stays pinned on wide tables when it is the last column; `bold`/`small` no longer change the header; empty cells show no prefix, suffix, icon, copy or filter button.
- **Behaviour change:** a `relation` column without `many` or `count` is a single relation and shows `cell.v`; servers that sent `items` there must add `many: true`. A counter always shows `cell.v`, not `text`.
- Component cells keep their content and offer click to filter as the funnel button.

### Page tabs, user menu, default confirmation, time zone, brand version (XIT-185)

- Pinned spec 0.6.0-alpha.11 (D85–D89).
- **D85:** `xk.page.tabs` render as a tab bar under the title and breadcrumbs in the `app` layout: links only, the current tab marked `aria-current="page"` (`active`, else the URL path), scrollable on phones.
- **D86:** `xk.userMenu` entries and dividers in the user dropdown above sign-out; when sent they replace the `createXitekit({ userMenu })` links.
- **D87:** one-click actions (row, global, detail, bulk without fields) ask first unless `confirm: false` ("Run “Archive”?", with the selected count for bulk runs). Focus starts on cancel for a danger confirmation; the confirm button ignores the second click of a double click.
- **D88:** `xk.datetime` (`timeZone`, `hourCycle`, `dateStyle`) applies to every instant shown and to `datetime` inputs with time, which edit wall time in that zone and name it; `hourCycle` also applies to `time` columns. An unknown zone falls back to the browser's zone, named in the page chrome.
- **D89:** `layout.brand.version` shows small and muted next to the brand in the `app` layout.

### Client rules and field generators (XIT-180, part 2)

#### Added

- `rulesClient` and field `rules` (D84): the union of both runs when focus leaves a field and before a save. Vocabulary `required`, `min:n`, `max:n`, `between:n,m`, `email`, `url`, `integer`, `numeric`; `min`/`max`/`between` count code points on text inputs (the value when `integer` or `numeric` is among the rules), bound the value on number and money inputs (compared exactly) and the item count on lists. Only `required` blocks the save; every other rule only shows its `form.validation.*` message and the server judges. Unknown rules, malformed parameters, hidden fields and fields not shown are ignored; a server message is never replaced by a client one.
- Palette server search (D79): with `xk.palette.search` (app layout), the palette asks `GET /_xk/palette?q=` (`createXitekit({ endpoints: { palette } })`, same-origin) 200 ms after the last keystroke once the trimmed term has `minLength` code points (default 2). One request in flight; answers for an older term, from before a visit or a user change, or breaking `paletteResponse` are dropped. Server modules show after the palette's own groups, each with "Load more" while it has a cursor (only that module grows, ids already shown are skipped). URL results are Inertia visits, event results go to `onClientEvent`. A 429 pauses the search silently until `Retry-After`, a 403 hides it until the next visit, 401/419 go to session expiry. Results are never stored.
- Realtime (D82): `createXitekit({ realtime })` takes a host client (`RealtimeClient.subscribe(channel, event, listener, onError)`, for example Laravel Echo with Reverb: `echo.private(channel).listen('.' + event, listener)`). Bulk runs with `realtime: true` listen on `xk.run.{runId}` for `xk.run.progress`, show pushed progress that moves forward, slow their poll to every 5 s and confirm `finished` with one `GET`; a refused subscription keeps polling every second. The notifications bell listens on `settings.channel` (its `private-` prefix stripped) for `xk.notifications.changed` and refetches page 1 at most once a second, polling stays. Channels are left when the run ends, on unmount, on a change of user and on sign-out.
- Field generators (D81): a text field with `generator` gets a "Generate" button inside the input that calls `POST {endpoint}/generate/{name}` with the form values minus passwords and their confirmations, masked, `sensitive`, hidden and locked values (and `key` on an edit form, `X-Xitekit-Parent` in a child form). The answer fills the input (and its confirmation) without saving; a generated password is shown. 422 errors show like a save, 429 disables the button until `Retry-After`, 401/419 go to session expiry, other failures show an error and change nothing; an answer that arrives after the user edited the field is dropped. Not on number inputs, `auth.*` presets or forms without an endpoint.

### Accessibility and form helper strings (XIT-176)

#### Added

- A "Skip to content" link first in the app, auth and guest layouts. It focuses the page heading (app) or the `<main>` (auth, guest) without touching the URL.
- A "You are offline" notice while the browser reports no network.
- Screen reader words for masked fields and cells (`ui.a11y.masked_value`) and for required editors, lists, uploads and custom fields that have no native required control (`ui.form.required`).
- A Caps Lock warning under focused password inputs (`ui.password.caps_lock`).
- Characters left (`ui.form.characters_left`), counted in UTF-16 units like the input's `maxlength`: always for textareas with `maxLength`, for text inputs (not passwords) within the last fifth.
- "Saving…" (`ui.state.saving`) in a live region while a form saves.
- "Remove sorting" (`ui.table.sort_clear`) as the next step after a chosen descending sort, unless the table default sorts that column.
- Accessible names for money amount (`ui.money.amount`) and phone number (`ui.phone.number`) inputs.

#### Changed

- The theme toggle is a switch named "Toggle theme: Dark" (checked while dark); its tooltip names the current theme (`ui.theme.light` / `ui.theme.dark`).

### Spec 0.6.0-alpha.10, chart keys and fillOnCreate (XIT-180, part 1)

#### Added

- `filter.fillOnCreate` (D80): while such a filter is applied (in `meta.filters` of the latest data answer, defaults included), every `global` `modal` command of the same table loads its form with `fill[<filter name>]` set to the applied value, replacing a `formRef.fill` entry of the same name. Ranges and `null` are not sent; row and bulk commands are never filled.

#### Changed

- Pinned spec 0.6.0-alpha.10 (D79–D84).
- Chart table view and tooltips use the dictionary keys of D83 (`ui.chart.value`, `min`, `max`, `x`, `y`, `label`) instead of untranslated words.

### Page header: Back on the right, user menu links (XIT-179)

#### Added

- `createXitekit({ userMenu })`: account links (profile, password) in the user dropdown, above Sign out. Labels are dictionary keys or text; links must be same-origin paths or `createXitekit` throws; bad icons are left out. A host fallback until the spec carries a server user menu.

#### Changed

- Column titles are quieter (medium weight, muted colour); only the sorted column stands out, and idle sort arrows are dimmed.
- The command palette opens with at most five pages (recent ones first, then the menu's first entries) and the page commands; the whole menu is searched once you type.
- The page Back button sits on the right of the page header, after the page commands ("Add new"), instead of before the breadcrumbs.
- A page form whose fields are all full width keeps a reading width (`max-w-2xl`, left-aligned); forms with column spans keep the full width.
- Only `auth.*` forms have a full-width submit button; `profile.*` forms use a normal one, on the right.

### Column format options and header icons (XIT-175)

#### Added

- Column `formatOptions` for `number`, `percent` and `money` text columns: `precision` (fraction digits, half-up), `showSign` (`+` on positive values), `hideZero` (a figure that shows as zero after rounding leaves the cell empty, without link, prefix, suffix or copy button) and `hideSymbol` (money without the currency sign, at the currency's digits). Values that are not spec decimals keep the server text. Rounding is half away from zero and a rounded zero never shows a minus. With any of these options the client formats `v` itself, so a money amount with a scale above the currency's digits is shown at the currency's digits unless `precision` says otherwise.
- `formatOptions.asLink` on `phone` and `email` columns: `tel:` and `mailto:` links, only for a possible E.164 number (the link is the parsed number) or a plain address (letters, digits, `_`, `+`, `-` and single dots in the local part, no `%`, a dotted host name, at most 254 characters), still through `safeHref`. Phone values show in the international format. A header with `titleIcon` but no title gets no icon.
- `uuid` cells in a monospace font, badge `paintOverText` as solid badges, media `innerClass` on the thumbnails (through `cssClass`), and column `titleIcon` before the header title (on the sort button for sortable columns).

### Charts and spec 0.6.0-alpha.9 (XIT-167)

#### Added

- Spec pin 0.6.0-alpha.9 (D78). `chart` widgets and detail blocks in ten kinds: line, area, bar, horizontal bar, radar, pie, donut, funnel, scatter and gauge, drawn with Apache ECharts (SVG renderer). Widgets and lazy answers are checked against the spec's rules before anything is drawn; a chart that breaks them shows the error state.
- Value formats (number, percent, money), date and time axes by `xUnit`, legends by the spec default, theme colors from the CSS variables with markers, dashes and fill patterns so series differ without color, and escaped tooltips built from text nodes.
- A table view of every chart, the empty state, and an embedded empty chart block left out of a detail page.
- Live charts (`refreshMs`): refresh while the tab is visible in the `app` layout, at most four widget requests in flight on the page, a stale marker and backoff on failures (never before `Retry-After`), stop on 401/403/404/419, navigation, sign-out and user change.
- Dependency `echarts` 6.1.0 (Apache-2.0, exact pin, external in the build).
- Exported: `XitekitChart`, `chartView`, `readChartData`, `isEmptyChart`, `showsLegend`, `compareFigures`, `loadChartWidget`, `chartOption`, `readChartTheme`, `refreshDelay`, `MAX_WIDGET_REQUESTS`.

#### Changed

- `getJson` also reads `Retry-After` on a 503.

### Two-factor authentication (XIT-172)

#### Added

- `auth.twofactor` challenge (D76): with both `code` and `recovery_code`, one input at a time and a toggle link; the hidden one is sent as `""`, and `remember_device` is hidden and sent as `false` while the recovery input shows.
- `profile.twofactor` settings (D76): status, recovery codes left (warning at 3 or fewer), one button per listed action, no generic submit. Enrollment draws the QR code locally as inline SVG, shows the setup key in groups of four and confirms the code; recovery codes are shown once in a dialog with copy and download; `disable` asks first; the page reloads after the codes dialog closes and after `disable`.
- Dependency `uqr` 0.1.3 (MIT, exact pin, external in the build like `libphonenumber-js`) for the QR code.
- `FormBody` `hidden` prop: fields kept in the values but not shown.
- One-time codes (the challenge `code` and the enrollment code) are typed into one large box per digit (`OtpInput`, Nuxt UI PinInput with `otp`: paste and one-time-code autofill fill every box); a full code submits by itself. The enrollment uses the URI's `digits` (6 or 8), the challenge 6.

### Detail blocks and spec 0.6.0-alpha.8 (XIT-170)

#### Added

- Spec pin 0.6.0-alpha.8 (D76, D77). Detail pages built from typed blocks (D77): `fields`, `stat`, `table`, `media`, `activity` and `component` on the page grid, one per row on phones, with the D62 span defaults. The header now shows the `status` badge and the `meta` values (masked meta values reveal like fields). A page with neither or both layouts, or an item name repeated across meta and fields, shows the error state.
- Media blocks: raster images as a gallery, other files as download links with their size. Activity blocks: a timeline with icons or colored dots, who and when, and "Show all" (`ui.detail.activity_all`).
- `defineRegistry({ blockComponents })` and `resolveBlockComponent` for app blocks. An unregistered name leaves the whole block out.
- Exported: `XitekitMediaBlock`, `XitekitActivityBlock`, `XitekitBlockCard`, `XitekitDetailBlocks`, `XitekitDetailValue`, `detailBody`.
- `profile.twofactor` gets a title and an icon. Its flow comes in XIT-172.

#### Changed

- Page queries written by history widgets are serialized with the WHATWG urlencoded serializer (D74 item 4): brackets are now percent-encoded too (`orders%5Bpage%5D=2`), and every key and value is encoded the same way. The `serialize` vectors pass.

### Detail page from standard blocks (XIT-161)

#### Added

- Exported blocks for record pages, usable on their own in custom pages: `XitekitDetailHeader` (title, description, the record's commands), `XitekitDetailCommands` and `XitekitFieldsBlock` (a titled key-value block of cells, with an optional `FieldsReveal` controller for masked values); `isEmptyView`. `DetailRenderer` now only composes them with `XitekitWidgetGrid`.

#### Changed

- Detail pages under a layout that shows the title (the last breadcrumb) no longer repeat it; the record's commands sit next to the breadcrumbs (icons only on phones), else in the header. A standalone `XitekitDetailHeader` does this only with `page`.
- Fields blocks: quieter labels, no divider under the title, a dash for an empty value, several media as a gallery (up to 12; before, a detail value showed only the first image) of larger thumbnails that open the full image in a new tab (`noopener`); 44 px command and reveal targets on phones.
- Relation items in a cell keep their comma next to the label (no gap before it), in tables too.

### Child forms and spec 0.6.0-alpha.6 (XIT-148)

#### Added

- Child forms (D73): `async_select` `create` / `edit` refs may carry `fillFrom` (values of key-like parent fields, sent as `fill[...]`, winning over `fill`) and a `parent` handle, sent only as the `X-Xitekit-Parent` header on every call of the child (load, options, resolve, validate, upload, save). The stack stops at three child levels. `fillFrom` and `parent` on any other ref drop it.
- Page forms guard leaving the page with unsaved changes (`page.confirmDirtyLeave`, on by default, never on `auth.*` presets): Inertia visits away ask "Stay" / "Leave", closing or reloading the tab gets the browser prompt. A dirty modal with `confirmDirtyClose` guards a page without a page form the same way.
- A created secret in a save answer (`saveResponse.secret`, D74) is shown once in a dialog with a copy button, before the redirect or the answer back to a parent form; only its close button closes it.
- Live menu badges (D75): `menuBadges` in the notifications answer update the menu badges until the next full visit.

#### Changed

- "Dirty" counts only the values a user can change (not readonly, disabled, masked or hidden inputs), compared as canonical JSON; a save that keeps the form open makes it clean again. The unsaved-changes question now offers "Stay" and "Leave".
- Masked and `sensitive` fields are no longer sent as `dependsOn` values with options requests (D74). External and new-tab menu links get `rel="noopener noreferrer"`.
- Spec pin 0.6.0-alpha.6 (`5339fc0`); the `parentHandle` fixtures are vendored.

### Forms design pass (XIT-160)

#### Changed

- A page form's actions are a bar stuck to the bottom of the screen while the form scrolls: Save, and Cancel to the page's back link (else the nearest linked breadcrumb). On phones both buttons share the width. Auth and profile forms keep their plain submit row.
- A page form under a layout that shows the title (the last breadcrumb) no longer repeats it in the card; the description stays.
- Rich text and Markdown editors: even inner padding on phones too, tighter block spacing, a minimum height of 8rem unless the schema sets one, and the toolbar on a tinted band.
- Upload fields: a roomier drop zone with an icon, Choose file, and the accepted types and size limit under the button ("PDF · Up to 10.0 MB", read as the button's description).
- Phone field: the country picker (or, for a fixed region, its calling code) and the number are one input group. The number is shown without the calling code the group already shows ("50 123 4567" next to "UA +380"); when the input is left, a valid number moves the picker to its own region if offered. A valid number gets a check mark; validation stays libphonenumber (max metadata). On phones the picker shows the region and calling code only.
- Date, date-time and time fields: the clear button sits inside the field.
- Number inputs (`text` with `inputType: number`) use Nuxt UI's number input: digits grouped in the interface locale, its decimal symbol, up/down steppers and arrow keys. The value stays exact (D68): what is sent is built from the typed text, never from a float, and a value a float cannot spell (a long integer, too many digits) stays in the plain decimal text input.
- Model selects (`async_select`): a `multiple` value is a tags input (Nuxt UI `UInputMenu`): each picked record is a tag with a remove button, and the search is typed in the field itself. A `tree` list indents each level with a connector line and emphasises the roots.
- Money: the amount uses the same number input, always showing the currency's decimals ("1,249.00"), with the currency (symbol and code) or the currency picker joined to it in one group. Keystrokes past the allowed decimals are refused; amounts too long for a float stay in the exact text input. The amount is now read in the interface locale (in English a comma groups digits).

### Table footer (XIT-159)

#### Changed

- The table footer is its own band at the bottom of the card (hairline, lightly tinted). The range reads "26–50 of 57" with the numbers emphasised and formatted in the display locale ("12,345"); the page-size select sits next to it.
- The pager is quieter: ghost page buttons with the current page as the primary pill. On phones (and for `simple` tables) the footer is one row: the range on the left, and on the right the current page as a primary button between its neighbouring page numbers ("1 [2] 3"); the page-size select is desktop only.

### Main menu design (XIT-157)

#### Changed

- The sidebar menu has a new look, built from theme tokens only: the active entry is a tinted pill with the highlight bar (the theme gradient where one is set), separators are quieter, child items sit on a guide line, icons are a little smaller and dimmer until hover, and badges are soft pills (neutral unless the server gives a colour). The sidebar has a lightly tinted surface.
- With `layout.collapsibleSidebar`, the collapse button now sits in the sidebar footer (an icon named "Collapse menu") instead of the page header.
- The light/dark switch moved from the header to the sidebar footer, beside the collapse button; the collapsed rail shows it as a sun/moon icon switch. On phones it stays in the drawer.
- The page title is no longer repeated in the header: it is the last breadcrumb (the page keeps one `h1`, visually hidden). Pages without breadcrumbs show the title in the same row.
- A table page's global commands (Create and the like) sit at the end of the breadcrumb row; on phones a command with an icon shows only the icon and keeps its title as the accessible name. Embedded widget tables keep their own toolbar.
- The command palette trigger moved to the header's left side, where the title was: a search field look ("Search and commands" with the ⌘/Ctrl K hint) from `lg` up, a search icon next to the menu button on phones.
- The user menu moved from the sidebar into the header's right corner, after the bell and the locale switcher: the avatar, plus the name from `lg` up. Its accessible name includes the user's name.

### Several tables on one page keep their state in the URL (XIT-147)

#### Added

- Spec 0.6.0-alpha.3 (D72): a lazy table widget with `features.history` keeps its page, page size, sort, filters and search in the page URL under its id, so a reload, back/forward or a shared link restores each table on a dashboard or detail page. The state is written only after a current answer, by replacing the history entry without a request; defaults are left out, other query keys and keys of absent widgets stay untouched, and a URL over 2048 characters keeps that widget's state in memory. A 422 naming filters drops those filters' keys, keeps the messages and asks once more. The spec's read/write vectors are vendored and tested.
- A 422 answer of a lazy widget reports its error keys (`fields`) next to its messages.

### Main menu, phone header and breadcrumbs (XIT-149)

#### Fixed

- On phones the header no longer pushes the menu button and the page title off screen: the app had no way to open the menu there.

#### Added

- The app layout's menu is a drawer below `lg`, opened by the menu button and closed after a visit or a tap on a link or topbar item, with larger tap targets (menu links, topbar buttons, locale select and theme toggle).
- Below `lg` the header keeps the command palette and the notifications bell; topbar items, the locale switcher and the theme toggle move into the drawer, and the menu button shows a dot (with an accessible description) when a topbar item has a badge.
- When the server marks no menu entry `active`, the entry whose local link best matches the current URL is shown active (whole path segments, the longest wins, `/` only on itself, external links never), and its groups open. A server `active` anywhere in the menu still decides alone, and the groups around an entry it marks open and highlight too. Every menu item now carries an explicit `active`, so Nuxt UI's own prefix match no longer lights up `/` on every page. `activeTrail` is exported.
- On phones a long breadcrumb trail shows its last two crumbs after an ellipsis that links to the nearest hidden crumb with a link and is named after it (`compactBreadcrumbItems`); long crumbs are truncated. The back button shows only its icon on phones and keeps its accessible name.

### Security model, secure defaults audit (XIT-150)

#### Fixed

- An `async_select` that depends on a password field no longer sends that password as `values[...]` in its options URL.
- A 401 from a page-form save (outside the sign-in presets) now goes to `onSessionExpired`, instead of showing a generic failure.
- The notifications bell stops polling after a 401/419, so it no longer sends the old session cookie every `pollMs`.
- The locale switch uses `redirect: "error"`, like every other JSON call, and passes a 401/419 to `onSessionExpired`.
- `createXitekit({ endpoints })` throws on a locale, logout or notifications endpoint that is not a same-origin endpoint path.

#### Added

- On a shared device, a sign-in, reset or 2FA page (the `auth` layout), a change of the signed-in user, and signing out from the user menu each forget the command palette's recent pages. Signing out also forgets the shown toast ids and clears Inertia's history after a successful logout.
- Lint rules for `src/` forbid `v-html`, `innerHTML` and the like, `eval` and `new Function`, and every `console` call except warnings.
- `tests/security-model.test.ts` checks the source tree for storage, cookie, logging and markup use.
- Leak checks: a revealed value, a typed password, an upload token and a lockedState token never reach history state, web storage, the URL, the title or the console.
- A README "Security model" section: what the renderer guarantees and what the server must do.

### Table rows, row commands and bulk button (XIT-145 follow-up)

#### Changed

- No "Bulk actions" button while nothing is selected. With a selection, a run on its way or the aside open, it sits after the Filters button with the count as a badge, and spins during a run. The "Selected: N" line is now a visually hidden live region only, so the rows do not jump on the first tick. Focus goes to the toolbar when the button goes away with the selection.
- Body rows are striped (odd rows), unless the server colours the row.
- Row commands are icon buttons together in one cell, with the title as tooltip and accessible name. A command without an icon gets a generic one. The first three show; any more, and any whose icon an earlier button already shows, go behind a "More actions" menu (it was all-or-nothing before). The description follows the title in the tooltip and is the button's `aria-description` instead of a `title`. Buttons are larger on touch screens.
- The table provides its own tooltip provider, so `XitekitTableView` works without an outer `UApp`. `reka-ui` (2.11.0, the version `@nuxt/ui` 4.13.1 uses) is now a peer dependency.
- On phones the Filters and Bulk actions buttons show only their icons, and the search field can shrink, so the toolbar keeps to one line.

### Table filters redraw, global search only (XIT-146)

#### Changed

- Search is one field group: the global search input and, when the table allows it, an "exact match" toggle button (`aria-pressed`). The Search button is gone: typing applies after a pause, Enter at once.
- `search[field]` inputs are not rendered for now. A value the URL carries still applies and shows as a removable chip.
- Filters sit in a panel behind a "Filters" button that shows the number of active filters. The panel is a responsive grid and starts closed.
- Active filters show as chips under the toolbar, with choice labels, `from – to` ranges and joined lists. Each chip has a remove button, and "Clear all filters" follows the chips.
- An applied `async_select` filter loads its first page of options once, so its chip shows the label without opening the select. A value beyond that page shows as the raw value.
- When a chip goes, focus moves to the next chip, or back to the Filters button when none is left. The filters panel gets a unique id per table, for `aria-controls`.

### Bulk actions in a right aside (XIT-145)

#### Changed

- The selection toolbar is one compact line: the selected count, the run progress while a run is on its way, and a "Bulk actions" button with the count as a badge.
- The button opens a right-side panel with the selection controls (select all matching rows, clear selection, show selected only), the bulk commands as full-width rows with their icon, title and description, and the run progress as a bar. A command's `fields` are asked in a step of the panel with a back button, instead of a separate dialog; `size` widens the panel for that step. Confirmations stay a dialog.
- `BulkFieldsDialog` is now `BulkFieldsForm` (internal).

### Command palette (XIT-144)

#### Added

- A command palette in the app layout: a search button in the header and <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>K</kbd>. It lists recent pages (menu ids kept in `localStorage`, shown only while still in the menu), the toolbar commands of the page's tables (run like their buttons, confirmation included) and every menu link with its group path.
- `usePaletteCommands()` for host pages to offer their own commands; `XitekitCommandPalette`, `PALETTE_KEY` and `createPaletteRegistry` for custom layouts.
- CSS motion only: Nuxt UI's modal scale-in and a slight slide of the highlighted item, both off under `prefers-reduced-motion` and `createXitekit({ motion: false })`.

### Motion for base interactions (XIT-140)

#### Added

- Short CSS enter animations: rows a reload adds to a table (by record key; nothing animates on first render or a full page change), dimmed rows while a table reloads, changed stat values, field errors and form alerts. They honour `prefers-reduced-motion`; `createXitekit({ motion: false })` turns them off, together with the auth form entrance and the theme knob spring.

### Icons by default, offline (XIT-143)

#### Added

- Bundled Lucide subset (`lucideIcons`, `npm run icons` regenerates it), registered with Iconify on install: the renderer's and Nuxt UI's own icons render without the Iconify API.
- Default icons where the server sends none, while a server `icon` always wins:
  - submit buttons of page, modal and bulk-field forms (by auth/profile preset, else save; `submitIcon`);
  - toolbar, row and bulk commands (by the first unambiguous verb in the key, `commandIcon`) and their confirm buttons;
  - toasts and alerts (by type);
  - the empty and no-results states of tables and the notifications inbox;
  - search, select all, clear selection and mark all read.
- A topbar item without an icon shows its title instead of an empty button.

#### Fixed

- The row drag handle draws its icon through Nuxt UI (it was a CSS icon class that rendered nothing without an Iconify Tailwind plugin).
- `@iconify/vue` (already installed with Nuxt UI) is now a peer dependency.

### Auth logo, panel logo, theme switch icons and custom auth layouts (XIT-142 follow-up)

#### Added

- `auth.panelLogo`: a light logo variant for the gradient panel.
- Exports for an auth layout of your own (`defineRegistry({ layouts: { auth } })`): `XitekitBrand`, `XitekitControls`, `XitekitThemeToggle`, `XitekitLocaleSwitcher`, `useDarkMode`.

#### Changed

- **Breaking (unreleased option from #37):** move a light logo passed as `auth.logo` to `auth.panelLogo`. `auth.logo` is now the logo beside the brand title above the form, shown at every width (the brand used to be hidden there from `lg` up).
- The seam mark of #38 (`auth.seamMark`, unreleased) is removed from the base layout: an app that wants it builds its own auth layout with the exported pieces.

#### Fixed

- The theme switch draws its sun and moon as inline SVG, so they show without an icon collection: offline, under SSR and before Iconify loads.

### Polished auth pages and theme switch (XIT-142)

#### Added

- `createXitekit({ auth })`: a brand panel beside auth forms from `lg` up (`logo`, `tagline`, `description`, `image`, or a component of your own as `aside`; `panel: false` turns it off), painted with the theme gradient and a faint dot pattern. Auth forms sit on the open page instead of a card, with a larger heading and a light entrance (none under `prefers-reduced-motion`).
- The theme toggle is a switch with a sun and moon track and a sliding knob (`role="switch"`, `aria-checked` = dark). It stores the choice like Nuxt UI's colour mode, so host components follow it.

#### Fixed

- With a gradient theme, solid primary buttons keep `primaryForeground` in dark mode (Nuxt UI's `text-inverted` turned their label dark).

### Translatable values of every D71 type (XIT-137)

#### Added

- Translatable `tags`, `text_list`, `select`, `radio`, `checkbox` and `key_value` fields (D71) are edited per locale with their own control, besides the text types. Each locale holds a value of the type; a missing locale starts with the type's empty value; list and object normalisation (D45, D60, `key_value`) runs per listed locale on load and save, unlisted locales are kept. `<name>.<locale>.<index>` errors show on the list item. Other types stay unsupported (shown as such, value sent back unchanged).

### Spec 0.6.0-alpha.2: record key in live validation (XIT-138)

#### Changed

- Pinned spec `0.6.0-alpha.2` (`eb4d02b`, D70, D71).
- Live validation sends the form's `model.key` as `key` on edit forms (D70), with the JSON type it came with (only a safe key; an edit form with an unsafe key is not validated live). The backend must be on spec 0.6.0-alpha.2 or later, because `validateRequest` is a closed object.
- **Changed behaviour:** a `403` or `404` from `/validate` now stops live validation for that record without a field error (it used to change nothing), so a backend without the route costs one call per form.

### Datetime display patterns (XIT-136)

#### Added

- `datetime` fields apply the CLDR display patterns `format` (date) and `timeFormat` (time of day) to a line under the native input that shows the current value (also each side of a range), in the display locale, with the same pattern support as table cells. A half without a pattern uses the locale's medium date or short time; an unsupported pattern, an empty value or a masked field shows no line. The native input keeps the browser's own format: it cannot take a pattern.

### Gradient primary colour (XIT-139)

#### Added

- `createXitekit({ theme: { primaryGradient, primary } })` and `themeCss(theme)`: a CSS gradient over every solid Nuxt UI primary surface (`bg-primary`: solid buttons and badges, progress, checked checkbox and switch, selected calendar day, navigation highlight bar), with the solid `primary` (`--ui-primary`) as the fallback for text, borders, rings and tints; `primaryGradientDark`, `primaryDark`, `primaryForeground`. Values are checked (gradients and colours only, no `url()` or quotes, balanced parentheses) before they go into the style sheet.

### Live validation, opt-in (XIT-132)

#### Added

- `createXitekit({ liveValidation: true })`: 500 ms after a change of a sent, non-secret field, `POST {endpoint}/validate` `{values, field}` (`form.schema.json#/$defs/validateRequest`); the answer (`validateResponse` 200, or a 422) replaces that field's errors only. Stale answers (value changed, save running, schema changed) are dropped; 404/5xx/network change nothing; a 429 pauses it until `Retry-After`. Off by default.

### Async filter options by cursor (VUE-5, XIT-129)

#### Added

- An `async_select` filter whose options answer says `hasMore` with a `cursor` offers "Load more" (`ui.form.load_more`) at the bottom of its menu: the next page (`cursor=`) is appended, duplicates skipped. A new search drops the cursor at once and starts again from the first page; a failed next page keeps the loaded options and shows its error above "Load more", which stays (busy while loading). The `async_select` form field pages the same way now.

### Command description, size and class; inline text (VUE-5, XIT-128)

#### Added

- Row, global and bulk commands take the server `class` on their button and show `description` as its tooltip (plain text).
- The bulk fields dialog shows the command `description` as inline text and takes its width from `size` (1–12; default `lg`).
- Inline text (§8.2) for command descriptions and field `help`: `<b>`, `<i>` and `<a href>` (safe links only, opened in a new tab with `rel="noopener noreferrer"`); any other `<` is literal text and character references are decoded. Read by a small tokenizer (same result on server and client), never `v-html`. Form `description` (page and modal forms) renders the same way.

### Form reveal and throttled saves (XIT-127)

#### Added

- Reveal (§6a.5) of a masked `revealable` form field of a stored record: a "Show" button calls `POST {endpoint}/reveal` with `{key: model.key, column: <field name>}` and shows the value next to the field, as text; the field stays masked and is never sent. "Hide" drops it; it is also dropped when the record, its `updatedAt` or its `version` changes (a save or reload). A failure keeps the mask and shows the error toast, as for cells.
- A save answered `429` (page or modal form) marks the submit button `aria-disabled` (it keeps focus) and counts down `Retry-After` seconds on it (1 s without the header, at most an hour) (`ui.form.retry_in`; en, uk, ru), as D50 allows.

### async_select create and edit (VUE-3, XIT-126)

#### Added

- `async_select` `create`: a "+" button opens the referenced form (D59 `formRef`, `fill` `$q` = the last search text, kept after the menu closes) in a nested dialog; the saved record (`saveResponse.model` `{key, label}`) becomes the value, or is added to a `multiple` one. `edit` (a single value): a pencil button opens the form of the selected record (`key`) and takes the new label. The nested save shows its message but follows no redirect and reloads nothing, so the outer form keeps what was typed. Readonly, disabled and masked fields offer neither.
- `ModalCommandDialog` takes `nested` and emits `saved`; `SaveOutcome` of a save carries `model` `{key, label}`.

### Translatable editors, text_list order and money bounds (VUE-3/VUE-5, XIT-125)

#### Added

- `translatable` `rich_text` and `markdown` fields are edited per locale like `text` and `textarea` (one editor per locale, `name.<locale>` errors, `{locale: text}` sent back).
- `text_list` items move up and down (the order is significant, D60); focus follows the moved item.
- `money` `min`, `max` and `step`: an amount outside the bounds, or off the step (checked only when `min` is absent or on the step grid, since the spec does not fix where `step` counts from), gets an announced hint (`ui.money.min`, `ui.money.max`, `ui.money.step`; en, uk, ru). Decimal strings are compared exactly; the amount is still sent and the server decides.

### Component columns, decorations, classes and CLDR patterns (VUE-5, XIT-123)

#### Added

- `component` columns: the host component registered under the column's `component` name with the new `defineRegistry({ columnComponents })` (`resolveColumnComponent`) gets copies of the column `props` (`props`), the cell `props` (`cellProps`), the column and the cell. The column's decorations are drawn next to it. A masked cell or an unregistered name shows the cell text as before. Also on detail pages.
- `copy` decoration: a copy button puts `cell.copy` (else the shown text) on the clipboard, with a "Copied" toast.
- `popover` decoration: an info button opens `cell.popover` (`text` or `{title, text}`), as escaped text.
- `quick_filter` decoration: a filter button sets `filter[name]=value` from the cell's `filter` when it names the decoration's filter and the table offers that filter as one value or a list (page 1, like any filter change; a list filter adds the value to those already picked). Not offered otherwise.
- Server `class` (`cssClass`: no markup or quote characters, at most 512 characters) on rows (`<tr>`), columns (their cells and header, and `stack` children) and cells, masked cells included.
- CLDR `formatOptions.pattern` for `date`, `datetime` and `time` cells (`formatPattern`): `y`, `yy`, `yyyy`, `M`…`MMMMM`, `L`…`LLLLL`, `d`, `dd`, `E`…`EEEEE`, `H`, `HH`, `h`, `hh`, `m`, `mm`, `s`, `ss`, `a` and quoted text, with month and weekday names from `Intl` in the display locale and numbers always Gregorian with Latin digits. Any other letter, or a letter the value does not have (a time letter on a `date`, a date letter on a `time`), keeps the locale's medium style. A `time` cell without a pattern shows the time as sent.
- Renderer dictionary keys `ui.table.details` and `ui.table.quick_filter` (en, uk, ru).

#### Changed

- A `date` cell or stat value that is not a real day (`2026-02-30`) is shown as sent instead of rolling over.

### File and media gallery fields (VUE-3, XIT-122, spec D69)

#### Added

- Spec pinned to `xitekit-spec` 0.6.0-alpha.1 (`4e3a079`, D69 uploads, additive).
- `file` and `media_gallery` fields. Each picked file is checked against `accept` and `maxSize`, then uploaded on its own to `POST {endpoint}/upload/{name}` as one multipart part `file`, with the D24 headers and redirects refused; uploads run one at a time. A 201 answer must carry a valid token (anything else counts as failed); a 422 shows the server message as text, a 429 stops the waiting files, a 413 reads as too large. Tokens stay in memory only and never reach a URL or the log.
- The value is `{id}` for a kept file and `{token}` for an upload: one item or `null` for a single `file`, a list for `multiple` and `media_gallery`, capped at `maxFiles` (1000 at most). Without a value the field starts from `existing`. Stored files show as display links (safe links only; an entry whose link is unsafe stays in the value without a link) with thumbnails for images; a `sortable` gallery reorders with move up and down; `<name>.<index>` errors show on their item. Readonly fields offer no changes; masked fields show the mask.
- A save waits while files are still uploading (a modal with uploads running counts as changed). After a save that does not redirect, or whose answer was lost, the page reloads and file fields restart from the new `existing`; until then a save is refused, so a token is never sent twice. A modal save whose answer was lost drops its new uploads. A 401/419 on an upload calls `onSessionExpired`; a 429 blocks new picks until `Retry-After`.
- Bulk commands whose fields need uploads are not offered.
- Renderer dictionary keys `ui.form.choose_file`, `ui.form.drop_files`, `ui.form.remove_file`, `ui.form.file_type`, `ui.form.file_too_large`, `ui.form.too_many_files`, `ui.form.uploading`, `ui.form.upload_failed`, `ui.form.uploaded_file`, `ui.form.files_stale` and `ui.form.files_reload_failed` (en, uk, ru).

### Editor and component fields (VUE-3, XIT-120)

#### Added

- `rich_text`: an HTML editor (Nuxt UI `UEditor`, no new dependency). Server HTML is parsed into the editor's schema (no images, tables or unknown tags; links only when they are safe display links, never opened on click), never inserted as markup. Only the user's edits change the value (an untouched field sends it back as it came); trailing empty paragraphs are not sent, so an empty editor sends `""`. `toolbar` names the toolbar items (unknown names are skipped), `minHeight` sets the editor height.
- `markdown`: the source in a textarea with a preview (`previewStyle` `tab` or `vertical`), and a visual editor (`initialEditType: "wysiwyg"`, toolbar from `toolbarItems`). A source with tables, task lists, images or HTML stays in the source editor with a notice (the visual editor would drop them). The preview is the read-only editor, so Markdown and HTML in it are parsed, never inserted; unsafe links in it do nothing. `height` sets the editor height.
- `key_value`: rows of a key and a value input with add and remove; the value is always an object of strings (`{}` for a missing, `null` or list value); a row without a key is not sent (marked invalid when it has a value), repeated keys are marked invalid (the last wins), and `<name>.<key>` errors show under their row.
- `component`: the host component registered under its `component` name with the new `defineRegistry({ fieldComponents })` (`resolveFieldComponent`); it gets `modelValue`, a copy of `props` and the field, and emits `update:modelValue`. A masked field shows its mask instead; an unregistered name shows a notice and the value goes back unchanged.
- Renderer dictionary keys `ui.form.markdown_write`, `ui.form.markdown_preview`, `ui.form.markdown_visual`, `ui.form.markdown_partial`, `ui.editor.link_prompt` and `ui.editor.<item>` for the toolbar items (en, uk, ru).

### Spec 0.6.0-alpha.0 (D68, XIT-119) — breaking

#### Changed

- Spec pinned to `xitekit-spec` 0.6.0-alpha.0 (`3114223`).
- Number inputs (`inputType: "number"` fields, `number` and `number_range` filters) are text inputs with a decimal keyboard: Nuxt UI parsed `type="number"` through `parseFloat`. The typed text is canonicalised by string operations; a field sends a safe integer as a JSON number and a fraction or larger integer as a canonical decimal string.
- Revealed numbers must be safe integers; revealed money is formatted from its amount string (was `Number(amount)`).
- Breadcrumbs, back links, the brand `href` and the stat card `href` are links only when they are a `localHref`; a menu item links outside the app only with `external: true` and `method` `get` (was any safe display link).
- Numeric cells, `attrs` and `meta.filters` take JSON numbers only as safe integers; a fractional JSON number is no longer formatted as a figure.
- Reorder `order` requests carry at most 500 keys.
- Tests: `page/valid/partial-data.json` moved to `page/invalid/partial-data-without-errors.json`; the renderer still tolerates such an answer.

### Spec 0.5.0-alpha.8 to 0.5.0-alpha.10 (D65–D67, XIT-118)

#### Changed

- Spec pinned to `xitekit-spec` 0.5.0-alpha.10 (`1345302`), through 0.5.0-alpha.8.
- D65: no behaviour change; the layout fallback now cites D65 and a partial reload is tested to keep the layout.
- D66: a bulk run without fields refused with a `422` (a stale `state` token, under the command key) now shows its message as an error toast instead of dropping it; a modal save refused with a `422` under a key no field shows offers a reload, as for a `409`.
- D67: forms send `model.version` with the save request and take the new one from `saveResponse.model.version`; a save answer with a malformed `version` counts as failed.

### Spec catch-up (XIT-114)

#### Changed

- Spec pinned to `xitekit-spec` 0.5.0-alpha.7 (`5ef95eb`), through 0.5.0-alpha.6.
- D64: a stat delta shows `delta.label` (the comparison period) as escaped text after the change, read as direction, change, period; a malformed label hides an embedded delta and refuses a lazy stat answer. The screen-reader direction and the change are now separated by a space.
- D63: `select` and `async_select` now bind `attrs` on the menu trigger: plain `aria-*` (not the combobox state, the accessible name or id references), `data-*` (not the renderer's `data-xk` hooks or the trigger's own `data-slot`, `data-state`, `data-disabled`, `data-placeholder`, `data-highlighted`, `data-reka-*`) and a string `title`; other names are ignored, a masked field binds none (`selectAttrs`).

### Spec 0.5.0-alpha.5 (D61, D62, XIT-113)

#### Changed

- Spec pinned to `xitekit-spec` 0.5.0-alpha.5 (`a60d884`), through 0.5.0-alpha.4.
- D62: a stat widget without `span` covers `ceil(cols / 4)` columns (was rounded: 5 columns now give 2, 9 give 3); any other widget still covers the row.
- D61: no change in behaviour. A nullable filter gets no "not set" choice of its own; the new fixtures are covered by tests.

### `tags` and `text_list` fields, spec 0.5.0-alpha.3 (XIT-110)

#### Added

- D60: built-in `tags` (`TagsField`: suggestions, new labels unless `allowCreate: false`, trimmed, deduplicated, at most `maxItems`) and `text_list` (`TextListField`: one input per item, add and remove, at most `maxItems`) fields. Values are string arrays, `[]` when empty, read as `[]` when missing or `null`. Errors under `<name>.<index>` show on the item.
- `src/form/stringList.ts`: `stringList`, `itemLimit`, `trimItem`, `acceptableItem`, `nextTags`; `itemErrorKeys` in `src/form/model.ts`; `FieldShell` takes `errorLabels`.
- Mock host: the dependent form at `/mock/form-dependent` has a `labels` tags field and an `aliases` text list. E2E in `e2e/form.spec.ts`.

#### Changed

- Spec pinned to `xitekit-spec` 0.5.0-alpha.3 (`2d2743e`).

### Modal commands and spec 0.5.0-alpha.2 (VUE-5, XIT-093)

#### Added

- D59, modal commands: `kind: "modal"` commands on table rows and toolbars, widget tables and detail pages open `ModalCommandDialog`. The form loads with a plain-JSON `GET` of `formRef.endpoint` (default `/_xk/form/{form}`) with `key` and `fill[name]`; a load that is not a valid form for that key, 403, 404, 429 or 5xx shows a message and no form. The save uses the JSON form protocol (`useSchemaForm(schema, errors, { onSaved })`): 422 and 409 keep the dialog open (409 with a reload button), and after a save the dialog closes, shows `message` and follows `redirect` or refreshes the origin (page table `only: ["data"]`, lazy widget re-GET, embedded widget and detail page full reload).
- `src/form/modal.ts`: `readFormRef`, `modalLoadTarget`, `readLoadedForm`, `modalOptions`, `loadModalForm`. `bracketPairs` and `withQuery` in `src/table/query.ts` (the D58 encoding, shared by options `values` and modal `fill`). `postJson` takes a `method` and reads 409 bodies.
- Mock host: `/table/full`'s `edit` opens `admin.items.edit-form` (load, 422, save). E2E spec `e2e/modal.spec.ts`.

#### Changed

- Spec pinned to `xitekit-spec` 0.5.0-alpha.2 (`11b4324`), through 0.5.0-alpha.1 (D58: the options `values` encoding the renderer already used). `fixtures/common/defs/formRef` is vendored too.

### Notifications inbox (VUE-5, XIT-093)

#### Added

- Notifications inbox (§8.9): `NotificationsBell` in the `app` layout's top bar, shown when `layout.showNotifications` is `true` and `shared.user` is set. Unread badge, a panel with the newest page and "load more", mark one read then visit its `url` (`localHref` only, D21), mark all read, empty and error states. Page 1 reloads on open and every `shared.xk.notifications.pollMs` (at least 1000 ms) while the document is visible; a `429` waits until `Retry-After`.
- `src/notifications/inbox.ts`: `isNotificationId`, `readNotification`, `readInboxPage`, `inboxTarget`, `loadInbox`, `markInbox`. An item with an unsafe `url` is kept without a link; an item without a valid `id` is dropped.
- `endpoints.notifications` in `createXitekit` (default `/_xk/notifications`).
- Mock host: `/_xk/notifications` with three synthetic items, two per page. E2E spec `e2e/notifications.spec.ts`.

### Translatable and dependent fields (VUE-5, XIT-090)

#### Added

- Translatable `text` and `textarea` fields (§4.1): one input per locale (`name.<locale>`, labelled `Label (UK)`), errors per locale, the value sent as `{locale: text}`. Other built-in types keep the "not supported yet" notice.
- Dependent fields (§5): `POST {endpoint}/resolve` `{values, changed}` after a 250 ms pause, one call at a time, with the answer's field specs and value patches applied (`useSchemaForm` now returns the patched `schema` and `resolving`). `disableUntilDependenciesSet` disables a field until its dependencies have values. `async_select` options requests carry the dependency values (`OptionsRequest.values`, `values[name]=…`).
- `src/form/resolve.ts`: `dependencies`, `hasDependents`, `waitsForDependencies`, `resolveTarget`, `resolveRequest`, `readResolveResponse`, `patchedFields`; `supportsTranslatable` in `src/form/model.ts`.
- Mock host: `/mock/form-dependent`, a synthetic form with a translatable title, a status that shows a discount note, and a brand that drives the model options. E2E spec `e2e/form.spec.ts`.

#### Changed

- A value change clears the errors of that field's nested keys too (`title.uk` with `title`).

### Spec 0.5.0-alpha.0 (D54–D57, XIT-094)

#### Changed

- Spec pinned to `xitekit-spec` 0.5.0-alpha.0 (`0ba3a22`), through 0.4.0-alpha.0: `spec.lock` and `vendor/xitekit-spec` re-pinned (`Detail` types, `ui.dashboard.no_value` in all four locales). `fixtures/detail` is vendored too.
- D57 (breaking in the spec): an integer key outside the safe integer range was already refused by `isSafeKey`; table data with such a row key (`table-data/invalid/row-key-above-safe.json`) is now covered and shows the error state with no row.
- `DashboardRenderer` renders its widgets through the new `WidgetGrid` (exported as `XitekitWidgetGrid`), shared with detail pages.
- `pageChrome` reads a top-level `back` too (detail pages).

#### Added

- D54, detail pages: `kind: "detail"` is built in (`DetailRenderer`). Title, description, back link and breadcrumbs; sections of labelled values formatted with the table cell component (a value with `color` is a badge, with `media` a media cell); `columns` (1–4, two by default for several values) and item `span`. A masked value shows its mask and a reveal button (`POST {endpoint}/reveal` `{key: model.key, column: item name}`, as a table reveal). `scope: "global"` `link` and `action` commands (actions confirm first, then an Inertia visit to `{endpoint}/buttons/{key}` with `{return}`; a refusal in `props.errors` shows above the sections); `row`, `bulk` and `modal` commands are not shown. Widgets on the dashboard grid. Two items with one `name` or no `sections` list fail closed (`ui.state.error`). `detailSections`, `itemColumn`, `detailCommands` are exported.
- D55, stat value types: `statDisplay` formats `text`, `date`, `datetime` (display locale and browser time zone, as date cells), `badge` (`{text, color?}`) and `link` (`{label, href}`, `localHref` only) stats; `value: null` with a `valueType` shows `ui.dashboard.no_value`; a `delta` next to a `valueType`, a `link` stat with a card `href`, or a broken value shows a dash and nothing of the value.
- D56, lazy stats: a stat with `url` loads its value with one plain-JSON `GET` per mount (`loadStatWidget`): a skeleton while it loads, `ui.state.forbidden` / `ui.state.not_found`, or `ui.state.error` with a retry (never before a 429's `Retry-After`; the 429 message is shown). An answer must be exactly `{valueType?, value, delta?}` with the widget's own `valueType`. The money scale (S4) is not re-checked on the client, as for embedded stats.
- Mock host: `/page/detail` and `/page/detail-command-error` with their record commands (303 back with a toast) and reveal; lazy stats of the dashboard and detail fixtures are answered with the `statWidgetResponse` fixture of their `valueType`.
- E2E: the detail page (values, back link, lazy stat, reveal, a confirmed action, a refusal).

### Spec 0.3.0-alpha.2 (D35–D53, VUE-1)

#### Changed

- Spec pinned to `xitekit-spec` 0.3.0-alpha.2 (`9603f1f`): `spec.lock` and `vendor/xitekit-spec` re-pinned (new dictionary keys `ui.table.ignored.*`, regenerated `types/index.d.ts` with `GlobalCommandRequest`). `fixtures/common/defs/can` is vendored too. The new fixtures (`command/valid/global-action`, `command/defs/{buttonRequest,globalButtonRequest}`, `filter/valid/{boolean-default,boolean-nullable}`, `page/valid/{table-command-error,partial-data-with-filter-errors}`, `table-data/valid/typed-filters`, `validation-error/{valid,invalid}/*`) run through the existing fixture sweeps.
- D39, D40: global `action` commands are rendered in the table toolbar and posted to `{endpoint}/buttons/{key}` without `rowKey`. Actions of page tables send `return` (the current page URL, a `localHref` only), and a refusal that comes back in `props.errors` under the command key shows in the table's error area. Actions of dashboard widget tables are plain-JSON calls (`X-Xitekit: 1`, no `return`) answered with `buttonResponse` or 204; afterwards a lazy widget reloads its rows and an embedded one reloads the page. `useTableCommands` now takes `{transport, onDone}`; `TableView` takes `transport`.
- D44: the `meta.ignored` notice uses the spec dictionaries; `ui.table.ignored.*` is no longer in `rendererDictionaries`.
- D51: a blank `label` counts as none; `ui.password.current` labels only the password input named `current_password`, which always gets `autocomplete="current-password"` (`inputAutocomplete`).
- D45: a `multiple` select sends `[]` when its value is `null` or absent.
- D50: `getJson` reads 429 bodies; `getJson` and `postJson` expose `retryAfter`. Lazy widgets show a 429 message in their error state, async filter and field options show it and wait for `Retry-After`, the locale switch shows it in its toast (`LocaleSwitchError`).

#### Added

- D36, D37: `FilterControl.hasDefault`, `TableQuery.cleared` and `blankPairs`: a cleared filter with a `default` sends its blank form on every request while `meta.filters` does not report it.
- `readRetryAfter`, `throttleMessage`, `retryNotBefore` (`src/http.ts`); `globalCommands`, `ActionCommand` (`src/table/commands.ts`).
- Mock host: `/table/full` has the global action fixture `recalculate`; actions follow D39 and D40 (`return` as the 303 `Location`, a refusal on every 7th row in `props.errors` or a 422, JSON answers without `redirect`); a bad filter on a page visit renders the page without it and with `props.errors` (D48); filter defaults and blank values (D36, D37); `perPage` on a table without `perPageOptions` is `disabled` (D42); the options request is lenient (D42).
- E2E: a global action and a refusal that lands back on the table.

### Added

- Form field `phone` is built in (Q11, §8.13): typed text is parsed with `libphonenumber-js` (max metadata, 1.13.18, the version of the spec's `phone/parse` vectors) into `{number, country}`, E.164 and the region of the number itself; the field's `country` is the default region for national input and `countries` offers a picker of it. Empty input, invalid numbers and non-geographic numbers send `null`; the field shows `ui.phone.invalid` once the input is left. Stored values that are not a valid phone of their `country` show empty and are not rewritten. `fixtures/phone` is now vendored; every `phone/parse` vector and wire fixture runs in the tests.
- New dependency `libphonenumber-js` 1.13.18 (MIT), exactly pinned and kept external in `dist`, so the host bundles one copy of its metadata.
- Browser E2E (VUE-4): `npm run e2e` runs Playwright specs (`e2e/`) in Chromium against the built playground: sign-in, a failed and a throttled sign-in, the overview dashboard, a lazy widget with a search, widget failure states, table search, sort, boolean / select / async select filters, pagination, a row link, the `archive` row action (confirm, cancel, toast, 403), `meta.ignored` and a 422 filter. A new `e2e` CI job runs it and uploads screenshots of failures. `@playwright/test` 1.63.0 (Apache-2.0) is the only new dev dependency.
- Mock host: `/table/full` has the spec's boolean filter fixture `active`.
- VUE-2, table selection and bulk commands (§3, §8.3.1): on `selectable` tables (pages, and dashboard widgets with `features.selection`), a checkbox column with a page checkbox, and a selection toolbar (count, "select all matching rows", "show selected only", "clear selection"); every change is `POST {endpoint}/selection` and the state shown is the server's (`meta.selection` after each reload). Bulk commands (`table.actions`) with their confirmation and `fields` (a dialog rendered by the field registry), `POST {endpoint}/actions/{key}` with the selection's locked `state`, and a poll of `GET {endpoint}/actions/runs/{runId}` about every second until finished (capped, stopped on unmount), then the rows reload.
- VUE-2, reorder (D34) on `sortableRows` table pages: move up / move down buttons and native drag and drop, `POST {endpoint}/reorder` (`{op: "up"|"down", key}`, `{op: "order", keys}`), optimistic and rolled back on failure, rows reloaded after every call; enabled only in the default order.
- VUE-2, reveal (§6a.5) of masked cells of `revealable` columns: `POST {endpoint}/reveal` `{key, column}`, the value shown only after a valid `{value}` answer, hidden on demand and when the rows change.
- `postJson` (plain-JSON `POST` with the D24 headers, no redirect followed) and the pure readers and targets of `src/table/protocol.ts`; renderer dictionary keys `ui.table.move_up`, `ui.table.move_down` (`en`, `uk`, `ru`).
- Mock host: selection (`meta.selection`, "show selected only"), two synthetic bulk commands on `/table/full` with runs that report progress, reveal of its `phone` column, and `/mock/table-reorder`, a `sortableRows` table; every 13th row answers 403 to reveal and reorder.
- Form fields `datetime`, `time`, `money` and `async_select` are built in (VUE-3). `datetime` edits a `YYYY-MM-DD` date, or with `time: true` a canonical UTC instant typed in the browser's time zone; `mode: range` edits `{from, to}`. `time` edits `HH:MM` (`HH:MM:SS` with `seconds`). `money` sends `{amount, currency}` with the amount at the ISO 4217 scale (or `precision`), refuses keystrokes that cannot become an amount, and offers a currency picker for `currencies`. `async_select` loads options from `GET {endpoint}/options/{name}` (D25 target, `X-Xitekit: 1`) on open and on search, honours `minInputLength`, `limit` and `cursor`, labels the current value from `selected`, and keeps values' JSON type. Values that do not match the wire shape are shown empty and never rewritten; masked fields show their mask, readonly. `readOptionsPage` reads an options answer with any item reader.
- Mock host: the `async_select` fields of the form pages get their options (`handleFormOptions`).
- `docs/backlog.md`: planned work after the 0.3.0-alpha.1 pin, as self-sufficient briefs (D35+ repin, deferred table features, remaining fields, browser E2E).

### Fixed

- Tests: the stub Inertia server dropped no answer when a test ended, so a visit left on its way could land in the next test (a flaky `tests/table.test.ts` case on CI); restoring it now cancels pending answers.

### Spec 0.3.0-alpha.1 (D26–D34)

#### Changed

- Spec pinned to `xitekit-spec` 0.3.0-alpha.1 (`2e3f09e`): `spec.lock` and `vendor/xitekit-spec` are re-pinned (regenerated `types/index.d.ts`: status `429` in `CaseProtocolStep`, new descriptions). A backward-compatible release of the contract: every 0.3.0-alpha.0 payload stays valid. The new valid fixtures (`auth/valid/{login-without-remember,profile-edit-application-field}`, `page/valid/{auth-login-throttled,partial-data-with-errors}`, `filter/valid/{boolean,boolean-options}`) are vendored and run through the existing fixture sweeps; `fixtures/common/defs/errorBody` (the 429 body) and `case-protocol/invalid/too-many-requests-with-location.json` are vendored too.
- D26/D27, rate-limited submits, need no renderer change and are now documented and tested: the 303 back puts the message in `props.errors` under one key, shown on that field or, for a key no rendered field shows, in the form's error alert; a `429 {message}` answer to a save shows its message in the alert (a `Location` on it is never followed). Typed values stay and password inputs are cleared either way. No `Retry-After` countdown yet (deferred, see the README).
- README, `docs/inertia-compat.md`: D34 confirms the reorder request shape (`{op: "up"|"down", key}`, `{op: "order", keys}`, 204); reorder is still not built, a later release can build it as specified.

#### Added

- D28, unique input names: `duplicateInputNames(form)` lists the input names a form repeats (every field `name`, plus `<name>_confirmation` of a `text` field with `confirmation: true`). Such a form is not rendered (fail closed): the invalid-payload error (`data-xk="form-invalid"`, `data-xk-reason="duplicate-names"`), no input, nothing that could submit; development builds warn with the names.
- D29, labels of application fields: `fieldLabelWithSource` (label, dictionary row or field name) and `unlabelledPresetFields`; a field on a preset form without `label` and without a dictionary row is labelled with its humanized name (`first_name` -> "First name"), and development builds warn once with its name.
- Tests: every valid `page/` fixture with a schema rendered through `XitekitPage` (errors visible, password inputs empty); `page/valid/auth-login-throttled` (message under `email`, email kept, password empty); throttled 303 and JSON 429 answers through the real Inertia router (a `Location` on a 429 is never followed, markup rendered as text, modal forms); the throttle message on `auth.twofactor` and under keys no field shows in the form alert (D27); a login against the mock host's own throttle; `auth/valid/login-without-remember` (no checkbox, no `remember` sent, D31); `filter/valid/{boolean,boolean-options}` wire values, applied state and `filter.x` 422 (D32); the asset-version 409 left to Inertia (D30); `page/valid/partial-data` and `partial-data-with-errors` on the table page (D33).
- Mock host: the login is rate limited (D26): the password `wrong-password` fails (`auth.failed` under `email`); after 3 failures for one email the next submits for 60 s get a 303 back with the message under `email` (Inertia) or `429` with `Retry-After` and `{message}` (JSON client), no password echoed. An Inertia `GET` with a missing or stale `X-Inertia-Version` answers 409 with `X-Inertia-Location` (`assetVersionConflict`, D30). Table partial reloads carry `errors` (`{}` when empty, D33); `/mock/table-without-errors` leaves it out. A save without `X-Inertia` is a JSON client and gets the JSON answers (D22).

#### Fixed

- Forms: a `fields` entry that is not an object with a string `type` and a non-empty `name` (`null`, a string) made the form throw while rendering; such a form now shows the invalid-payload error and nothing that could submit (`hasWellFormedFields`).
- D33: on a table page, an answer to a partial reload without `errors` no longer leaves the previous error bag in the page: Inertia merged the old bag into the new props (and the history entry) and called `onError` and fired an `error` event for a request that had no errors. While a table page is mounted, an Inertia visit response interceptor adds `errors: {}` to such an answer before Inertia merges it; this covers the table's own visits and a host's `router.reload`/polling alike.
- Table pages: a partial answer that carries the same error bag the page already shows (the same `filter.x` message for another invalid value) showed no message (on `main` too): Inertia swaps a deep-equal prop for the old object, and the error area took the old object for a stale bag. The error area no longer guesses by identity; it shows the `errors` of the latest answer.

#### Dependencies

- `@inertiajs/core` `3.11.0` is a new peer dependency (and dev dependency): the exact version `@inertiajs/vue3` 3.11.0 already installs. The D33 fix registers a visit response interceptor, which `@inertiajs/vue3` does not re-export; it stays external in the build so the app's router instance is used.

### R1.4a: row commands, global buttons, select field, ignored parameters

#### Added

- Table commands (§2.3, `command.schema.json`), on table pages and dashboard table widgets:
  - an `actions` column with each row's commands: only those the row lists in `buttons` (a row without `buttons`, or with a key that is not a spec key, gets none), in schema order, up to three as buttons and more behind a labelled menu;
  - row `link` commands go to the row's `links[key]` (a refused row link drops the command, no fallback) or the command `href`, `localHref` only, as Inertia visits; `target: "_blank"` opens a plain link with `noopener noreferrer`;
  - row and toolbar `link` commands with `confirm` are buttons that show the confirmation first and navigate only after the confirm button (`router.visit`, or `window.open(href, '_blank', 'noopener,noreferrer')` for `target: "_blank"`); cancel goes nowhere;
  - row `action` commands show `confirm` first (escaped title, message and labels; cancel, Escape or a click outside sends nothing), (the dialog keeps the server's texts and danger color while it animates out), then send `router.post(endpoint + "/buttons/" + encodeURIComponent(key), {rowKey}, {preserveScroll: true})`, the target built and checked as a D25 computed target (`buttonTarget`). The canonical answer is a 303 back with a flash toast; the page props (rows) reload, and a lazy widget loads its rows again. A plain-JSON `buttonResponse` answer is tolerated (its toasts, its `redirect` when it is a `localHref`, otherwise a reload);
  - one action at a time in the whole app: every command of every table (page table and dashboard widgets share one lock) is disabled while one is on its way, so a double click sends once and an action in one widget cannot cut off another's; 403, 404, 409, 422 (`props.errors` or a plain 422 body), 5xx, an Inertia error page and network errors show an error toast and leave the table as it was; 401/419 also call `onSessionExpired`;
  - global `link` commands (Create) in the table toolbar;
  - a command is rendered only when it is valid against `command.schema.json` for its scope (no key outside the schema, such as an old-style `action: {method, confirm}` or `global` flag; no bulk-only `fields`/`backgroundOnly`/`realtime`; every property within its definition, `href` a `localHref` and `confirm` well formed on every kind); it is also hidden when the table's `can` sets its key to `false`;
  - helpers `tableCommands`, `readCommand`, `readConfirm`, `rowCommands`, `globalLink`, `buttonTarget`, `readButtonResponse`, `useTableCommands`.
- `select` form field (`field.schema.json#/$defs/select`), registered by default: static `options` on `USelectMenu` in the shared field shell; values keep their JSON type (string, integer, boolean); `multiple` sends a list in option order; `searchable` adds a search box; `nullable` adds a clear button (a real button labelled `ui.action.clear`) that sends `null` or `[]`; `disabled`, `readonly`, `required`, errors under the field; a masked select shows its mask as readonly text.
- `meta.ignored` (Q13): a small notice above the table lists each dropped query parameter (`param` or `param=value`) with its reason, as escaped text; closing it hides that list until the server reports another one.
- Renderer dictionary (`rendererDictionaries`) for keys the spec dictionaries do not have yet: `ui.table.ignored.title` and `ui.table.ignored.{unknown,masked,not_allowed,disabled}` in `en`, `uk` and `ru` (Georgian falls back to English). It sits below the spec dictionary of each locale, the app messages and `xk.i18n`.
- Mock host: `/table/full` has a row link `open` and the fixture's `archive` action; `POST /_xk/table/admin.items/buttons/archive {rowKey}` answers an Inertia visit with a 303 and a toast, a JSON client with a `buttonResponse`, and 422, 404 and 403 (every 13th row) like a backend. Table visits read the flash cookie.
- The command and field fixtures of `0ed35ec` are vendored (`fixtures/command`, `fixtures/field`).
- README: what npm 11 writes into `package-lock.json` for a git dependency (`git+ssh://...`), which spec forms install over HTTPS with `prepare`, why the codeload tarball URL does not work, and the `url.insteadOf` rewrite for CI.

#### Changed

- `XitekitDialog` renders no empty body when it gets no default slot.

### Changed (breaking)

- Spec bumped to `xitekit-spec` 0.3.0-alpha.0 (`0ed35ec`), a breaking release of the contract. `spec.lock` and `vendor/xitekit-spec` are re-pinned; the dashboard, page, table, table-data and common URL fixtures are vendored too. What changes for a backend:
  - Redirects the renderer follows (save and auth answers, `page.redirectAfterSave`) and client action `url` must be a spec `localHref` (an app path). Bare `?query` / `#fragment` references and same-origin absolute URLs are no longer followed.
  - Save endpoints must match the segment-wise `endpoint` rule (no `%`, no trailing `/`, never `/`); the update target is exactly `endpoint + "/" + encodeURIComponent(String(model.key))` and must be a `localHref` (D25). A string key with `/` or `\`, `.` or `..` is never put into a URL.
  - `auth.*` preset forms always render in the `auth` layout (D18), which has no topbar.
  - `props.errors` carries one string per key (D23); lists are still read.
  - Notification `url` is `localHref` only (D21).
  - Preset forms without `submit.label` use the D15 dictionary labels (`auth.register.submit`, `auth.profile.save`, ...) instead of `ui.action.submit`; new-password inputs without `label` use `ui.password.new`.

### Added

- `dashboard` page kind (D14), registered by default: title or `ui.dashboard.title`, description, grid of `grid.cols` columns, `stat` widgets (D19 values formatted with the display locale, deltas with direction label and tone, safe links) and read-only `table` widgets, embedded or lazy. Lazy widgets load with a plain JSON `GET` under `/_xk/` with `X-Xitekit: 1`, check the URL (`safeWidgetUrl`) before any request and the answer shape (row keys included) after it, and show loading, error with retry, forbidden, not found and empty states. Each widget table keeps its own `table.id` (D17).
- `table` page kind (D16), registered by default: the schema in `schema`, the rows in prop `data`. Search (`search`, `search[field]` on the allowlist, `strict=1`), sort, the spec filter types and pagination are Inertia partial visits of the page URL (`only: ["data"]`, `preserveState`, `preserveScroll`, `replace`) with the §8.1 query string; the controls follow `data.meta` and every new `data` prop. The visit URL keeps the page path and its own parameters and is checked as a whole (`localHref`) before it is sent. 422 filter messages, 401/419 to `onSessionExpired`, loading, empty, no-results and error-with-retry states. A schema or data that breaks the contract (row keys included) shows an error and no rows.
- Async filter options: `GET {endpoint}/options/{name}?search=&limit=` at the D25 target (plain JSON, `X-Xitekit: 1`), answer checked against `options.schema.json` (`loadFilterOptions`, `readOptionsResponse`).
- Table cells: number, percent and id formats, date and datetime in the display locale, relation items with their own safe links, media (app paths and `http(s)` only), link columns as link or button (`_blank` with `noopener noreferrer`), prefix, suffix, icon and tooltip decorations, stack columns.
- Lazy dashboard table widgets turn on the controls their `features` enable (D14): the query goes to `GET {url}?{query}` (plain JSON), checked as a whole; embedded widgets stay read-only. Dashboard widgets and table pages share `XitekitTableView`. A failed query reload keeps the rows and controls and shows the failure above them: 422 messages (`getJson` now parses the body of a 422), a refusal for a URL that fails the check, an error with a retry of that request otherwise; the controls go back to the rows on screen.
- Rapid table changes: while a visit or widget reload is on its way its query is the base of the next change, and a typed but unsent search term goes with any other change, so a second filter, a sort then a page, or a term then a filter are never lost to the cancelled request.
- A table page stops showing `props.errors` once newer rows arrive in a partial answer without `errors` (Inertia keeps the old prop); an answer with its own `errors` is shown as it is.
- Text typed but not yet applied in a text, number or date filter survives the answer to a visit on its way: only the filters whose value changes are rebuilt. "Clear all" and `resetOnChange` drop typed text of the filters they clear.
- Filter choices keep `option.disabled` (declared and async); a failed async options load is tried again when the menu opens.
- Query helpers: `tableControls`, `queryFromMeta`, `queryPairs`, `encodePairs`, `tableVisitTarget`, `widgetQueryTarget`, `optionsTarget`, `featureGates`; `getJson` for plain-JSON GETs.
- Mock host: `/table/full`, `/table/minimal` and `/page/table` with search, sort, filters and pagination over synthetic rows, `meta.ignored` reasons (Q13), 422 for a filter value outside the filter, async options with `cursor`; lazy widgets answer only the parameters their `features` enable.
- `createXitekit({ onSessionExpired })`: called when a plain-JSON call answers 401 or 419 (default `router.reload()`).
- `X-Xitekit: 1` (D24), `Accept: application/json` and the XSRF token on every plain-JSON call the renderer makes (`xitekitHeaders`); the locale switch uses it.
- Auth links (D21): `links.forgot` / `links.register` on `auth.*` presets, rendered only when present and a `navHref` (app path or `https://` without userinfo), navigation only.
- URL helpers for the 0.3.0 rules: `safeLocalHref`, `safeNavHref`, `safeWidgetUrl`, `isSafeKey`, `computedTarget` (D25), `notificationHref` (D21).
- Mock host: dashboard fixtures (`/dashboard/<name>`), whole Xitekit page fixtures (`/page/<name>`), lazy widget endpoints answering the `tableWidgetResponse` fixture, a states dashboard (`/mock/dashboard-states`), 400 for plain `/_xk/` requests without `X-Xitekit: 1`, the `auth` layout for `auth.*` presets, login → dashboard.
- Tests: every valid dashboard fixture rendered, lazy widget success and failures, missing header, hostile widget URLs and row keys, D17 ids, and every invalid dashboard, page and auth-links fixture rendered without an unsafe request, link or echoed password.

- Development builds of the host (`import.meta.env.DEV`, kept as is in `dist`) warn once when an `auth.*` preset arrives with another layout kind; the page still renders in `auth` (D18).

### Fixed

- Security: a cell of a masked column that arrives without `masked: true` shows nothing (fail closed) instead of its value; masked columns get no search field, sort or filter.
- Forms: a `kind: "form"` payload without a `fields` list shows an error instead of crashing.
- Tables: `number` and `number_range` filters send their value (Nuxt UI's number input emits numbers; the filter read only strings and a range threw).
- Tables: a value with a lone UTF-16 surrogate refuses the URL instead of throwing (`encodePairs` and the target builders return `undefined`); the options search is cut at 255 code points, never inside a surrogate pair, and the options spinner always stops.
- Masked stats and cells carry `data-xk-masked=""` (no value).
- Page props outside the contract (`old`, `values`, a payload under another name) no longer fall through to the DOM as attributes.
- Dashboard table widgets follow new props on a preserve-state visit (`router.reload()`, polling): embedded widgets show the new rows (and newly masked cells) without a request; lazy widgets load again only when their `url` changes, so the session-expiry reload cannot loop. The expired state offers a retry.
- Security: a stat carrying a `masked` key (invalid per spec) shows a dash and no delta, never its figure.
- Security: a stat whose value is outside the D19 encodings (a mask string, `"128"`, ...) shows no delta either; a delta is shown only next to a formatted value.
- Security: `masked` fails closed on fields and table cells: any value other than `false` or absent (`1`, `"true"`, `null`) counts as masked. New export `isMasked`.
- Dashboard: an empty `title` falls back to `ui.dashboard.title`; a zero `up`/`down` delta is shown as flat without an arrow; a payload without `widgets` shows an error instead of the empty state.

### Earlier in this release (R1.3a)

#### Added

- Pin `xitekit-spec` 0.2.0-alpha.0 (`8a5f6a1`) and vendor its TS types, i18n dictionaries and the fixtures the renderer uses into `vendor/xitekit-spec` (`npm run sync:spec`); `check:spec` also verifies the vendored copy byte for byte.
- Page renderer: `createXitekit()` Vue plugin with `resolve()` for `createInertiaApp`, an explicit registry (`defineRegistry`), the `Xitekit` page that dispatches on `schema.kind`, and a visible error for unknown kinds or missing schemas.
- Layouts `guest`, `app`, `auth` and `error` with Nuxt UI (`UDashboard*`, `UHeader`, `UMain`, `UNavigationMenu`, `UBreadcrumb`, `UColorModeButton`, locale switcher, toasts from `xk.notify`), menu, breadcrumbs and topbar from shared props, and `XitekitDialog` (UModal or UDrawer from spec `ModalOptions`).
- i18n from the spec dictionaries (`en`, `uk`, `ru`, `ka`) with a minimal translator; the server dictionary in `xk.i18n` wins.
- `form` kind for auth and profile presets and simple forms: `text`, `textarea`, `boolean`, `checkbox` and `radio` fields, `{values}` save requests, Inertia errors and spec 422 `validation-error` bodies on the fields.
- Mock host serves the auth and form fixtures as Inertia pages (`/auth/<name>`, `/form/<name>`), a 404 error page, the locale switch and spec-shaped save answers.
- Vitest component tests (happy-dom) that mount every valid auth and form fixture.
- `docs/inertia-compat.md`: what the pending check against `inertia-laravel-rust` 0.1.1 will cover.
- Git installs build the library: a `prepare` script runs `vite build`, so `github:xitedev/xitekit-vue#<sha>` ships a usable `dist/`. README covers pinning, peers, `allowScripts`, `ui({ router: 'inertia' })` and the Tailwind `@source`.

#### Fixed

- Security: save and auth redirects are followed only to same-origin app paths (`safeRedirect`); anything else (`//host`, `/\host`, `javascript:`, `data:`, other origins, control characters) is not followed and shows the form error alert. `window.location.assign` is no longer used.
- Security: server links (menu, breadcrumbs, back, brand link and logo, topbar url actions, user avatar) are rendered only when they pass the spec `href` rules (`safeHref`); only an allowlist of plain input attributes from `field.attrs` is bound (`aria-*`, `data-*`, `inputmode`, `pattern`, `title`, `spellcheck`, `autocapitalize`, `autocorrect`, `enterkeyhint`, `dir`, `lang`, `tabindex`, `accept`; compared case-insensitively). Handlers, `style`, the attributes the renderer binds itself and the Nuxt UI component props (`as`, `model-modifiers`, `default-value`, ...) are dropped, so attrs can neither override the input bindings nor change the component (for example trim a password). A masked field gets no server attrs at all.
- Security: form values are sent only to a same-origin app path. The check (`safeEndpoint`) runs on `form.endpoint` and on the URL actually sent after the model key is appended, and refuses `//`, `/\`, empty and dot segments, backslashes, control characters and percent-encoded dots, slashes, backslashes and control characters (also double-encoded). Redirects with such encoded characters in their path are not followed either.
- Security: password inputs (`inputType: password`, and `currentPassword: true` fields whatever their `inputType`) start empty whatever `values` carries, and are cleared after every save outcome on every form: success, 422, 409, 419, other 4xx/5xx, a 2xx that is not a save answer, a network error, a save cancelled by another visit and a refused save URL.
- Forms: no form state carries over between pages. Save visits use `preserveState: 'errors'`, the kind component is keyed on the schema identity and page path, values are re-initialised when the schema changes, and passwords are cleared after a successful save.
- Forms: `page.redirectAfterSave` is followed after a save answer without a redirect; a successful save whose redirect is refused shows the success toast and a warning alert instead of the error alert; Inertia error pages returned by a save are rendered; a 419 reloads the page props.
- Forms: `translatable` fields show a visible "not supported yet" notice instead of an empty input that replaced the `{locale: text}` value with a string; the value is sent back unchanged, and `name.<locale>` errors are shown under the notice.
- Forms: validation errors that no rendered field shows (a hidden `token` input, a hidden field, `values.email`, an unknown key) are listed, as text, in the form's error alert instead of being dropped; field errors of an earlier attempt are cleared after a successful JSON save.
- Forms: masked `boolean`, `checkbox` and `radio` fields are readonly (masked fields of every type are passed `readonly: true`); a modal create form without `can.save` has no open button, and a modal edit form without it opens with "Show" instead of "Edit".
- Security: redirects with whitespace anywhere in their path (`/a b`, `/ /x`, non-breaking spaces) are not followed.
- i18n: an app's `en` messages no longer hide the built-in translation of the user's locale.
- Toasts from `xk.notify` are shown once per tab (bounded id set, mirrored to `sessionStorage`), not again on back/forward.
- Accessibility: no nested `<nav>` or `<main>`, one `<h1>` per app page; error pages set the document title and keep Nuxt UI's "Back to home" label. Forms without `can.save` are readonly.
- Mock host: page JSON containing `$'` / `$&` is injected verbatim; saves answer the canonical 303 protocol; a malformed `Referer` no longer leaves a save request hanging.
- `check:scrub` passes `rg` an explicit path, so it no longer waits on stdin in non-interactive shells.
- gitleaks: ignore the `generic-api-key` false positive on the `fixtures/auth` entry in `VENDOR_PATHS` (`.gitleaksignore` for the old commit, inline `gitleaks:allow` on the current line).

### Previous (R1.1)

- Scaffold the unpublished `@xitedev/xitekit` 0.0.0 Vite library (Vue 3.5, Inertia v3, Nuxt UI v4, Tailwind 4).
- Pin `xitekit-spec` in `spec.lock` and check the schema bundle hash in CI.
- Add `playground/vue-mock` with a mock Inertia host and a Nuxt UI hello page.
- Add CI for lint, typecheck, Vitest, library build, license-check, gitleaks, and a source scrub.
- Tighten mock-host 404s, spec/license/scrub gates, playground typecheck, and the library version shown on the hello page.
