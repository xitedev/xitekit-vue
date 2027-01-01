# Contract map (vue)

One row per spec decision from D35 on: the decision, its schemas and fixture directories in the spec, and the renderer files that implement it (files that cite the decision number). `—` in the vue column means the decision has no renderer duty of its own (a backend rule, a case-DSL rule, or behaviour covered by a general component), or the code does not cite the number yet. Read the decision itself in `xitekit-spec/docs/decisions.md` and the schemas in `xitekit-spec/schema/`. This repository vendors the generated types (`vendor/xitekit-spec/types/index.d.ts`) and the fixtures it tests against (`vendor/xitekit-spec/fixtures/`). Rust types live in xitekit-rs (`crates/xitekit-core/src/`).

`npm run check:agents` fails when a backticked repository path below is missing, and (with the pinned spec at hand) when a spec decision from D35 on has no row or a row names no spec decision. After a repin, list the files that cite a new decision with `node scripts/check-agents.mjs --print-vue D<n>`; rows for code that does not cite its decision number are kept by hand.

| Decision | Title | Schemas (spec `schema/`) | Fixtures | Vue |
|---|---|---|---|---|
| D35 | Boolean filter: three states | `filter.schema.json` | `fixtures/filter/` | `src/table/query.ts`, `src/table/TableFilters.vue` |
| D36 | Filter `default`: validated by the server when it builds the schema, applied by the server when the parameter is missing | — | `fixtures/filter/` | `src/table/TableView.vue`, `src/table/query.ts` |
| D37 | Blank filter values | `search.schema.json` | — | `src/form/stringList.ts`, `src/table/query.ts` |
| D38 | `meta.filters` reports the typed state | `common.schema.json`, `filter.schema.json`, `table-data.schema.json` | `fixtures/table-data/` | `src/table/query.ts` |
| D39 | Global `action` commands | `command.schema.json` | `fixtures/command/` | `src/detail/DetailRenderer.vue`, `src/table/TableView.vue`, `src/table/commands.ts`, `src/table/useTableCommands.ts` |
| D40 | Answers to row and global action calls | `command.schema.json`, `common.schema.json`, `page.schema.json`, `validation-error.schema.json` | `fixtures/command/`, `fixtures/common/`, `fixtures/page/`, `fixtures/validation-error/` | `src/dashboard/TableWidget.vue`, `src/detail/DetailRenderer.vue`, `src/table/TableView.vue`, `src/table/commands.ts` … |
| D41 | Filter query rules | `filter.schema.json`, `search.schema.json`, `table.schema.json`, `table-data.schema.json` | — | `src/table/query.ts`, `src/layouts/paletteSearch.ts` |
| D42 | `perPage` and the options request | `options.schema.json`, `table-data.schema.json` | — | `src/table/query.ts`, `src/table/TableFilters.vue` |
| D48 | Invalid filter values and Inertia visits | `case-request.schema.json`, `page.schema.json`, `validation-error.schema.json` | `fixtures/page/` | `src/table/query.ts` |
| D43 | Commands in the renderer | `command.schema.json`, `common.schema.json`, `table.schema.json`, `table-data.schema.json` | `fixtures/command/`, `fixtures/common/` | `src/table/commands.ts` |
| D44 | The `meta.ignored` notice and its dictionary keys | `table-data.schema.json` | — | `src/table/ignored.ts` |
| D45 | Values of a `select` field | `field.schema.json` | — | `src/form/model.ts` |
| D46 | Two confirmations | `auth.schema.json`, `common.schema.json`, `form.schema.json`, `layout.schema.json` | — | — |
| D47 | Response headers and rate limits in the case DSL | `case-input.schema.json`, `case-protocol.schema.json` | — | — |
| D49 | Proposal, not a decision: a detail page and richer stat values | `command.schema.json` | — | — |
| D50 | Rate limits beyond submits; the throttle key; a kept email | `common.schema.json`, `validation-error.schema.json` | `fixtures/common/`, `fixtures/page/` | `src/chart/ChartWidget.vue`, `src/dashboard/StatWidget.vue`, `src/dashboard/TableWidget.vue`, `src/dashboard/lazy.ts` … |
| D51 | Form rules for renderers and backends | `field.schema.json`, `form.schema.json`, `page.schema.json` | — | `src/form/model.ts` |
| D52 | Reorder request failures | `common.schema.json`, `table.schema.json` | — | — |
| D53 | Text corrections to earlier decisions | — | `fixtures/case-protocol/` | `src/table/query.ts` |
| D54 | Detail page kind | `detail.schema.json`, `page.schema.json`, `table-data.schema.json` | `fixtures/detail/`, `fixtures/page/` | `src/dashboard/WidgetGrid.vue`, `src/detail/DetailRenderer.vue`, `src/detail/FieldsBlock.vue`, `src/detail/model.ts` … |
| D55 | Stat value types | `common.schema.json`, `dashboard.schema.json` | `fixtures/dashboard/` | `src/dashboard/StatWidget.vue`, `src/dashboard/stat.ts` |
| D56 | Lazy stats | `dashboard.schema.json` | `fixtures/dashboard/` | `src/dashboard/StatWidget.vue`, `src/dashboard/lazy.ts` |
| D57 | Integer keys are safe integers | `common.schema.json` | `fixtures/command/`, `fixtures/common/`, `fixtures/detail/`, `fixtures/form/` … | — |
| D58 | Dependency values in an options request | `common.schema.json`, `options.schema.json` | `fixtures/options/` | `src/form/child.ts`, `src/form/modal.ts`, `src/table/query.ts` |
| D59 | Modal commands: load, save, refresh | `common.schema.json`, `form.schema.json` | `fixtures/command/`, `fixtures/common/`, `fixtures/form/` | `src/detail/DetailRenderer.vue`, `src/form/ModalCommandDialog.vue`, `src/form/ModalForm.vue`, `src/form/fields/AsyncSelectField.vue` … |
| D60 | `tags` and `text_list` values | `field.schema.json`, `form.schema.json` | `fixtures/field/` | `src/form/fields/TagsField.vue`, `src/form/fields/TextListField.vue`, `src/form/model.ts`, `src/form/stringList.ts` |
| D61 | `nullable` on every filter type | — | `fixtures/filter/` | `src/table/query.ts`, `src/table/TableFilters.vue` |
| D62 | Default widget `span` | — | `fixtures/dashboard/` | `src/dashboard/model.ts` |
| D63 | `attrs` on `select` and `async_select` | `common.schema.json` | `fixtures/field/` | `src/form/fields/SelectField.vue`, `src/security/attrs.ts` |
| D64 | `delta.label` | `dashboard.schema.json` | `fixtures/dashboard/` | `src/dashboard/format.ts`, `src/dashboard/lazy.ts` |
| D65 | Layout without `shared.xk.layout` | `layout.schema.json` | `fixtures/shared-props/` | `src/head.ts`, `src/layouts/chrome.ts` |
| D66 | Who issues and rotates `state.token` | `common.schema.json`, `validation-error.schema.json` | — | `src/form/child.ts`, `src/form/fields/FileField.vue`, `src/form/generate.ts`, `src/form/useSchemaForm.ts` … |
| D67 | `model.version` | `form.schema.json` | `fixtures/form/` | `src/form/modal.ts`, `src/form/model.ts`, `src/form/useSchemaForm.ts` |
| D68 | Numbers, display links, machine checks, partial `errors`, reorder bound | `common.schema.json`, `diff.schema.json`, `field.schema.json`, `filter.schema.json` … | `fixtures/common/`, `fixtures/dashboard/`, `fixtures/field/`, `fixtures/form/` … | `src/chart/model.ts`, `src/dashboard/StatWidget.vue`, `src/dashboard/format.ts`, `src/form/fields/TextField.vue` … |
| D69 | Upload answer and the value of `file` and `media_gallery` | `form.schema.json`, `upload.schema.json`, `validation-error.schema.json` | `fixtures/field/`, `fixtures/upload/` | `src/form/fields/FileField.vue`, `src/form/model.ts`, `src/form/upload.ts`, `src/form/resolve.ts`, `src/form/useSchemaForm.ts` … |
| D70 | The record of a live validation | `common.schema.json`, `validation-error.schema.json` | `fixtures/form/` | `src/form/useSchemaForm.ts`, `src/form/validate.ts` |
| D71 | Translatable values of every field type | `field.schema.json` | `fixtures/field/`, `fixtures/form/`, `fixtures/validation-error/` | `src/form/FormBody.vue`, `src/form/fields/TranslatableField.vue`, `src/form/model.ts`, `src/form/resolve.ts` |
| D72 | Widget state in the page URL | `case.schema.json`, `dashboard.schema.json` | `fixtures/dashboard/`, `fixtures/widget-query/` | `src/dashboard/TableWidget.vue`, `src/dashboard/history.ts`, `src/dashboard/model.ts`, `src/detail/model.ts` … |
| D73 | Child forms, the `parent` handle and the unsaved-changes guard | `common.schema.json` | `fixtures/command/`, `fixtures/common/`, `fixtures/form/`, `fixtures/page/` | `src/form/LeaveConfirm.vue`, `src/form/ModalCommandDialog.vue`, `src/form/ModalForm.vue`, `src/form/child.ts` … |
| D74 | Security model chapter, a secret shown once, serialized widget queries | `form.schema.json` | `fixtures/form/`, `fixtures/page/`, `fixtures/widget-query/` | `src/dashboard/history.ts`, `src/form/ModalCommandDialog.vue`, `src/form/RecoveryCodesDialog.vue`, `src/form/SecretDialog.vue` … |
| D75 | Menu badge counts through the notifications poll | `common.schema.json`, `notifications.schema.json` | `fixtures/notifications/` | `src/layouts/AppLayout.vue`, `src/layouts/chrome.ts`, `src/notifications/NotificationsBell.vue`, `src/notifications/inbox.ts` … |
| D76 | TOTP two-factor: the sign-in challenge, recovery codes and the profile settings | `auth.schema.json`, `common.schema.json`, `form.schema.json` | `fixtures/auth/` | `src/form/FormBody.vue`, `src/form/FormRenderer.vue`, `src/form/RecoveryCodesDialog.vue`, `src/form/TwoFactorSettings.vue` … |
| D77 | Detail pages built from typed blocks, header status and meta | `common.schema.json` | `fixtures/detail/`, `fixtures/page/` | `src/detail/ActivityBlock.vue`, `src/detail/DetailBlocks.vue`, `src/detail/DetailHeader.vue`, `src/detail/DetailRenderer.vue` … |
| D78 | Chart widget: ten kinds, a value-only data contract, live refresh | `dashboard.schema.json` | `fixtures/dashboard/`, `fixtures/detail/` | `src/chart/ChartWidget.vue`, `src/chart/format.ts`, `src/chart/model.ts`, `src/chart/options.ts` … |
| D79 | Server search of the command palette | `shared-props.schema.json` | — | `src/context.ts`, `src/detail/activity.ts`, `src/layouts/paletteSearch.ts`, `src/layouts/parts/CommandPalette.vue` |
| D80 | `table.createForm`, `table.editForm` and `filter.fillOnCreate` | — | `fixtures/table/` | `src/form/modal.ts`, `src/table/TableView.vue` |
| D81 | Server value generators (`field.generator`) | `form.schema.json` | — | `src/form/fields/TextField.vue`, `src/form/generate.ts`, `src/form/useSchemaForm.ts` |
| D82 | Realtime channels: run progress and notifications | `command.schema.json`, `notifications.schema.json` | — | `src/context.ts`, `src/notifications/NotificationsBell.vue`, `src/plugin.ts`, `src/realtime.ts` … |
| D83 | Dictionary keys of the chart table view | — | — | `src/chart/options.ts` |
| D84 | `rulesClient` vocabulary | `field.schema.json` | `fixtures/form/`, `fixtures/notifications/`, `fixtures/shared-props/`, `fixtures/table/` | `src/form/FormBody.vue`, `src/form/rules.ts`, `src/form/useSchemaForm.ts` |
| D85 | Page tabs | `layout.schema.json` | — | `src/layouts/pageLinks.ts`, `src/layouts/parts/PageNav.vue` |
| D86 | Server-driven user menu | `menu.schema.json` | — | `src/layouts/pageLinks.ts`, `src/layouts/parts/UserMenu.vue` |
| D87 | One-click actions are confirmed by default | — | — | `src/table/CommandConfirm.vue`, `src/table/commands.ts`, `src/table/confirmGrace.ts`, `src/table/protocol.ts` |
| D88 | Time zone and hour cycle for instants | `shared-props.schema.json` | — | `src/chart/format.ts`, `src/context.ts`, `src/dashboard/cells.ts`, `src/datetime.ts` … |
| D89 | Application version next to the brand | `layout.schema.json` | `fixtures/command/`, `fixtures/layout/`, `fixtures/menu/`, `fixtures/shared-props/` … | `src/layouts/parts/Brand.vue` |
| D90 | Stack, relations, counters, badge variants, click to filter, related tables | `column.schema.json` | `fixtures/column/`, `fixtures/table/`, `fixtures/table-data/` | `src/dashboard/CellBadge.vue`, `src/dashboard/TableCell.vue`, `src/dashboard/cells.ts`, `src/table/TableFilters.vue` … |
| D91 | Case DSL for sign-in flows: the two-factor rules as access cases | `auth.schema.json`, `page.schema.json` | — | — |
| D92 | `features.reorder`: row reordering in lazy table widgets | — | `fixtures/dashboard/`, `fixtures/detail/` | `src/dashboard/TableWidget.vue`, `src/dashboard/model.ts`, `src/http.ts`, `src/table/TableView.vue` … |
| D93 | Page tables reorder only in the default order, with on-screen keys | — | — | `src/http.ts`, `src/table/TableRenderer.vue`, `src/table/TableView.vue`, `src/table/useReorder.ts` |
| D94 | The record of `/resolve` and options requests | `common.schema.json`, `options.schema.json` | `fixtures/form/`, `fixtures/options/` | `src/form/fields/AsyncSelectField.vue`, `src/form/resolve.ts`, `src/form/useSchemaForm.ts`, `src/table/options.ts` … |
| D95 | Create forms opened from a detail page: `formRef.keyless` | `common.schema.json` | `fixtures/column/`, `fixtures/command/`, `fixtures/common/`, `fixtures/detail/` … | `src/detail/DetailRenderer.vue`, `src/form/modal.ts`, `src/table/commands.ts` |
| D96 | Row-specific confirmation text | `common.schema.json` | `fixtures/table-data/` | `src/table/commands.ts` |
| D97 | Created secrets stay single-line in 1.0 | — | — | — |
| D98 | What `$v` means | `common.schema.json` | `fixtures/form/` | — |
| D99 | Loading older entries of an activity block | `dashboard.schema.json`, `detail.schema.json` | `fixtures/detail/` | `src/detail/ActivityBlock.vue`, `src/detail/activity.ts`, `src/detail/model.ts` |
| D100 | Page commands on dashboards | `command.schema.json`, `dashboard.schema.json` | `fixtures/dashboard/` | `src/dashboard/DashboardRenderer.vue`, `src/table/commands.ts` |
| D101 | Options scoping as a required access case (SEC-1) | `case-input.schema.json`, `options.schema.json` | — | — |
| D102 | Live validation as a required access case (SEC-1) | `case-protocol.schema.json`, `validation-error.schema.json` | — | — |
| D103 | Resolve as a required access case (SEC-1) | — | — | — |
| D104 | Notifications and menu badges as a required access case (SEC-1) | `case-input.schema.json`, `notifications.schema.json` | — | — |
| D105 | Palette search as a required access case (SEC-1) | `case-input.schema.json` | — | — |
| D106 | No account enumeration on login, reset-link and reset as a required access case (SEC-1); palette trim corrected | `auth.schema.json`, `page.schema.json` | — | — |
| D107 | Enumeration-safe registration: a sign-up never signs in (open question 32) | `auth.schema.json` | — | — |
| D108 | Chart value axis: a fitted baseline for lines and scatter, tick precision | `dashboard.schema.json` | `fixtures/dashboard/` | `src/chart/axis.ts`, `src/chart/format.ts`, `src/chart/model.ts`, `src/chart/options.ts` |
| D109 | Phone as the account identifier: sign-up, sign-in by one-time code, reset | `phone.schema.json` | `fixtures/auth/`, `fixtures/page/` | `src/form/CodeResend.vue`, `src/form/FormRenderer.vue`, `src/form/codeTrail.ts`, `src/form/fields/TextField.vue` … |
| D110 | Live refresh of lazy stats (open question 5) | `dashboard.schema.json` | `fixtures/dashboard/`, `fixtures/detail/` | `src/chart/ChartWidget.vue`, `src/chart/refresh.ts`, `src/dashboard/StatWidget.vue`, `src/dashboard/lazy.ts` |
| D111 | Phone accounts as a required access case | `phone.schema.json` | — | — |
| D112 | The breaking batch before 1.0 | — | `fixtures/auth/`, `fixtures/command/`, `fixtures/dashboard/`, `fixtures/field/` … | `src/dashboard/model.ts`, `src/form/model.ts`, `src/form/resolve.ts`, `src/form/stringList.ts` … |
| D113 | `full` and `partial` masks | — | `fixtures/common/`, `fixtures/mask/` | `src/security/masked.ts`, `src/form/model.ts`, `src/form/fields/BooleanField.vue`, `src/form/fields/CheckboxField.vue`, `src/form/fields/RadioField.vue` |
| D114 | Non-geographic numbers with `country: null` | `field.schema.json`, `phone.schema.json` | `fixtures/auth/`, `fixtures/field/`, `fixtures/form/`, `fixtures/phone/` | `src/dashboard/cells.ts`, `src/form/fields/PhoneField.vue`, `src/form/phone.ts`, `src/form/resolve.ts` … |
| D115 | Renderers ignore unknown keys; unknown discriminators show a placeholder or fail closed | all schemas | `fixtures/dashboard/consumer/`, `fixtures/form/consumer/`, `fixtures/table/consumer/` … | `src/dashboard/UnsupportedWidget.vue`, `src/dashboard/cells.ts`, `src/form/model.ts`, `src/detail/model.ts` … |
| D116 | "Behaviour to adopt" after 1.0, case `since` | `case.schema.json` | access cases (not vendored) | — |
| D117 | Updates of CLDR, ICU, libphonenumber and ISO 4217 data | — | — | — |
| D118 | Release path | — | — | — |
| D119 | List and progress widgets | `dashboard.schema.json` | `fixtures/dashboard/` | `src/dashboard/ListWidget.vue`, `src/dashboard/ProgressWidget.vue`, `src/dashboard/listProgress.ts`, `src/dashboard/useLiveWidget.ts` |
| D120 | Relation loading and `include=` | — | — | nothing: `included` is ignored (D115) |
| D121 | Field groups and nested-field rules | `form.schema.json`, `field.schema.json` | `fixtures/form/` | `src/form/nested.ts`, `src/form/fields/GroupField.vue`, `src/form/fields/NestedFields.vue` |
| D122 | Repeater | `form.schema.json`, `field.schema.json`, `command.schema.json` | `fixtures/form/` | `src/form/fields/RepeaterField.vue`, `src/form/nested.ts`, `src/table/protocol.ts` |
| D123 | Wizard forms | `form.schema.json` | `fixtures/form/` | `src/form/FormBody.vue`, `src/form/ModalForm.vue`, `src/form/useSchemaForm.ts` |
| D124 | External search engine driver | `search.schema.json` | — | nothing: matching is the server's; an `engine` table simply sends no `strictToggle` |
| D125 | Document head metadata | `shared-props.schema.json`, `table.schema.json` | `fixtures/head/`, `fixtures/page/`, `fixtures/shared-props/`, `fixtures/table-data/` | `src/components/XitekitErrorPage.vue`, `src/head.ts`, `src/plugin.ts` |
| D126 | Case DSL for the security cases | `case.schema.json` | access cases (not vendored) | — |
| D127 | Error page props | `page.schema.json` | `fixtures/page/defs/errorProps/`, `fixtures/page/defs/errorPage/` | `src/components/XitekitErrorPage.vue`, `src/components/ErrorPageBody.vue`, `src/components/errorStatus.ts`; status 0 is the renderer's own offline page (`src/offline.ts`) |
| D128 | Upload tokens in the access cases; catalog key `form.validation.upload_invalid` | `case.schema.json`, `i18n/` | access cases (not vendored) | nothing new: a refused token is a `422` shown under the field like any other (`tests/file-fields.test.ts`); the key comes with the vendored catalogs |
| D129 | Catalogs in `en` and `uk` only | `i18n/` | — | `src/i18n/translator.ts` (already `en` and `uk` since XIT-231) |
| D130 | Media access | `case.schema.json` | access cases (not vendored) | nothing: the server serves the file; stored-file links use `rel="noopener noreferrer"` (`src/form/fields/FileField.vue`) |
| D131 | Child-form handles in the access cases | `case.schema.json` | access cases (not vendored) | nothing new: the handle goes only in `X-Xitekit-Parent` (`src/form/modal.ts`); `tests/child-forms.test.ts` checks no copy in the URL, storage, history (beyond the props as sent), DOM or console |
| D132 | Run polls and run channels in the access cases | `case.schema.json` | access cases (not vendored) | nothing: the renderer already polls and subscribes per D82 (`src/table/useBulkRun.ts`, `src/realtime.ts`) |
| D133 | Security headers and CORS in the access cases | `case.schema.json` | — | nothing: headers are the server's |
| D134 | Signed media URLs | `case.schema.json` | access cases (not vendored) | a media URL is used as given, never built; past its lifetime a failed read-only image refreshes the payload that carries it (D171, `src/mediaRefresh.ts`) |
| D135 | Session cookies, history clearing and secret answers in the access cases | `case.schema.json` | access cases (not vendored) | Inertia honours `clearHistory`; `listenForActor` (`src/layouts/actor.ts`, installed by `src/plugin.ts`) forgets the previous actor before a page of another actor or with `clearHistory` renders; `src/components/XitekitPage.vue` remounts the kind on a preserved visit. Secret dialog (§5): `src/form/SecretDialog.vue`, `src/form/ModalCommandDialog.vue`; `tests/actor-change.test.ts`, `tests/modal-commands.test.ts` |
| D136 | Table widget reorder in the access cases | `case.schema.json` | access cases (not vendored) | nothing new: widget reorder posts to the widget table's endpoint (`src/table/`, D92) |
| D137 | Notifications channel authorization in the access cases | `case.schema.json`, `notifications.schema.json#/$defs/settings` (amendment) | access cases (not vendored); `fixtures/notifications/defs/settings/invalid/` | amendment (0.8.0-alpha.0): `notificationsChannel` in `src/realtime.ts` refuses a run channel (`private-xk.run.`) and an encrypted channel (`private-encrypted-`), and the bell then only polls; the bell leaves its channel on an actor change (`tests/notifications.test.ts`, `tests/realtime.test.ts`) |
| D138 | Two-factor remember-device in the access cases | `case.schema.json` | access cases (not vendored) | nothing required; `remember_device` shows and is `true` only while the code input is shown (`src/form/FormRenderer.vue`); `tests/auth.test.ts` |
| D139 | The case DSL is frozen at version 1 | `case*.schema.json` | case fixtures (not vendored) | nothing: the renderer reads no case schema |
| D140 | External search engine scope in the access cases | `case-input.schema.json` | access cases (not vendored) | nothing: search engines are server-side (D124); the renderer only sends `search` |
| D141 | `include=` scope in the access cases | `case-input.schema.json` | access cases (not vendored) | nothing: the renderer never sends `include=` (D120 item 1) |
| D142 | Nested form fields in the access cases | `case-input.schema.json`, `case-protocol.schema.json` | access cases (not vendored) | nothing: nested fields render as D121 and D122 say (`src/form/nested.ts`) |
| D143 | Signed media URLs with a media library: stream or short redirect | `case-input.schema.json`, `case-protocol.schema.json` | access cases (not vendored) | nothing: media load as plain `img`/`video`/`audio` elements and links, which follow a `302` to storage; no `crossorigin`, no canvas `drawImage` or `Image`/`Audio` reads and only the locale `fetch` (`tests/security-model.test.ts`) |
| D144 | Detail page table widget reorder in the access cases | `case-input.schema.json` | access cases (not vendored) | nothing new: detail table widgets reorder as D92/D93 (`src/table/useReorder.ts`) |
| D145 | Relation lists and single relations in the access cases | `case-input.schema.json` | access cases (not vendored) | nothing: relation cells render what the server sends |
| D146 | Generator `422` and uniqueness suffix in the access cases | `case-input.schema.json` | access cases (not vendored) | nothing: a generator `422` shows under its input like any save error |
| D147 | Owner re-check on every call of an owner-scoped form | `case-input.schema.json` | access cases (not vendored) | nothing: owner-scoped form calls use the endpoint as given |
| D148 | Real palette cursors as a required access case | `case-input.schema.json` | access cases (not vendored) | nothing: palette cursors are opaque; `{modules: []}` ends the list (`src/layouts/paletteSearch.ts`) |
| D149 | Options search and record key as a required access case | `case-input.schema.json` | access cases (not vendored) | nothing: options `search` and `key` are sent as before (D41, D94) |
| D150 | Options dependency values as a required access case | `case-input.schema.json` | access cases (not vendored) | nothing: dependency values are sent as before (D58); empty options show empty |
| D151 | Values obtained by another actor in the access cases | `case-protocol.schema.json`, `case-request.schema.json` | access cases (not vendored) | nothing: runner rule |
| D152 | Engine-backed options as a required access case | `case-input.schema.json` | access cases (not vendored) | nothing: engine-backed options render as any options answer |
| D153 | A change of the running actor's access in the access cases | `case-request.schema.json` | access cases (not vendored) | nothing: refusals after an access change are handled as before (403/404 drop the widget or call) |
| D154 | Upload caps, the twin form, hidden file fields and list values as a required access case | `case-input.schema.json` | access cases (not vendored) | nothing: upload refusals show under the field or item index (`src/form/upload.ts`) |
| D155 | Two-factor setup with the server-generated secret in the access cases | `case-request.schema.json` | access cases (not vendored) | nothing new: the setup secret and URI stay in memory only (`src/form/TwoFactorSettings.vue`) |
| D156 | Notifications pages and one 404 as a required access case | `case-input.schema.json`, `case-request.schema.json`, `notifications.schema.json` | access cases (not vendored) | nothing: the bell asks `page` from 1 and stops at `hasMore: false` (`src/notifications/inbox.ts`) |
| D157 | Activity block re-checks and another block's cursor as a required access case | `case-input.schema.json` | access cases (not vendored) | nothing: an activity cursor is opaque; a 403/404 drops the block (`src/detail/ActivityBlock.vue`) |
| D158 | Recorded mail and the sign-up link in the access cases | `case-input.schema.json`, `case-protocol.schema.json` | access cases (not vendored) | nothing: server mail |
| D159 | Fresh per-request headers in the notifications twin comparison | `case-request.schema.json` | access cases (not vendored) | nothing: runner rule |
| D160 | A created secret as a required access case | `case-input.schema.json` | access cases (not vendored) | nothing new: a created secret shows once in the secret dialog, memory only (`src/form/SecretDialog.vue`) |
| D161 | Cursor and idle-session lifetimes in the access cases | `case-input.schema.json`, `case-request.schema.json`, `common.schema.json` | access cases (not vendored) | every plain-JSON `401`/`419` calls `onSessionExpired` (`src/table/callFeedback.ts` and each widget); an expired cursor (`{items: [], cursor: null}`, `{modules: []}`) ends the list; (`tests/stat-refresh.test.ts`, `tests/dashboard.test.ts`, `tests/detail-activity.test.ts`, `tests/palette.test.ts`, `tests/form-live-validate.test.ts`) |
| D162 | Sign-out in the access cases | `case-input.schema.json`, `case-request.schema.json` | access cases (not vendored) | `signOut` posts to the host route and follows its `303`; the sign-in page's `clearHistory` forgets the actor (`src/layouts/session.ts`, `src/layouts/actor.ts`) |
| D163 | Headers on every answer kind | `case-protocol.schema.json` | access cases (not vendored) | no inline scripts; the theme `<style>` takes `createXitekit({ cspNonce })` (that element only) (`src/theme.ts`, `tests/theme.test.ts`) |
| D164 | Media methods, no session, and the two `see` abilities | `case-request.schema.json` | access cases (not vendored) | nothing: media are plain elements and links (D143) |
| D165 | Detail blocks and media payloads in the access cases | `case-input.schema.json` | access cases (not vendored) | nothing: blocks and media cells render what the server sends |
| D166 | Child-form handles on every call, edit handles, sibling forms and the depth limit | `case-input.schema.json` | access cases (not vendored) | nothing new: the parent handle goes as a header on every child call, depth at most 3 (`src/form/child.ts`) |
| D167 | Lazy figures over hidden or masked values, and `no-store` on refreshing figures | — | — | nothing: refreshing figures are fetched as before; caching is the server's |
| D168 | A page visit with the signed-out session's cookies | — | access cases (not vendored) | nothing: Inertia follows the `302` to the sign-in page |
| D169 | `Origin: null` and a cookieless plain-JSON call | `case-request.schema.json` | access cases (not vendored) | nothing new: every plain-JSON `401` calls `onSessionExpired` (D161) |
| D170 | `settings.channel` on the page equals the authorized channel | `case-input.schema.json` | access cases (not vendored) | nothing: the bell subscribes to the channel the page names (`src/realtime.ts`, `src/notifications/NotificationsBell.vue`) |
| D171 | A signed URL lives at most 15 minutes | `case-input.schema.json` | access cases (not vendored) | a failed read-only media image refreshes its payload (a lazy table widget refetches, else a page reload), once per burst and at most every 5 minutes (`src/mediaRefresh.ts`, `tests/media-refresh.test.ts`) |
| D172 | Remember-device validity, actor binding and revocations | `case-request.schema.json` | access cases (not vendored) | nothing: the cookie is the server's |
| D173 | Two-factor counts, locks and the challenge document | `case-request.schema.json` | access cases (not vendored) | nothing new: a `429` with `Retry-After` disables the submit and counts down (`src/http.ts`) |
| D174 | Sign-in page head, robots and twin cookie names | `case.schema.json` | access cases (not vendored) | nothing: the head is applied as D125 says (`src/head.ts`) |
| D175 | An activity block that becomes unseen | `case-request.schema.json` | access cases (not vendored) | nothing new: a `404` on "load more" drops every entry of the block and says so (`src/detail/ActivityBlock.vue`) |
| D176 | The media endpoint's refusals pin `no-store` | — | access cases (not vendored) | nothing: caching is the server's |
| D177 | The two-factor challenge page's title, robots on sign-in redirects | `case.schema.json` | access cases (not vendored) | nothing: the document title follows D125 (`src/head.ts`) |
| D178 | The login submit limit as a case | `case.schema.json` | access cases (not vendored) | nothing new: a refused sign-in shows the message under `email`; a JSON `429` counts down |
| D179 | Every refusal cause on every child call | — | access cases (not vendored) | nothing new: a refused child call shows the error, the handle is not reused elsewhere (`src/form/child.ts`) |
| D180 | A created secret after a replayed create and in a new login session | — | access cases (not vendored) | nothing new: the one-time secret shows only in its dialog |
| D181 | Money and phone items in a detail fields block | — | access cases (not vendored) | nothing new: a detail value is a cell, `formatted` shown (`src/detail/model.ts`, `tests/detail-blocks.test.ts`) |
| D182 | Date, datetime and number items in a detail fields block | — | access cases (not vendored) | nothing new: `v` formatted by `cell.format` in the display locale (`src/dashboard/cells.ts`, `tests/detail-blocks.test.ts`) |
| D183 | The detail header status and meta | — | access cases (not vendored) | nothing new: a status without `color` is neutral; meta items are cells (`src/detail/DetailHeader.vue`, `src/detail/DetailValue.vue`) |
| D184 | Bracketed `include` forms and a masked empty related cell | — | access cases (not vendored) | nothing: the renderer sends no `include` |
| D185 | A status over a masked column is absent | `case-input.schema.json` | access cases (not vendored) | a header `status` with any key besides `text` and `color` (`masked`) is left out (`src/detail/model.ts`, `tests/detail-blocks.test.ts`) |
| D186 | The include cap counts only related rows in scope | — | access cases (not vendored) | nothing: the renderer sends no `include` |
| D187 | A wrong-token reset for a pending email answers like an unknown one | — | access cases (not vendored) | nothing: the reset page shows the server's message |
| D188 | An Inertia visit with `include` reads nothing | — | access cases (not vendored) | nothing: the renderer sends no `include` and reads no `included` |
| D189 | A full Inertia visit with `include` reads nothing | — | access cases (not vendored) | nothing: the renderer sends no `include` and reads no `included` |
| D190 | A document request with `include` reads nothing | — | access cases (not vendored) | nothing: the renderer sends no `include` |
| D191 | A successful second-factor check clears the failure count | — | access cases (not vendored) | nothing: the count is the server's |
| D192 | Names in `include` trimmed of Unicode White_Space | — | access cases (not vendored) | nothing: the renderer sends no `include` |
| D193 | Related rows only for the parents of the page | — | access cases (not vendored) | nothing: the renderer sends no `include` |
| D194 | A to-one relation in the include case | — | access cases (not vendored) | nothing: the renderer sends no `include` |
| D195 | A table over the created rows in the created-secret case | — | access cases (not vendored) | nothing new: the one-time secret shows only in its dialog |
| D196 | The challenge page's head is the login page's | — | access cases (not vendored) | nothing: the document head follows D125 (`src/head.ts`) |
| D197 | An Inertia submit of a secret form is refused | — | access cases (not vendored) | nothing new: secret forms save by plain JSON |
| D198 | Percent, time, boolean, email, uuid and id cells | — | access cases (not vendored) | nothing new: percent `v` is in percent units (`style: unit`), time shown as wall clock (`src/dashboard/cells.ts`, `src/dashboard/format.ts`) |
| D199 | A signed-in visit of a sign-in page | — | access cases (not vendored) | nothing: the redirect is the server's |
| D200 | The detail page of a created row in the created-secret case | — | access cases (not vendored) | nothing new |
| D201 | The child's edit save refuses a create handle | — | access cases (not vendored) | nothing new: the handle is not reused elsewhere (`src/form/child.ts`) |
| D202 | The child's edit ability | — | access cases (not vendored) | nothing: the ability is the server's |
| D203 | The edit save refuses a peer's and an earlier session's edit handle | — | access cases (not vendored) | nothing: the handle is the server's |
| D204 | The bodies of the child calls | — | access cases (not vendored) | nothing new (`src/form/child.ts`) |
| D205 | An edit handle reaches only keys inside the child's own scope | — | access cases (not vendored) | nothing: scope is the server's |
| D206 | Enum cells | — | access cases (not vendored) | nothing new: a cell's `text` shows before `v` (`src/dashboard/cells.ts`) |
| D207 | Enum cells in table rows | — | access cases (not vendored) | nothing new: a cell's `text` shows before `v` |
| D208 | Sorting and filtering a masked column, checked | — | access cases (not vendored) | nothing: the server refuses them |
| D209 | The global search term skips masked columns, checked | — | access cases (not vendored) | nothing: search is the server's |
| D210 | Signed URLs in media cells | — | access cases (not vendored) | nothing new: a media URL is shown as sent (D171 refresh, `src/mediaRefresh.ts`) |
| D211 | Signed URLs in media blocks | — | access cases (not vendored) | nothing new: as D210 |
| D212 | The header and values in the sections layout | — | access cases (not vendored) | nothing new: header and values are cells (`src/detail/DetailHeader.vue`) |
| D213 | A keyed load of a secret form | — | access cases (not vendored) | nothing: the load is the server's |
| D214 | A served `Range` on the media endpoint | — | access cases (not vendored) | nothing: media is loaded by the browser |
| D215 | Sign-in through an external identity provider | `auth.schema.json`, `form.schema.json` | `fixtures/auth/valid/login-providers.json`, `fixtures/auth/valid/profile-social.json`, `fixtures/auth/valid/profile-social-code-reauth.json`, `fixtures/auth/defs/socialResponse/` | `src/form/FormRenderer.vue`, `src/form/model.ts`, `src/form/social.ts`, `src/form/AuthProviders.vue`, `src/form/ProviderMark.vue`, `src/form/SocialSettings.vue`, `tests/social.test.ts` |
| D216 | A `Range` past the end of a media file | — | access cases (not vendored) | nothing: media is loaded by the browser |
| D217 | A served `Range` on a signed media URL | — | access cases (not vendored) | nothing: media is loaded by the browser |
| D218 | A reversed `Range` and one running past the end | — | access cases (not vendored) | nothing: media is loaded by the browser |
| D219 | The same on a signed URL | — | access cases (not vendored) | nothing: media is loaded by the browser |
| D220 | Suffix, open-ended and multi-range requests and `If-Range` on media | — | access cases (not vendored) | nothing: media is loaded by the browser |
| D221 | The same on a signed media URL | — | access cases (not vendored) | nothing: media is loaded by the browser |
| D222 | An Inertia sign-up in the mail case | — | access cases (not vendored) | nothing: the server checks it |
| D223 | A child's resolve and validate read their key through the child scope | — | access cases (not vendored) | nothing: the server checks it |
| D224 | A child's generate reads its key through the child scope | — | access cases (not vendored) | nothing: the server checks it |
| D225 | CSRF enforced in the access cases | — | access cases (not vendored) | nothing: an access case on the server; the renderer submits as before |
| D226 | CSRF on the challenge, sign-up and reset submits | — | access cases (not vendored) | nothing: an access case on the server; the renderer submits as before |
| D227 | CSRF on the forgot and code request submits | — | access cases (not vendored) | nothing: an access case on the server; the renderer submits as before |
| D228 | Flow detail block and waterfall chart | `detail.schema.json`, `dashboard.schema.json` | `fixtures/detail/valid/blocks-flow.json`, `fixtures/detail/invalid/flow-*.json`, `fixtures/dashboard/defs/chart/{valid,invalid}/waterfall*.json`, `fixtures/dashboard/defs/chartWidgetResponse/{valid,invalid}/waterfall*.json` | `src/detail/flow.ts`, `src/detail/FlowBlock.vue`, `src/detail/model.ts`, `src/chart/model.ts`, `src/chart/options.ts`, `src/chart/ChartWidget.vue`, `tests/detail-flow.test.ts` |
| D229 | CSRF on a readonly form save | — | access cases (not vendored) | nothing: an access case on the server; no renderer change |
| D230 | CSRF on sign-out | — | access cases (not vendored) | nothing: an access case on the server; no renderer change |
| D231 | CSRF on the phone code submit | — | access cases (not vendored) | nothing: an access case on the server; no renderer change |
| D232 | CSRF on the code reset submit | — | access cases (not vendored) | nothing: an access case on the server; no renderer change |
| D233 | Code pages visited before a request redirect | — | access cases (not vendored) | nothing: an access case on the server; no renderer change |
| D234 | A wrong code after a phone sign-up answers alike | — | access cases (not vendored) | nothing: an access case on the server; no renderer change |
| D235 | A repeated phone sign-up answers like the first | — | access cases (not vendored) | nothing: an access case on the server; no renderer change |
| D236 | A password change is an actor change (clearHistory) | — | access cases (not vendored) | nothing: an access case on the server; the server sends clearHistory and the renderer follows Inertia |
| D237 | Range on the signed URLs of cells and blocks | — | access cases (not vendored) | nothing: an access case on the server; no renderer change |
| D238 | Range on spliced, peer and expired signed URLs of cells and blocks | — | access cases (not vendored) | nothing: an access case on the server; no renderer change |
| D239 | Shaped ranges on another session's and expired signed URLs | — | access cases (not vendored) | nothing: an access case on the server; no renderer change |
| D240 | Ranges after a sign-out and an access change | — | access cases (not vendored) | nothing: an access case on the server; no renderer change |
| D241 | MCP consent page (`auth.consent`) | `form.schema.json`, `auth.schema.json` | `fixtures/auth/valid/consent*.json`, `fixtures/auth/defs/consentResponse/` | `src/form/consent.ts`, `src/form/ConsentPage.vue`, `src/form/FormRenderer.vue`, `src/form/model.ts`, `tests/mcp.test.ts` |
| D242 | MCP access in the profile (`profile.mcp`) | `form.schema.json`, `auth.schema.json` | `fixtures/auth/valid/profile-mcp*.json`, `fixtures/auth/defs/mcpResponse/` | `src/form/mcp.ts`, `src/form/McpSettings.vue`, `src/form/SecretDialog.vue`, `src/form/FormRenderer.vue`, `tests/mcp.test.ts` |
| D243 | MCP server security profile (`docs/security.md` §10) | — | — | nothing beyond D241 and D242: server rules (levels, tokens, OAuth, throttles, transport) |
| D244 | Idle-session warning (`xk.session`, `sessionStatus`) | `shared-props.schema.json` | `fixtures/shared-props/defs/sessionSettings/`, `fixtures/shared-props/defs/sessionStatus/`, `fixtures/shared-props/valid/app-session.json` | `src/layouts/idleSession.ts`, `src/layouts/parts/SessionTimeout.vue`, `src/layouts/AppLayout.vue`, `src/plugin.ts`, `tests/idle-session.test.ts` |
| D245 | Table export to CSV and XLSX | `table.schema.json` | `fixtures/table/defs/export/`, `fixtures/table/valid/export-views.json`, `fixtures/table/invalid/export-*.json` | `src/table/tableExport.ts`, `src/table/useTableExport.ts`, `src/table/TableExportButton.vue`, `src/table/TableView.vue`, `src/http.ts` (`getFile`), `tests/table-export-views.test.ts` |
| D246 | Saved table views | `table.schema.json` | `fixtures/table/defs/view*/`, `fixtures/table/valid/export-views.json`, `fixtures/table/invalid/views-*.json` | `src/table/views.ts`, `src/table/TableViewsMenu.vue`, `src/table/TableView.vue`, `src/table/TableRenderer.vue`, `src/http.ts` (`DELETE`, `cache`), `tests/table-export-views.test.ts` |
| D247 | NULLS last, a stable order and opt-in accent folding | `search.schema.json` | – | Server only: no renderer change (`SearchSpec.foldAccents` is not read by the renderer). |
| D248 | Development MCP server for coding agents | `dev-mcp.schema.json` | `fixtures/dev-docs/page/` | `scripts/lib/dev-docs.mjs`, `scripts/build-docs.mjs` (`docs.json`, the renderer docs index), `package.json` `xitekit.spec`; the server itself is the backend's. |
| D249 | Change log: the `changes` detail block | `detail.schema.json` (`changesBlock`, `changesItem`), `i18n/*.json` (`ui.changes.*`) | `fixtures/detail/valid/blocks-changes*.json`, `fixtures/detail/invalid/changes-*.json` | `src/detail/ChangesBlock.vue`, `src/detail/model.ts`, `src/detail/DetailBlocks.vue`, `tests/detail-changes.test.ts` |
| D250 | Change log: own events, notes and named logs | `change-log.schema.json` (`ownEvent`), `i18n/*.json` (`ui.changes.filter.log`) | — (backend rows; the `changes` block keeps its three events) | Nothing renderer-specific: the `log` filter is an ordinary table filter, an own event's `changes` block arrives as `updated` (`src/detail/ChangesBlock.vue`); the dictionary key comes with the vendored `i18n/*.json`. |
| D251 | Every command has an icon | `command.schema.json` (`icon` stays optional) | — | `src/table/commandMenu.ts` (`commandIcon` stand-in, `commandIconRtlClass`), `src/table/RowCommands.vue`, `src/detail/DetailCommands.vue`, `src/table/TableView.vue`, `tests/phone-commands.test.ts` |
| D252 | A formatting locale and numeric dates | `shared-props.schema.json` (`datetimeSettings.locale`, `dateStyle: numeric`) | `fixtures/shared-props/defs/datetimeSettings/valid/{uk-numeric,en-gb-numeric}.json`, `fixtures/shared-props/valid/app-datetime-locale.json` | `src/datetime.ts` (`formatInstant`, `dateLocale`), `src/dashboard/cells.ts`, `src/chart/format.ts`, `src/form/fields/DateTimeField.vue`, `tests/page-links.test.ts`, `tests/temporal-fields.test.ts` |
| D253 | Password confirmation before a protected call | `shared-props.schema.json` (`passwordConfirmation`), `form.schema.json` (preset `auth.confirm`) | `fixtures/auth/valid/{confirm,confirm-server-texts}.json`, `fixtures/shared-props/valid/app-password-confirmation.json` | `src/passwordConfirm.ts`, `src/http.ts` (`sendConfirmed`, `prompt`), `src/form/upload.ts`, `src/layouts/parts/PasswordConfirm.vue`, `src/layouts/AppLayout.vue`, `src/form/model.ts` (`formDescription`), `tests/password-confirm.test.ts` |
| D254 | Active sign-ins in the profile (`profile.sessions`) | `form.schema.json`, `auth.schema.json` | `fixtures/auth/valid/profile-sessions*.json`, `fixtures/auth/defs/sessionsResponse/` | `src/form/sessions.ts`, `src/form/SessionSettings.vue`, `src/form/XitekitSessionSettings.vue`, `src/form/FormRenderer.vue`, `src/datetime.ts` (`formatRelative`), `tests/sessions.test.ts` |
| D255 | Remembered browsers | `auth.schema.json` (`rememberedUntil` in `profile.sessions`), `i18n/*.json` (`auth.profile.sessions.remembered`) | `fixtures/auth/valid/profile-sessions*.json` | `src/form/sessions.ts` (`rememberedUntil`), `src/form/SessionSettings.vue`, `tests/sessions.test.ts`; the `remember` field of a sign-in form is an ordinary field and the token is the backend's. |
| D256 | Confirmation of a new browser (`auth.browser`) | `form.schema.json`, `auth.schema.json` (`browserResponse`), `i18n/*.json` (`auth.browser.*`) | `fixtures/auth/valid/browser*.json`, `fixtures/auth/invalid/browser-*.json`, `fixtures/auth/defs/browserResponse/` | `src/form/browser.ts`, `src/form/BrowserResend.vue`, `src/form/FormRenderer.vue`, `src/form/model.ts` (`isOneTimeCodeInput`), `src/form/fields/TextField.vue`, `tests/new-browser.test.ts` |
