# Backlog

Self-sufficient briefs for xitekit work. Finished briefs stay for history and carry a **Status** line; open work is in the task index. Paste one task into Claude Code (or follow it yourself). Do not treat this file as permission to merge, tag, or publish.

Related repositories: [xitekit-spec](https://github.com/xitedev/xitekit-spec), [xitekit-rs](https://github.com/xitedev/xitekit-rs). How this renderer talks to an Inertia backend: [`inertia-compat.md`](inertia-compat.md).

## Current state (as of 2026-12-13)

| Pin | Value |
| --- | --- |
| Pinned spec | `1.13.0` at `58d373329d282d887520aacf4b5216eb5a427cf9` (`spec.lock`, D35–D256) |
| Last pull request | #77 (`[XIT-228]`); since XIT-230 tasks are committed straight to `main` |
| Published | `@xitedev/xitekit` 1.0.0 to 1.9.0 on npm (trusted publishing since 1.0.1, XIT-325; 1.4.0 on spec 1.5.0, 1.5.0 on spec 1.6.0, 1.6.0 on spec 1.7.0, 1.7.1 on spec 1.9.0, 1.8.0 on spec 1.10.0, 1.9.0 on spec 1.12.0); 1.7.0 did not publish (its release run failed on the `Pack` step, which lacked `docs.json`); 1.10.0 (spec 1.13.0, D254–D256, XIT-601/604/607) is in `main`, not tagged yet. Unscoped alias `xitekit` 0.1.0 lives in `stub/` and publishes from `release.yml` `publish-stub` (XIT-546) |

Done: VUE-1 to VUE-65 (see the task index). The renderer side of every merged decision up to
D240 is in (D172–D214 and D216–D227, D229–D240 are access cases; only D185 brought a hardening, VUE-64; D215 brought the provider buttons and `profile.social`, VUE-65); decisions that are access cases or server duties only (D97, D98, D101 to D107, D120, D124,
D126, D128 to D134, D136 to D170) placed no duty on the renderer (D138 brought a hardening, D171 the media reload after a refused file, D163 the `cspNonce` option; the D137 amendment made the channel refusal a schema rule, VUE-56) (`CHANGELOG.md`, `docs/agents/contract-map.md`).
Earlier repins: XIT-087 (D35–D53) to XIT-119 (D68, breaking), then one task per spec minor up to
XIT-314 (0.8.0-alpha.24), then the 1.0.0 pin in the release commit (XIT-315), then 1.1.0 (XIT-353), then spec main after 1.3.0 (XIT-401), then spec main `190ac35` with D215 (XIT-405), then spec main `6c1bb00` with D228 (XIT-492), then spec 1.4.0 `7dfabfd` (XIT-510), then spec main `097c17b` with D241–D243 (XIT-523), then spec 1.5.0 `8e54b0c` (XIT-525), then spec 1.6.0 `b098b06` with D244 (XIT-550), then spec 1.7.0 `9018021` with D245–D247 (XIT-559), then spec 1.8.0 `98aede8` with D248 (XIT-566), then spec 1.9.0 `952394d` with D249 (XIT-574), then spec 1.10.0 `23ded45` with D250 (XIT-584), then spec main `52af8cf` with D251 and D252 (XIT-588, XIT-593), then spec main `213aeb0` with D253 (XIT-598), then spec 1.12.0 `530ae86` in the 1.9.0 release commit, then spec main `35fcef4` with D254 (XIT-601) and `1f83ddf` with D255 and D256 (XIT-604, XIT-607), then spec 1.13.0 `58d3733` in the 1.10.0 release commit.

Roadmap 1.0, vue items done, among others: CI for the self-hosted runner, manual runs only (VUE-35), repo
hygiene (VUE-36), peer ranges (VUE-37), document head (VUE-38), theme tokens (VUE-39),
accessibility (VUE-40), agent docs (VUE-41), list and progress widgets (VUE-42), groups,
repeaters and wizards (VUE-43), error pages (VUE-45, VUE-47), publishing preparation
(VUE-48; published later, XIT-315, XIT-325), Ukrainian self-review (VUE-50).

Waiting on others: the native-speaker review of `uk` (spec Q21, D129); CI turned on with a runner
(owner, `docs/ci.md`).

Motion for base interactions is done (XIT-140: CSS only, `createXitekit({ motion })`). The command palette is done (XIT-144: menu pages, page commands, recent pages; server search D79, XIT-180). Open: animated number counters. Design references for later full blocks: UI Stacks (uistacks.dev) and more the owner will send. Copy the style, never the code; check a source's licence before borrowing any asset. The "Not built in yet" list in `docs/guide/rendering.md` stays open. Re-read `origin/main` and the pinned
`vendor/xitekit-spec` before starting.

## How to run a task

1. Take **one** task from the index. If `Can start` is not "now", wait for the dependency.
2. Get a task id before you start. The coordinator issues the next free `XIT-NNN` and records it in the register in [xitedev/tasks](https://github.com/xitedev/tasks) (`REGISTER.md`). **Do not invent an `XIT-NNN`.**
3. Branch from a fresh `origin/main`: `xit-NNN-short-slug`.
4. Open a pull request titled `[XIT-NNN] …` (English body: What / Why / How verified / Deferred / Open questions). No private names, no AI trailers.
5. Review loop: fix, then re-review, until the review is **clean (0 blocker, 0 should)** before asking to merge.
6. Merge only on the owner's explicit word for that specific merge. Squash unless the owner says otherwise. No tags, no npm publish, no reserved package name, without a separate word. When you squash through the API, pass `commit_title` and a non-empty `commit_message` you wrote yourself, then check the resulting commit: GitHub's default squash message adds a `Co-authored-by` trailer for every PR commit author other than the squash commit's author.
7. Git identity **only in this repository** (never `git config --global`): `user.name=xitedev-cyber`, `user.email=364788883+xitedev-cyber@users.noreply.github.com`.
8. Commits: small conventional commits. No `Co-Authored-By`, `Made-with`, `Generated-with`, or similar trailers.
9. Never print environment secrets or access tokens.

## Security and contract checklist

Walk the whole `git diff origin/main...HEAD` against this list before every hand-off and before every push.

1. **URLs.** Every computed URL is validated as a whole (D25: `localHref` / `endpoint` / `navHref` / widget URL / options and button targets). Never request or navigate to a refused URL. Row keys stay safe. Do not weaken an existing guard.
2. **Passwords.** Inputs start empty, never from props or values, cleared on any failure (including a throttled 303 and a 429), never in preserved or history state (D20).
3. **Hidden and masked.** Hidden = absent from the DOM. `can.*` is respected. Masked data is never rendered unmasked, including in attributes. Reveal (VUE-2) shows a value only after a successful, authorized reveal response, and hides it again on demand.
4. **XSS.** No `v-html` with server data. Server texts (errors, confirm, labels, throttle messages, `meta.ignored`) render as escaped text only.
5. **Contract.** Follow the pinned spec exactly (`spec.lock` / `vendor/xitekit-spec`). After a D35+ repin, follow that new pin. No silent divergence: every place the spec is silent, or you chose a behaviour, goes into the PR body's Open questions (and, if you are asked for a questions file, there). Do not decide spec questions yourself and do not edit the spec repository.
6. **Tests.** Tests for every change, including negative and hostile cases. Fixture sweeps cover every new or changed vendored fixture the renderer can handle.
7. **Repin hygiene** (VUE-1, and any later pin): `spec.lock` (`version`, `commit`, `schemaSha256`) matches the spec commit; `vendor/xitekit-spec` is byte-identical (`npm run check:spec`); no hand-edited vendored file; every README / CHANGELOG / docs / src constant that names the pin is updated.
8. **Accessibility** unchanged or better; no new critical axe issues.
9. **Names and secrets.** No private application, company, host, or person names (say "a downstream app"). Fixtures and the mock host stay synthetic. Gitleaks (history and tree) and `npm run check:scrub` green. MIT-compatible dependencies only; dev and runtime dependencies pinned exactly, peers as `^major` ranges from the tested minimum (XIT-238); avoid new dependencies.

## Checks (every task)

`bash scripts/check-all.sh` runs every check locally (`npm ci`, `lint`, `check:spec`, `typecheck`, `test`, `build`, playground `build` and `typecheck:playground`, `check:licenses`, `check:scrub`, Playwright `e2e`, gitleaks over the history, the trailer check); `--no-e2e` skips the browser tests. CI (`ci`, `e2e`, `gitleaks` on the self-hosted runner) runs only when a maintainer starts it (docs/ci.md), so the local run is the gate. Locally also run gitleaks on the tree (`gitleaks dir` / `--no-git`).

```sh
npm ci
npm run lint && npm run typecheck && npm test && npm run build
npm run build -w @xitedev/xitekit-playground-vue-mock && npm run typecheck:playground
npm run check:spec && npm run check:licenses && npm run check:scrub
```

## Task index

| Id | Title | Priority | Dependencies | Can start |
| --- | --- | --- | --- | --- |
| VUE-1 | Repin to D35+ and implement the renderer side | P0 | XIT-077 merged on xitekit-spec `main` | Done (XIT-087; later repins XIT-094, XIT-093, XIT-110, XIT-113, XIT-114, XIT-118, XIT-119) |
| VUE-2 | Selection, bulk actions, reorder UI, reveal | P2 | — | Done (XIT-081) |
| VUE-3 | Remaining form field types | P2 | — | Partly done: `datetime`, `time`, `money`, `async_select` (XIT-082), `phone` (XIT-085), `tags` / `text_list` (XIT-110, D60), `rich_text`, `markdown`, `key_value`, `component` (XIT-120), `file`, `media_gallery` (XIT-122, spec D69); translatable editors, `text_list` order, money bounds (XIT-125), `async_select` `create` / `edit` (XIT-126). Done |
| VUE-4 | Browser E2E of the table and dashboard screens | P2 | — | Done (XIT-083) |
| VUE-5 | Notifications inbox, translatable fields, dependent fields, `kind: "modal"` commands, decorations | P2 | Widget polling is still open (spec still-open item 5) | Done: translatable and dependent fields (XIT-090), inbox and modal commands (XIT-093), `component` columns, decorations, row/column/cell `class` and CLDR patterns (XIT-123). command `class`, `description` and `size`, inline help text (XIT-128); async filter `cursor` (XIT-129); opt-in live `/validate` (XIT-132, record key XIT-138); translatable for every D71 type (XIT-137); datetime display patterns (XIT-136); gradient primary theme (XIT-139); polished auth pages and theme switch (XIT-142); default icons, offline icon set (XIT-143); motion for base interactions (XIT-140) |
| VUE-6 | Bulk actions in a right aside | P2 | — | Done (XIT-145, vue#43) |
| VUE-7 | Table filters redraw, global search only | P2 | — | Done (XIT-146) |
| VUE-8 | Several tables on one page, each with its own query in the URL | P1 | Spec decision (namespaced table query) and rs helpers | Done (XIT-147, spec D72) |
| VUE-9 | Child forms: open, prefill, return the created record, unsaved-changes guard | P1 | Spec D73 (spec XIT-152) | Done (XIT-148, with the D74 and D75 renderer duties) |
| VUE-10 | Main menu redesign on the server menu builder | P2 | rs builder exists (`Menu`, `MenuItem::can`); spec check for live badges | Done (XIT-149) |
| VUE-11 | Secure-by-default renderer audit for untrusted users (client cabinet) | P0 | Coordinated with spec and rs | Done (XIT-150) |
| VUE-12 | Main menu visual design pass | P1 | VUE-10 | Done (XIT-157, vue#50) |
| VUE-13 | Table footer: pagination, total, page size | P1 | — | Done (XIT-159, vue#51) |
| VUE-14 | Forms design pass: every field type, modal and edit page | P1 | — | Done (XIT-160, vue#52) |
| VUE-15 | Detail page from standard blocks | P1 | Part B: spec D77 (XIT-168), rs (XIT-169) | Done: part A (XIT-161, vue#54), part B (XIT-170, vue#55) |
| VUE-16 | Two-factor sign-in challenge and settings (D76) | P1 | spec D76 (XIT-164), rs (XIT-171) | Done (XIT-172, vue#56) |
| VUE-17 | Chart widget (D78) | P1 | spec D78 (XIT-165), rs (XIT-166) | Done (XIT-167, vue#57) |
| VUE-18 | Column format options and header icons | P1 | none | Done (XIT-175, vue#58) |
| VUE-19 | Accessibility and form helper strings | P1 | none | Done (XIT-176, vue#61) |
| VUE-20 | Reorder in widget and page tables (D92, D93) | P2 | spec 0.6.0-alpha.15 (XIT-189) | Done (XIT-177, vue#66) |
| VUE-21 | Renderer side of spec D79–D84 (palette search, fillOnCreate, generate, realtime, chart keys, rule vocabulary) | P1 | spec 0.6.0-alpha.10 (XIT-178) | Done (XIT-180): vue#60, vue#63 |
| VUE-22 | Renderer side of spec D85–D89 (page tabs, server user menu, default confirmation, time zone, brand version) | P1 | spec 0.6.0-alpha.11 (XIT-181, XIT-183) | Done (XIT-185, vue#64) |
| VUE-23 | Renderer side of spec D90 (column variants and interactions) | P1 | spec 0.6.0-alpha.12 (XIT-182) | Done (XIT-187, vue#65) |
| VUE-24 | Record key on resolve and field options (D94), keyless modal create forms (D95), row confirmation text (D96) | P1 | spec 0.6.0-alpha.18 (XIT-195, XIT-196) | Done (XIT-201, vue#67) |
| VUE-25 | Activity block load more (D99) | P2 | spec 0.6.0-alpha.20 (XIT-198) | Done (XIT-205, vue#68) |
| VUE-26 | Dashboard page commands (D100) | P1 | spec 0.6.0-alpha.21 (XIT-203) | Done (XIT-207, vue#69) |
| VUE-27 | Chart value axis: fitted line and scatter axes, `yScale`/`yMin`/`yMax`, distinct tick labels (D108) | P1 | spec 0.6.0-alpha.29 | Done (XIT-212, vue#72) |
| VUE-28 | Select actions (`create`, `edit`) as input-group addons of the select | P2 | none | Done (XIT-213, vue#71) |
| VUE-29 | Phone accounts: `phone` on auth forms, the `auth.otp` code page (D109) | P1 | spec 0.6.0-alpha.30 (XIT-210) | Done (XIT-223, vue#74) |
| VUE-30 | Live lazy stats: `refreshMs` (D110) | P1 | spec 0.6.0-alpha.31 | Done (XIT-222, vue#75) |
| VUE-31 | Repin 0.7.0-alpha.0, the breaking batch (D111, D112) | P1 | spec 0.7.0-alpha.0 (XIT-216) | Done (XIT-225, vue#76) |
| VUE-32 | Full and partial masks (D113) | P1 | spec 0.7.0-alpha.1 (XIT-217) | Done (XIT-228, vue#77) |
| VUE-33 | Non-geographic phone numbers (D114) | P1 | spec 0.7.0-alpha.2 (XIT-218) | Done (XIT-230) |
| VUE-34 | Ship only the en and uk locales | P1 | none | Done (XIT-231) |
| VUE-35 | CI for the self-hosted runner, manual runs only; `scripts/check-all.sh`; `docs/ci.md` (roadmap P1.3) | P1 | none | Done (XIT-236) |
| VUE-36 | Repo hygiene: `SECURITY.md`, `CONTRIBUTING.md`, stale README (roadmap P1.4) | P1 | none | Done (XIT-237) |
| VUE-37 | Peer dependencies as `^major` ranges, both ends tested (roadmap P4.3) | P1 | none | Done (XIT-238); `reka-ui` moved from an exact pin to `^2.11.0` in XIT-305 |
| VUE-38 | Document head (D125): title chain, managed meta tags, theme-colour swap, noindex on app and auth pages | P1 | spec 0.7.0-alpha.3 | Done (XIT-249) |
| VUE-39 | Theme token API, client-only (roadmap P3.5): radius, density, fonts, font size, shadows, colours per mode | P2 | none | Done (XIT-239) |
| VUE-40 | Accessibility (roadmap P4.1): axe in e2e (light and dark), keyboard tests and matrix, right to left | P1 | none | Done (XIT-240) |
| VUE-41 | Docs for coding agents (roadmap P5.1, vue part): AGENTS.md, llms.txt, docs/agents/, check:agents | P2 | none | Done (XIT-163) |
| VUE-42 | Spec 0.7.0-alpha.7: D119 list and progress widgets, D115 unknown keys and discriminators | P1 | none | Done (XIT-257). Deviations: an unknown decoration kind is dropped (no placeholder, the cell still shows); an unknown mask kind shows the server's mask text (the renderer never computes masks). Follow-up done in XIT-280: StatWidget on `useLiveWidget`. |
| VUE-43 | Spec 0.7.0-alpha.9: D121 groups, D122 repeaters, D123 wizard forms | P1 | none | Done (XIT-261). Notes: Next also runs the browser's constraint checks (`required`), as the final submit does. Rows go through the top-level save rules (D45, D60, D115); a text child never touched is left out (the server reads it as missing). Nested error keys no child shows are listed under the container. Translatable children and child names on `Object.prototype` fail closed. |
| VUE-44 | Gradient primary from stops, readable everywhere (owner) | P1 | none | Done (XIT-259). `primaryStops` / `primaryStopsDark`: gradient, solid primary from the middle stop at 4.5:1, a shade layer under fill text at 4.5:1, accent heading/border gradient at 3:1; `xk-accent-text` (large text only, used on auth titles) and `xk-accent-border` (mask, keeps rounded corners). Small text, form borders, focus rings, chart lines and icons stay solid. Declined: dark-mode text-free fills (switch track, progress) at 3:1 against the page; the state also shows by knob or value text, apps can pass lighter `primaryStopsDark`. |
| VUE-45 | Designed error pages (401, 403, 404, 405, 409, 419, 429, 500, 502/503/504, offline) | P1 | Spec question: error page props `retryAfter` and `reference` are renderer conventions until the spec names them | Done (XIT-265). `src/components/ErrorPageBody.vue`, `errorStatus.ts`, `src/offline.ts`, `src/layouts/ErrorLayout.vue`; playground `/mock/error/{status}`. |
| VUE-46 | Keep the renderer's head when the server marks it `data-inertia` | P1 | None | Done (XIT-268). `releaseFromInertia` in `src/head.ts`; head tests start from a root title carrying `data-inertia`. |
| VUE-47 | Spec 0.7.0-alpha.19: D127 error page props | P1 | None | Done (XIT-270). `readErrorRetryAfter` (429 and 503 only); D127 fixtures in `tests/error-pages.test.ts`. D124 and D126 need nothing in the renderer. |
| VUE-48 | Publishing preparation (roadmap P6.4, vue part) | P2 | Owner: npm name, numbering, trusted publishing on a hosted runner | Done (XIT-271), nothing published then (1.0.0 and 1.0.1 published later, XIT-315, XIT-325). `docs/release.md`, `scripts/check-pack.mjs`, `publishConfig`, `prepublishOnly`; `private: true` stays as the latch. |
| VUE-49 | Error pages: hide generic server messages | P2 | None | Done (XIT-274). `isGenericMessage` in `src/components/errorStatus.ts`; reason phrases count on any status. |
| VUE-50 | Ukrainian texts: self-review (roadmap P6.1 prep) | P2 | Owner: native-speaker answers; spec `uk.json` changes are a spec task | Done (XIT-272): obvious fixes plus the owner's answers in `src/i18n/renderer.ts`; spec `uk.json` items go to a spec patch. |
| VUE-51 | Spec 0.7.0-alpha.29: D128–D134 (SEC-2 and SEC-3 cases) | P1 | None | Done (XIT-278). No renderer change; catalog key `form.validation.upload_invalid`; leak tests for the parent handle and refused upload tokens. |
| VUE-52 | Backlog "Current state" refreshed (roadmap P5.2) | P2 | None | Done (XIT-279). |
| VUE-53 | Lazy stats on `useLiveWidget` (VUE-42 follow-up) | P2 | None | Done (XIT-280). |
| VUE-54 | Spec 0.7.0-alpha.31: SEC-3 renderer duties (D133–D135: actor change, secret dialog), reviewed uk catalog | P1 | spec D135, XIT-277 | Done (XIT-293). |
| VUE-55 | Spec 0.7.0-alpha.35: D136–D138 (widget reorder, notifications channel, remember-device) | P1 | spec D136–D138 | Done (XIT-295). Hardening: notifications channel never in the run namespace (made a schema rule by VUE-56); remember-device box only while the code input shows. |
| VUE-56 | Spec 0.8.0-alpha.0: D137 amendment (no run or encrypted notifications channel) | P1 | spec D137 amendment | Done (XIT-298). |
| VUE-57 | Spec 0.8.0-alpha.2 (D139, D140: case schemas only) and `reka-ui` peer as a `^` range | P1 | spec D139, D140; roadmap gate item 6 (peer ranges) | Done (XIT-305). |
| VUE-58 | npm release workflow (trusted publishing, hosted runner) and spec 0.8.0-alpha.3 (D141, case schemas only) | P1 | roadmap P6.4 (owner decision 2026-12-08) | Done (XIT-310). Owner steps (environment, tag ruleset, first-release token, trusted publisher) in `docs/ci.md`. |
| VUE-59 | Spec 0.8.0-alpha.5: D142 (nested fields scope), D143 (signed media by stream or short redirect) | P1 | spec D142, D143 | Done (XIT-311). No renderer change; a static test forbids `crossorigin` so media keep following a redirect to storage. |
| VUE-60 | Spec 0.8.0-alpha.24: the frozen 1.0 security set (D144–D167) | P0 | spec D144–D167 | Done (XIT-314). No renderer duty beyond what was in place; `cspNonce` for the theme style; expired-cursor test. |
| VUE-61 | Release prep 1.0.0: `private` removed, version, CHANGELOG, README, SECURITY | P0 | owner word 2026-12-08 | Done (XIT-315). Release commit: spec 1.0.0 pin (`996c87f`), dated CHANGELOG; the `v1.0.0` tag is the owner's. |
| VUE-62 | CI jobs isolated in Docker: digest-pinned Playwright image, tools inside the container | P0 | owner rule 2026-12-09 | Done (XIT-320). `check:ci-image` guards it; docs/ci.md "Job container". |
| VUE-63 | Spec 1.1.0: D168–D171 (signed-out visits, `null` origin and cookieless `401`, notifications channel, 15-minute signed URLs); package 1.1.0 | P1 | spec D168–D171 | Done (XIT-353). Only D171 needed code: a failed read-only media image refreshes its payload (lazy table widget refetch, else page reload), once per burst and at most every 5 minutes (`src/mediaRefresh.ts`). |
| VUE-64 | Spec main after 1.3.0: D172–D188 (remember-device, two-factor lock, sign-in head, detail-block formats, header status and meta, include=) | P1 | spec D172–D188 | Done (XIT-401). Payload schemas unchanged; renderer already formats detail cells by `cell.format` (now tested); a header `status` that is not a closed badge (`masked`, extra keys) is left out (D185). Version and tag wait for the spec/rs release. |
| VUE-65 | Spec main D189–D215: sign-in through an external identity provider (provider buttons on `auth.login`, `profile.social` settings) | P1 | spec D215 | Done (XIT-405). Buttons are plain links with a full load and built-in Google/Telegram marks; settings call `{endpoint}/link|unlink` as plain JSON and follow only a local `redirect`. D189–D214 need nothing. |
| VUE-66 | Spec main D216–D228: `flow` detail block (laid-out graph, drawer, list view) and `waterfall` chart kind | P1 | spec D228 | Done (XIT-492). Own layered layout (no graph library), positioned nodes over inline SVG edges, scroll inside the box, no pan/zoom; drawer = Nuxt UI slideover returning focus; waterfall = stacked bars with transparent bases, exact total check. D216–D227 need nothing. |
| VUE-67 | Spec main D241–D243: MCP consent page (`auth.consent`) and MCP access in the profile (`profile.mcp`) | P1 | spec D241–D243 | Done (XIT-523). Consent posts the stored request id and opens only an https or loopback `redirect` on the shown host with `location.replace`; tokens and connections with create/level/revoke dialogs; a secret shows once from memory (create, raise), never from state. A state with unknown keys fails closed. D243 is server-only. |
| VUE-68 | Spec 1.6.0 D244: idle-session warning (`xk.session`, `/_xk/session` status and keep-alive) | P1 | spec D244 | Done (XIT-550). The warning opens only after the passive status call confirms the time left; only "Stay signed in" posts the keep-alive; `alertdialog`, focus on stay, Escape = stay, outside clicks ignored; 401/419/0 expire, 404 stops, 429 honours Retry-After. |
| VUE-69 | Spec 1.7.0 D245–D247: table export (CSV/XLSX) and saved views; D247 server-only | P1 | spec D245, D246 | Done (XIT-559). Export via `fetch` with `X-Xitekit` and `no-store`, media type checked, name cleaned with the extension forced; views menu (apply as the usual query, save without `page`, rename, default, delete with confirm), default view once by replace when the URL has no table key; nothing in web storage. Not yet: widget views, export of the selection. |
| VUE-70 | `scripts/check-peer-range.sh` failed at `npm ls @inertiajs/core` since Inertia 3.12.0 | P2 | — | Done (XIT-561). The scratch copy pins the newest in-range peers in the root and workspace `package.json` (reka-ui, listed nowhere, into the root devDependencies), runs `npm install` and checks the reka-ui and `@nuxt/ui` versions, instead of `npm install --no-save` that left the old exact pins and a second copy. |
| VUE-71 | Spec 1.8.0 D248: docs index (`docs.json`) and spec version (`package.json` `xitekit.spec`) for the backends' development MCP server | P2 | spec D248 | Done (XIT-566). Built by `npm run build` from `docs/`, checked against the `devDocsPage` vectors; `check:spec` and `check:pack` check both. |
| VUE-72 | Spec 1.9.0 D249: the `changes` detail block (field / before / after, masked and empty values, event badge) | P1 | spec D249 | Done (XIT-574). |
| VUE-73 | Spec 1.10.0 D250: repin (own change-log events, notes and named logs need no renderer change; `ui.changes.filter.log` comes with the dictionaries) | P2 | spec D250 | Done (XIT-584). |
| VUE-74 | Spec 1.11.0 D253: password confirmation dialog on a `423` with `X-Xitekit-Confirm: password` for prompting calls, one retry per call, the `auth.confirm` page texts | P1 | spec D253 | Done (XIT-598). |
| VUE-75 | Spec D254 (unreleased): active sign-ins in the profile (`profile.sessions`), the exported `XitekitSessionSettings` block | P1 | spec D254 | Done (XIT-601). |
| VUE-76 | Spec D255 (unreleased): "Remembered until …" on a remembered browser in `profile.sessions` | P1 | spec D255 | Done (XIT-604). |
| VUE-77 | Spec D256 (unreleased): the page that confirms a new browser (`auth.browser`) with "Send a new code" | P1 | spec D256 | Done (XIT-607). |

Priority: **P0** was what a downstream app needed for a complete auth flow and dashboard (VUE-1, done). **P2** is deferred table and form surface.

`git+ssh` in a consumer `package-lock.json` (git installs of unreleased builds only) is documented in `docs/guide/installation.md` (`Unreleased builds from git`). Not a code task.

Global `action` commands, 429 handling, `meta.ignored` dictionary keys, and select-edge cases are **not** separate tasks: they are in VUE-1, because they depend on D35+.

---

## VUE-7 — Table filters redraw, global search only

> **Status:** Done (XIT-146).

- **Priority:** P2
- **Dependencies:** none.
- **Can start:** Now.

### Context and motivation

Owner, 2026-12-06: redraw the table filters; keep only the global search for now; put "exact match" into the search field itself as an input group. Today the toolbar shows the global search, one input per `search[key]` field, an "Exact match" checkbox and a Search button in one row, and every filter control inline under it.

### Scope

1. Search: one field group, the global search input plus an "exact match" toggle button (`aria-pressed`) when the table has `strict`. No Search button: typing applies after a pause, Enter at once. Per-column `search[key]` inputs are not rendered for now; a value that arrives in the URL still applies and shows as a removable chip.
2. Filters: a "Filters" button with the number of active filters toggles a panel (a card under the toolbar, responsive grid, label above each control). The panel starts closed.
3. Active filters show as chips under the toolbar ("Label: value", × clears that one filter; choice labels, ranges "from – to", lists joined), whether the panel is open or not. "Clear all" sits at the end of the chips.
4. The protocol does not change: same query keys, `resetOnChange`, async options, 429 handling.
5. Embedded dashboard widgets get the same look.

### Acceptance criteria

- Existing table tests pass (selectors updated where the controls moved); new tests for the exact toggle, the panel, chips (clear one, clear all, hidden `search[key]` chip).
- Screenshots (light, dark, mobile) in `/mnt/project-files/brand/xitekit-filters/`.
- README, CHANGELOG updated; Fable review fixed or answered.

### Files and modules to start from

- `src/table/TableView.vue` (search form), `src/table/TableFilters.vue`, `src/table/query.ts`, `tests/table.test.ts`, `e2e/table.spec.ts`.

---

## VUE-6 — Bulk actions in a right aside

> **Status:** Done (XIT-145, vue#43).

- **Priority:** P2
- **Dependencies:** none (selection and bulk runs exist since XIT-081).
- **Can start:** Now.

### Context and motivation

Owner, 2026-12-06: the selection toolbar puts everything in one row (count, select all, clear, show selected only, every bulk command, run progress), so it is crowded. Move bulk work into a right-side panel (aside) with room for each part.

### Scope

1. The toolbar keeps a compact line: the selected count, a "Bulk actions" button with the count as a badge, and the run progress while a run is on its way.
2. The button opens a right slideover (Nuxt UI `USlideover`, `side: right`):
   - a selection section: the count, "select all matching rows", "clear selection", "show selected only";
   - an actions section: each bulk command as a full-width row with its icon, title and description (`description` / tooltip as text), danger colour kept, disabled with a hint while nothing is selected;
   - the run progress as a bar with done / total.
3. A command with `fields` asks them inside the aside (a step with a back button) instead of a separate modal; a 422 answer keeps the step open with its errors. `confirm` stays a confirmation dialog.
4. Same protocol, same one-at-a-time lock, same guards (no run with an empty selection, upload fields still left out). Motion: Nuxt UI's slideover transition, off with `createXitekit({ motion: false })` and reduced motion.
5. Embedded dashboard widgets get the same aside.

### Acceptance criteria

- Existing bulk tests pass through the aside (open it, then act); new tests for the compact bar, the fields step (back, 422), and the disabled state.
- Screenshots of the toolbar and the aside (light, dark, mobile) in `/mnt/project-files/brand/xitekit-bulk/`.
- README, CHANGELOG updated. Fable review fixed or answered.

### Follow-up (owner, 2026-12-06)

No "Bulk actions" button while nothing is selected. Once rows are selected (or a run is on its way, or the aside is open), the button sits in the search row right after "Filters". The selection count line shows only while there is a selection or a run; its live region stays for screen readers.

### Files and modules to start from

- `src/table/SelectionBar.vue`, `src/table/BulkFieldsDialog.vue` (now `BulkFieldsForm.vue`), `src/table/TableView.vue`, `tests/table-bulk.test.ts`, `e2e/table.spec.ts`.

---

## VUE-1 — Repin to D35+ and implement the renderer side

> **Status:** Done (XIT-087, vue#13; later repins XIT-094, XIT-093). The brief below is kept as written.

- **Priority:** P0
- **Dependencies:** XIT-077 merged; use the new xitekit-spec `main` SHA and `SPEC_VERSION`.
- **Can start:** After that merge only.

### Context and motivation

The renderer is pinned to 0.3.0-alpha.1 (D26–D34). XIT-077 will answer the open questions (nullable boolean filters, empty `filter[x]=`, global actions, the action-visit error shape, 422 on a full Inertia visit, `meta.ignored` keys, 429 on non-submit calls, and the rest of the table in the spec's `docs/backlog.md`). A downstream app cannot rely on those rules until this renderer is re-pinned and updated.

Until that PR merges, treat every row in that table as **pending D35+**. Implement the merged decisions, not the proposals you saw on the in-flight branch.

### Scope

1. **Repin.** `npm run check:spec -- --write --commit <sha>` (or `scripts/sync-spec.mjs` as the repo does it today) so `spec.lock` and `vendor/xitekit-spec` match the new spec `main`. Do not hand-edit vendored files. Update every pin mention (README, CHANGELOG, docs, constants, tests).
2. **Implement every merged D35+ rule that constrains the renderer.** At minimum, expect work in these areas (drop or reshape a bullet if the merged decision says the renderer MUST NOT change):
   - **Global `action` commands** (U4): today's renderer hides them. If the spec defines `POST {endpoint}/buttons/{key}` with a body and an answer, render and send them; if it disallows them, keep hiding them and document that the schema no longer allows the case.
   - **Action visits** (U5, VUE2–VUE4): success and failure shapes for Inertia vs JSON; dashboard widgets (likely plain JSON so a widget action does not leave the dashboard). Adjust `useTableCommands.ts`, `TableWidget.vue`, `commandLock.ts`, and `docs/inertia-compat.md`.
   - **Commands** (VUE5, VUE6, VUE8, VUE9, VUE15): `can` vs command keys, row link precedence and refusal of a non-`localHref`, empty and broken `confirm`, confirmed links as buttons. Today's behaviour is already conservative; change it only where the decision differs, with tests.
   - **`meta.ignored` keys** (VUE10): once the spec dictionaries have `ui.table.ignored.*`, use those keys (spec text wins) and drop the renderer-only copies if the keys match.
   - **Select field** (VUE11–VUE13): `nullable` / `multiple` / `[]`, a value outside the options, `field.attrs`.
   - **Boolean and empty filters** (U1, U3, D32 / question 16): applied state and empty `filter[x]=` must match the merged rule and the Rust parser after its own repin.
   - **422 on a full visit** (INT-b): if the server starts returning a 200 page with `props.errors` instead of a raw 422 JSON document, show those errors and keep the table usable (including when the user landed with a typed URL, not only a partial reload). Do not invent a client-side workaround that disagrees with the spec.
   - **429** (VR1, VR2): submit countdown only if the decision requires or allows it and dictionary keys exist; plain-JSON calls (lazy widgets, options, locale switch, row actions) follow the extended D26 rule. Never follow a `Location` on a 429. Password inputs stay cleared; typed non-password values stay.
   - **D28 / D29 / D27 / D30 / D33** clarifications (VR3–VR7): fail closed on duplicate names; humanize / warn scope; a key below a built-in field name is never dropped; empty asset version; `errors` after Inertia merge. Today's code is a starting point; align it and fix `docs/inertia-compat.md`.
3. **Mock host** (`playground/vue-mock`): the same rules, so tests and the playground stay honest (throttle, 422 vs page errors, global actions, widget actions).
4. **Docs:** README "Built in today" / "Not built in yet", CHANGELOG, this backlog (mark VUE-1 done in a later edit only after merge, not in the same PR unless you are only striking the task).

Out of scope: VUE-2 features not required by a D35+ rule; new field types (VUE-3); E2E (VUE-4); editing the spec repo; implementing a detail-page kind before the spec ships it.

### Acceptance criteria

- The checks in [Checks](#checks-every-task) are green locally (`scripts/check-all.sh`).
- `npm run check:spec` is green against the new pin. New and changed vendored fixtures that this renderer can handle are in the existing sweeps and pass.
- Passwords never echo; a throttled login fixture still has an empty password input.
- Hostile URLs, confirm bypass, and a 429 `Location` are still refused, with tests.
- Review is 0 blocker, 0 should.

### Files and modules to start from

- `spec.lock`, `scripts/sync-spec.mjs`, `scripts/check-spec-lock.mjs`, `vendor/xitekit-spec/`
- `src/table/{commands.ts,useTableCommands.ts,commandLock.ts,TableView.vue,TableRenderer.vue,ignored.ts,query.ts,options.ts,absentErrors.ts,RowCommands.vue}`, `src/dashboard/TableWidget.vue`
- `src/form/{useSchemaForm.ts,model.ts,FormRenderer.vue,FormBody.vue,fields/SelectField.vue,select.ts}`
- `src/http.ts`, `src/dashboard/lazy.ts`, `src/layouts/locale.ts`, `docs/inertia-compat.md`, `README.md`
- `playground/vue-mock/`, `tests/` (including `throttle.test.ts`, `table.test.ts`, `form-names.test.ts`, `form-labels.test.ts`, `absent-errors.test.ts`, `asset-version.test.ts`)

### Process and checklist

Follow [How to run a task](#how-to-run-a-task) and [Security and contract checklist](#security-and-contract-checklist).

---

## VUE-2 — Selection, bulk actions, reorder UI, reveal

> **Status:** Done (XIT-081, vue#9). The brief below is kept as written.

- **Priority:** P2
- **Dependencies:** The spec already defines selection, bulk runs, reveal, and (D34) reorder. Action-visit error shapes are pending D35+ (U5); if VUE-1 has not landed, do not invent a second error protocol.
- **Can start:** Now.

### Context and motivation

These table features are specified and deferred. The README lists them under "Not built in yet": `checkbox` / `drag_handle` columns, `table.actions`, `POST {endpoint}/selection`, `POST {endpoint}/actions/{key}` plus run polling, `POST {endpoint}/reorder`, and `POST {endpoint}/reveal`. A downstream app cannot offer bulk work, row reordering, or unmasking from the renderer until this lands.

### Scope

Implement all of the following completely (or finish a named prefix and list the rest as still deferred in the README — never a half-wired public UI):

1. **Reveal** for masked cells of columns with `revealable: true`: a reveal control per cell, `POST {endpoint}/reveal` with `{key, column}` (plain JSON, D24 headers, D25 target), `{value}` from `reveal.schema.json` shown in place, a hide control, errors (403/404/422/429/5xx) keep the mask and toast. No value in the DOM before a successful response. Audit is a server concern; the client just calls the endpoint.
2. **Selection and bulk commands** when the table is `selectable`: header and row checkboxes, state from `meta.selection` after every data reload, `POST {endpoint}/selection` (`add|remove|all|clear|toggleShowSelected`, `keys`). Bulk commands (`scope` bulk) enabled only with a non-empty selection: `POST {endpoint}/actions/{key}` → `{runId}`, poll `GET {endpoint}/actions/runs/{runId}` about every 1 s with a cap and stop on unmount or navigation; then reload `data`. If a bulk command has `fields`, render them in a dialog with the existing field renderers and send the values; if that is not small, defer bulk fields explicitly in the README. "Select all matching" only when the spec allows it for that table. Background-batch UI beyond polling, and select-all-by-filter snapshots, stay out of scope.
3. **Reorder** when `sortableRows` is set: keyboard-accessible move up / move down, plus drag and drop (native HTML5 unless an MIT, exactly pinned, small library is justified). `POST {endpoint}/reorder` with `{op: "up"|"down", key}` or `{op: "order", keys}`, success 204 (D34). Optimistic move rolled back on any failure, then reload `data`. Disable reorder when a non-default sort / search / filter is active if the spec (or the merged D35+) says so; otherwise note it in Open questions. Disabled while a command is in flight if that matches the existing one-at-a-time lock.
4. **Mock host:** implement the endpoints over synthetic rows; enforce `X-Xitekit`, per-row 403, unknown key 404, so the error paths are tested.
5. **`kind: "modal"` commands stay deferred** unless you have time after 1–4; do not render a dead button. Server `class`, command `description` and `size` stay deferred.

Share code between page tables and dashboard widgets. Standard Nuxt UI components. No new copy of the form field primitives.

### Acceptance criteria

- The checks in [Checks](#checks-every-task) are green.
- Tests cover success, 403, 404, 422, 429, a refused URL, rollback of a failed reorder, reveal that does not leak a value on failure, polling that stops on unmount, and selection state taken from the server after reload.
- Masked values never appear in attributes or in a failed reveal. Bulk and reorder targets are checked as a whole (D25).
- README and `docs/inertia-compat.md` describe the calls (Inertia vs JSON, headers, CSRF). CHANGELOG updated.
- Review is 0 blocker, 0 should.

### Files and modules to start from

- `src/table/*` (especially `TableView.vue`, `commands.ts`, `useTableCommands.ts`, `commandLock.ts`), `src/dashboard/TableWidget.vue`, `src/security/*`, `src/http.ts`, `src/overlays/XitekitDialog.vue`, `src/form/fields/*`
- `playground/vue-mock/`, `docs/inertia-compat.md`, vendored `vendor/xitekit-spec/schema/{selection,reveal,table,command}.schema.json`

### Process and checklist

Follow the process and checklist at the top of this file. Item 3 of the checklist (masked data, reveal) is mandatory.

---

## VUE-3 — Remaining form field types

> **Status:** Done (XIT-082 vue#10, XIT-085 vue#12, XIT-110 vue#19, XIT-120 vue#24, XIT-122 on spec D69). The brief below is kept as written.

- **Priority:** P2
- **Dependencies:** `tags` and `text_list` wait on spec Q18 (or the merged D35+ / later note). The others can start now.
- **Can start:** Now (for the types that are already in the schema).

### Context and motivation

Registered today: `text`, `textarea`, `boolean`, `checkbox`, `radio`, `select`. Everything else renders a visible "not registered" notice (or a host component): `async_select`, `datetime`, `time`, `money`, `phone`, `rich_text`, `markdown`, `key_value`, `file`, `media_gallery`, `tags`, `text_list`, `component`. Downstream forms that need money, phone, date-time or async relations cannot use the built-in registry.

### Scope

Add built-in renderers, starting with the types a dashboard-style admin app needs first, each with tests, in this order unless you justify another:

1. `datetime` and `time` (display locale; do not invent a time zone rule the spec does not state).
2. `money` and `phone` (follow the spec encodings and the existing number / D19 rules; no free-text that would fail the backend).
3. `async_select` (options protocol already used by table filters: `GET {endpoint}/options/{name}`, D24 / D25; reuse `src/table/options.ts` where it is honest to do so).
4. Then `tags` / `text_list` only if Q18 is answered; otherwise leave the notice.
5. `rich_text`, `markdown`, `key_value`, `file`, `media_gallery`, `component` only if they stay MIT-only, with no new unsafe HTML pipeline (`v-html` remains forbidden for server HTML unless the spec and a documented sanitiser exist — default is: do not render raw HTML).

A host can already register its own component (`defineRegistry({ fields })`); built-ins must not break that. Masked fields stay readonly and unsent. `field.attrs` stay on an allowlist. `translatable`, `dependsOn` and `/resolve` are VUE-5, not this task.

### Acceptance criteria

- Checks in [Checks](#checks-every-task) green. Each new field: valid fixture renders, invalid / hostile values do not submit unsafely, errors show on the field, passwords and masked values still empty / masked.
- README field list and "Not built in yet" updated. CHANGELOG updated.
- Review is 0 blocker, 0 should.

### Files and modules to start from

- `src/form/fields/`, `src/form/model.ts`, `src/registry.ts`, `src/form/select.ts`, `src/table/options.ts`, `src/security/attrs.ts`, `tests/`, vendored field fixtures

### Process and checklist

Follow the process and checklist at the top of this file.

---

## VUE-4 — Browser E2E of the table and dashboard screens

> **Status:** Done (XIT-083, vue#11). The brief below is kept as written.

- **Priority:** P2
- **Dependencies:** None to start. Re-run and extend after VUE-1 / VUE-2 if those have merged.
- **Can start:** Now.

### Context and motivation

Unit tests (Vitest) and the mock host cover a lot, but there is no browser-level pass over the table screens: search, sort, filters, pagination, row commands, a lazy dashboard widget, auth, and error paths (422 / 403 / throttle). A downstream app has no automated check that the renderer and a real browser agree.

The package lock already sees `@vitest/browser-playwright` as a transitive tool; do not add a stack unless MIT, exactly pinned, and needed. Prefer Playwright or Vitest browser, whichever the repo can keep small.

### Scope

1. Add a CI-runnable E2E job (or a clearly named `npm` script that CI runs) against `playground/vue-mock` (synthetic data only).
2. Cover at least: sign-in; dashboard stats and an embedded table; a lazy table widget with a feature query; table search, sort, a boolean and a select filter, pagination; a row `link` and a row `action` (confirm, success toast, a 403 row); `meta.ignored` when the address has a bad param; a 422 invalid filter (or the D35+ page-with-errors equivalent if VUE-1 has landed); a throttled login (empty password, message visible).
3. Do not require a live Rust demo (its root view has no frontend build). If you optionally add a documented manual path against the Rust demo, keep it out of default CI.
4. Keep secrets out of traces. No production URLs. Screenshots, if any, stay in CI artefacts, not in the repo, unless a tiny fixture is needed and is synthetic.

### Acceptance criteria

- Default CI is green, including the new job or script. The checks in [Checks](#checks-every-task) still pass.
- A failure names the screen and the assertion; the suite is deterministic (no arbitrary `sleep` as the only wait).
- README Scripts and CHANGELOG mention how to run it.
- Review is 0 blocker, 0 should.

### Files and modules to start from

- `playground/vue-mock/`, `tests/`, `.github/workflows/ci.yml`, `package.json`, `docs/inertia-compat.md` (the protocol the tests must follow)

### Process and checklist

Follow the process and checklist at the top of this file.

---

## VUE-5 — Notifications, translatable fields, dependent fields, modal commands, decorations

> **Status:** Done (XIT-090 vue#15, XIT-093 vue#16 and vue#17, XIT-123, XIT-128, XIT-129). The brief below is kept as written.

- **Priority:** P2
- **Dependencies:** Widget *refresh* / polling is still an open spec question (still-open item 5); do not invent a poll contract. The notifications inbox (`GET /_xk/notifications`) is already specified. `kind: "modal"` is B03 in the older backlog.
- **Can start:** Later, as a named slice (do not bundle everything unless the owner wants one PR).

### Context

Listed in README "Not built in yet": notifications inbox and polling; `translatable` fields (today a notice, values passed through); `dependsOn` / `disableUntilDependenciesSet` / `POST {endpoint}/resolve`; `kind: "modal"` commands; `component` columns; `copy`, `popover`, `quick_filter` decorations; server `class` on columns and commands; command `description` and `size`; CLDR `formatOptions.pattern`; loading more async filter options by `cursor`.

### How to take one

Pick one slice, request an id, implement it completely with tests and `docs/inertia-compat.md` notes, follow the process and checklist. Prefer: (1) modal commands that open an existing form kind, (2) `/resolve` and `dependsOn`, (3) notifications inbox without inventing a new poll rule, (4) the rest.

`notificationHref` already applies the D21 `localHref` rule — keep it.

---

## VUE-8 — Several tables on one page, each with its own query in the URL

> **Status:** Done (XIT-147) on spec D72 (0.6.0-alpha.3): `features.history` on lazy table widgets, state under the widget id in the page URL, the spec's read/write vectors run in `tests/widget-history.test.ts`. A table page still holds one table (the spec keeps the bare keys there); several tables go on a dashboard or detail page as history widgets.

- **Priority:** P1
- **Dependencies:** a spec decision; rs parsing helpers.

### Context

Owner, 2026-12-06: placing several tables with their own filters, search, sort and pagination on one page must be supported in the core. Today a `table` page has one table and its query uses the bare keys (`filter[x]`, `sort`, `page`, `search`, …). Dashboard and detail pages can hold several **lazy** table widgets with their own features (D14), but their query lives only in memory: a reload, a shared link or the back button loses it. Embedded widgets enable only selection.

### What the spec must decide (gap)

- A per-table query namespace in the page URL, for example `{tableId}[filter][x]=…` / `{tableId}[page]=2`, or an explicit `queryKey` on the table or widget. The bare keys stay for a page with one table (no breaking change).
- Which page kinds may hold several URL-backed tables (dashboard, detail, and a new multi-table page, or only widgets).
- That the server reads only its own namespace, ignores the others, and answers each table's partial reload with only that table's data.

### Scope (vue)

1. Parse and build the namespaced query per table; a change of one table never touches another table's keys.
2. Lazy widget tables keep their state in the URL (history `replace` for typing, `push` for page and sort), and restore it on reload and back.
3. Independent selection, bulk aside, filters panel and chips per table (ids already unique per table since XIT-146).
4. Mobile: each table's toolbar stays one line; the filter panels and asides never overlap.

### Security

- Every key read from the URL is hostile: unknown namespaces and keys are dropped, and values are validated as today (D68, D25). No key from one table ever reaches another table's endpoint.
- The server re-checks scope and ability on every load (spec and rs tests); the renderer never infers access from the URL.

### Acceptance criteria

- Unit and e2e tests with two tables on one page: independent filters, sort, pagination, reload and back.
- Hostile URL tests: foreign namespaces, oversized keys, duplicated keys.

---

## VUE-9 — Child forms: open, prefill, return the created record, unsaved-changes guard

> **Status:** Done (XIT-148). Spec D73 (0.6.0-alpha.4) decided the gaps below; the pin to 0.6.0-alpha.6 also brought the D74 renderer duties (secret shown once, no masked or `sensitive` `dependsOn` values, `noopener` menu links) and D75 live menu badges.

- **Priority:** P1
- **Dependencies:** a spec decision; rs helpers.

### Context

Owner, 2026-12-06: moving from a form to a child form (creating a related record) and back, with parameters passed, plus a confirmation before closing a form with changes. Today:
- `async_select` `create` / `edit` (a `formRef`) opens a nested modal (XIT-126), and D59 gives modal loads `fill[...]`.
- `parent` is explicitly not part of the contract (D59 item 2), so a child form cannot know which parent it belongs to.
- How the created record comes back into the parent field is renderer behaviour, not contract.
- `confirmDirtyClose` exists for modals only; a form **page** has no leave guard.

### What the spec must decide (gap)

- A `parent` context for a child form load and save. It must be an opaque, server-issued reference (bound to actor, form and record, like the D66 lockedState), never a raw id the client could swap.
- The created-record answer of a child save (`{key, label}`) and how the parent field takes it.
- A page-level unsaved-changes guard (Inertia navigation and `beforeunload`), opt-in or default for form pages.
- The depth limit of nested forms.

### Scope (vue)

1. A form stack: parent → child (modal or slideover) → back, the parent keeping its unsaved values.
2. The child gets its `fill` and `parent`; after save, the parent field receives the created record and the child closes.
3. An unsaved-changes confirmation on modal close (exists) and on page leave: Inertia `before` event plus `beforeunload`.
4. Mobile: the child opens as a full-height slideover; back is one tap.

### Security

- `fill` values pass the server's fill allowlist (§6a.6). The renderer never trusts a returned label as markup.
- The parent reference is opaque and checked by the server on load and save; the renderer never builds it.
- The leave guard never stores the unsaved values outside memory (no localStorage, no history state with secrets; D20 passwords stay empty).

### Acceptance criteria

- Tests for: create a child from an `async_select`, the value returns, the parent values survive, nested depth limit, dirty guard on close and on page leave, refused (403/404/422) child loads and saves.

### Decisions (XIT-148)

- A child opens in the mode its ref asks for (`modal` or `slideover`); Nuxt UI's modal already takes the full width on phones, so the renderer does not force a slideover there.
- "Locked by D66" (no `fillFrom` source): a readonly or disabled field of a form that carries `locked`; the schema has no per-field lock flag.
- The leave guard cancels the Inertia visit, asks, and on "Leave" starts the same visit again (method, data, replace, scroll and state flags); callbacks of the original visit do not run. Back and forward pass, as D73 allows.
- Only a modal or drawer save shows a created secret; a page form never receives one (D74).

---

## VUE-10 — Main menu redesign on the server menu builder

> **Status:** Done (XIT-149).
>
> Built: a menu button and drawer on phones that closes after a visit; a compact phone header (palette and bell; topbar items, locale and theme move into the drawer, a dot on the menu button when a topbar item has a badge); larger tap targets below `lg`; the active item taken from the URL (longest local path, whole segments, never `/` as a prefix) when the server marks no entry `active`, with its groups opened; compact breadcrumbs on phones (the last two crumbs after an ellipsis that links one level up) and truncated long crumbs (owner, 2026-12-06: standardized breadcrumbs are mandatory; the server registry is an rs task). Not built: section headings (the spec divider has no title), live badge counts (not in the spec), header and footer slots (a project replaces the `app` layout through `defineRegistry({ layouts })` and reuses the exported parts).

- **Priority:** P2
- **Dependencies:** none in vue; the rs builder already exists (`Menu`, `MenuGroup`, `MenuItem::can`, D68 links). Spec check: live badge counts (poll or lazy) are not defined.

### Context

Owner, 2026-12-06: the main menu should be a xitekit builder component that each project fills. The server side already is one: rs builds `shared.menu` with groups, items, icons, badges and permission gating (`can`), and leaves out what the actor may not see. The vue side renders it with `UNavigationMenu` and needs the redesign.

### Scope (vue)

1. Sidebar: groups with headings, collapsible sub-menus, icons, badges, the active item and its parents highlighted; collapsed (icons only) mode with tooltips.
2. Mobile first: a drawer with a large tap target per item, closing on navigation; the command palette lists the same items.
3. A `defineRegistry` slot for project-specific header and footer content (brand, user menu), no app names in the library.

### Security

- Hidden items are absent from `shared.menu` (server builder); the renderer adds nothing and never shows an item it did not get. Routes keep their own server checks; the menu is not an access control.
- Menu `href`s follow D68 (`localHref` unless `external`); external links open as plain anchors with `noopener noreferrer`.

### Acceptance criteria

- Tests for groups, active state, collapsed mode, the drawer on a phone viewport, hostile `href`s refused.
- Screenshots light, dark, mobile.

---

## VUE-11 — Secure-by-default renderer audit for untrusted users

> **Status:** Done (XIT-150, vue #47).

- **Priority:** P0
- **Dependencies:** coordinated with spec and rs (secure defaults on the server side).

### Context

Owner, 2026-12-06: this UI goes into a client cabinet used by ordinary, untrusted users. Key leaks and access checks must be rock-solid, and the guarantees must live in the core (spec + rs + vue defaults), so other projects migrate with less pain.

### Scope (vue)

1. Audit every place a secret could leak: page props kept in history state, `localStorage` / `sessionStorage` (palette recent ids, color mode only), logs and `console`, URLs (no tokens or keys in query strings), error toasts echoing server bodies.
2. Tests that fail if a password, a lockedState token, a revealed value or an upload token reaches history state, storage, a URL or the console.
3. Check every request goes only to a validated `localHref` / endpoint (D25), with `X-Xitekit` (D24), and that a 401/419 never retries with stale credentials.
4. Document the client-side guarantees and the server-side duties in the README ("Security model"), so a project knows what the renderer does not do (authorization stays on the server).

### Security (spec and rs parts, for their own tasks)

- spec: a "security model" chapter: what the client may never receive (secrets, raw keys of masked values), opaque tokens for every client-held reference (D66 style), required server checks per endpoint.
- rs: secure defaults in the builders (masked by default for secret-like fields, no raw ids where a token is required, scope check helpers mandatory in handlers).

### Acceptance criteria

- The audit list with a test per item; no `v-html` with server data (lint rule), Fable review focused on security.

---

## VUE-12 — Main menu visual design pass

> **Status:** Done (XIT-157, vue#50).

- **Priority:** P1
- **Dependencies:** VUE-10 (behaviour: drawer, active entry, breadcrumbs).

### Context

Owner, 2026-12-06: work on the design of the main menu. VUE-10 fixed how the menu behaves; this pass is about how it looks, in the generic base (theme tokens only, no app names or colours).

### Scope (vue)

1. Clear hierarchy: icon and label rhythm, quieter separators between groups, child items on a guide line.
2. Active entry: a tinted pill and an accent bar painted with the theme gradient (`--xk-primary-gradient`, solid primary without one); the active group's icon in primary.
3. Badges as soft pills aligned to the end.
4. Desktop rail: with `layout.collapsibleSidebar`, an icon-only rail with tooltips and a collapse button in the sidebar.
5. Sidebar surface and footer: a subtle tinted surface; the footer keeps the collapse button (the user menu moves to the header, item 8).
6. Mobile drawer: the same look with larger tap targets.
7. Light and dark.
8. Owner feedback (2026-12-06): the page title is not repeated in the header; it stays only as the last breadcrumb. A table page's global commands (Create and the like) sit opposite the breadcrumbs. The user menu moves from the sidebar into the header's right corner, after the functional icons. The search (command palette) takes the header's freed left side. The light/dark switch moves from the header to the sidebar footer, beside the collapse button.

### Security

- Visual only: no new data, requests or storage. Hidden items stay absent; links keep the D68 checks of VUE-10.
- Moving page commands into the header changes where they render, not what runs: the same command runner, confirmations and `can` checks; embedded widgets never move their commands out of the widget, so one widget cannot place buttons in the page header.

### Acceptance criteria

- Screenshots before and after: light, dark, mobile, collapsed; the owner's feedback before merging.
- Existing menu tests stay green; class hooks for the active state tested.

---

## VUE-13 — Table footer: pagination, total, page size

> **Status:** Done (XIT-159, vue#51).

- **Priority:** P1
- **Dependencies:** none.

### Context

Owner, 2026-12-06, after the menu pass: polish the table's pagination, total and the rest of the footer, then the table design is considered final. Today the footer is a plain row inside the card: a range text, "Per page" with a select, and a full pager with first/last edges; on phones the three stack on top of each other.

### Scope (vue)

1. The footer is its own band at the bottom of the card (hairline on top, a lightly tinted surface), the same in page tables and embedded widgets.
2. Total: "26–50 of 57" with the numbers emphasised and formatted in the display locale (thousands separators); "Nothing found"/empty states keep no range.
3. Page size: a compact select next to the range ("25 per page"), only when the table offers more than one size.
4. Pager: quiet ghost buttons, the current page as the primary pill; first/last edges only from `sm` up.
5. Phones: one compact row: previous, "2 / 3", next with large tap targets; the range and page size above it on one line.
6. `simple` pagination (no total pages) keeps previous/next with the page label.
7. Same protocol: page and page size keys, `meta` checks and URL history (D72) unchanged.

Not in scope: column totals (a sums row) are not in the spec yet; they need a spec decision first.

### Security

- Display only: the numbers come from `meta` after the existing safe-integer checks; nothing new is requested or stored. Page buttons still go through the same `goTo` bounds check, so a crafted `meta` cannot request a page outside 1..lastPage.

### Acceptance criteria

- Screenshots before and after: light, dark, phone; owner feedback before merging.
- Tests: locale-formatted total, compact phone pager wired to the same navigation, page size select, `simple` mode.

---

## VUE-34 — Ship only the en and uk locales

> **Status:** Done. XIT-231.

- **Priority:** P1
- **Dependencies:** none (owner decision 2026-12-07: the interface is English for now; other languages later).

### Scope

1. Drop `ka` and `ru` from the built-in dictionaries, the renderer dictionary, the Nuxt UI locale map, the vendored spec files and the playground locale switch.
2. `ka`, `ru` and any other locale fall back to `en`; apps may still bring their own messages.

### Acceptance criteria

- `builtinLocales` is `en`, `uk`; `resolveLocale('ka')` is `en`; tests and docs no longer expect `ru` or `ka`.

---

## VUE-33 — Non-geographic phone numbers (D114)

> **Status:** Done. XIT-230.

- **Priority:** P1
- **Dependencies:** spec 0.7.0-alpha.2 (spec #60 D114, XIT-218).

### Scope

1. Pin 0.7.0-alpha.2.
2. The phone parser takes `nonGeographic`; a field with `nonGeographic: true` accepts the nine non-geographic calling codes as `{number, country: null}` and shows them in international form, with no prefix or region of their own. `PhoneValue` narrows by `country`.

### Security

- The option counts only as a strict `true` and is ignored on `auth.*` and `profile.*` forms, so a phone account never gets a number without a region from this renderer. A `country: null` value on a field without the option is not shown or re-parsed.

### Acceptance criteria

- Tests: every `phone/parse` vector (with `input.nonGeographic`), the `phone/valid` and `phone/invalid` fixtures with and without the option, `form/valid/phone-non-geographic-value.json`, `form/invalid/phone-non-geographic-value-without-option.json`, `auth/invalid/login-phone-non-geographic.json`, typed input and phone cells.

---

## VUE-32 — Full and partial masks (D113)

> **Status:** Done. XIT-228 (vue#77).

- **Priority:** P1
- **Dependencies:** spec 0.7.0-alpha.1 (spec #59 D113, XIT-217); xitekit-rs #69 for the server side.

### Scope

1. Pin 0.7.0-alpha.1; vendor `fixtures/mask` and `fixtures/common/defs/mask`.
2. Accept mask kinds `full` and `partial` and render their masked strings as sent, like `phone`. The renderer never computes or parses a mask: the tighter `phone` tail rule of D113 item 4 is applied by the server.
3. Every field type can carry a mask now (a boolean or a list gets `full`): `boolean`, `checkbox` and `radio` show it in a read-only input; non-string values on masked fields show as empty.

### Security

- Nothing of a masked value is derived or guessed on the client; a masked cell shows only its `v`, a masked field only its value, read-only. A masked `null` shows as empty.

### Acceptance criteria

- Tests: every output of `fixtures/mask/apply/case.json` shows verbatim in a masked cell (raw text, href and tooltip beside it ignored) and in masked text and phone fields; the full mask and a masked null on every field type; a raw value sent on a masked field never shows.

---

## VUE-31 — Spec 0.7.0-alpha.0, the breaking batch (D112)

> **Status:** Done. XIT-225 (vue#76).

- **Priority:** P1
- **Dependencies:** spec 0.7.0-alpha.0 (spec #58 D112, XIT-216; D111 is backend-only).

### Scope

1. Pin 0.7.0-alpha.0.
2. Drop any reading of `table.createForm` / `table.editForm` (none existed).
3. Renderer duties of D112: `current_password` and `auth.twofactor` autocomplete tokens; `order` keys unique by `String(key)`; history widgets with a page-query id invalid; repeated cell names make a table invalid; tag suggestions limited to non-empty, at most 255 characters; secret `dependsOn` sources never sent (already, D74).

### Security

- Fail closed on the new invalid shapes: no fetch for a colliding history widget (its keys would mix with the page query), no table whose cells are ambiguous.

### Acceptance criteria

- Tests against the D112 fixtures (`dashboard/invalid/history-id-*.json`, `table/invalid/{duplicate-column-name,stack-child-name-duplicate}.json`, `form/invalid/current-password-*.json`, `auth/invalid/twofactor-recovery-code-autocomplete.json`, `field/invalid/tags-suggestions-too-long.json`); full suite green after the repin.

---

## VUE-30 — Live lazy stats (D110)

> **Status:** Done. XIT-222 (vue#75).

- **Priority:** P1
- **Dependencies:** spec 0.6.0-alpha.31 (spec #56 D110).

### Scope

1. Pin 0.6.0-alpha.31.
2. A lazy stat with a valid `refreshMs` refreshes exactly like a live chart (D78 item 7): `app` layout only, visible page only (one request on return), the page-wide cap of 4 widget requests with refreshes behind first loads, one request per stat, backoff `min(10 × refreshMs, 1 hour)`, never before `Retry-After`.
3. The timer starts after the first successful answer, for stats and charts; a failed first load shows D56's error state and retry, no timer.
4. Failed refreshes keep the value, marked stale with `ui.dashboard.stale` (text and icon, not color alone; no retry control, no 429 message). 403/404 drop the value and stop; 401/419 drop it, stop and run session expiry. Stop on unmount, navigation, sign-out and user change. Nothing is announced.

### Security

- Every refresh is a new request the server re-authorizes; the renderer keeps no cache of its own, drops the value on any refusal or user change, and never polls outside the `app` layout. Not extending an idle session is the server's duty (it knows the URL); the renderer sends the same plain-JSON GET as the first load.

### Acceptance criteria

- Tests: `dashboard/defs/stat/valid/lazy-live.json` refreshes, backoff and `Retry-After`, stale on an unfitting answer, 403/401 stop, hidden pause, guest layout, invalid `refreshMs`, sign-out, no timer after a failed first load (stat and chart).

---

## VUE-29 — Phone accounts and the code page (D109)

> **Status:** Done. XIT-223 (vue#74).

- **Priority:** P1
- **Dependencies:** spec 0.6.0-alpha.30 (spec #55 D109, XIT-210); xitekit-rs #64/#65 (XIT-215) for the backend side.

### Scope

1. Pin 0.6.0-alpha.30.
2. `auth.login`, `auth.register` and `auth.forgot` with a `phone` field render the phone input labelled `auth.field.phone`; messages arrive under `phone` like any field error. A phone reset request gets a message icon instead of the mail icon.
3. Preset `auth.otp`: title `auth.otp.title`, submit `auth.otp.submit`. A code page (`auth.otp`, or `auth.reset` with a `one-time-code` input) shows the code as one wide input (`autocomplete="one-time-code"`, `inputmode="numeric"`, the server's `maxLength`, focused on `auth.otp`); the six-box input stays on the two-factor challenge, because phone codes are 6 to 8 digits.
4. One-time code inputs (`one-time-code` on `auth.*` and `profile.*`, `code` on `auth.otp`) are sensitive values: never pre-filled from `values`, cleared after every submit, kept out of live validation and resolve.
5. No resend endpoint exists (D109 item 2): "Send a new code" (renderer keys `ui.otp.resend`, `ui.otp.resend_in`) waits 60 s of wall time as a courtesy (the backend's per-number limits are silent, so it promises nothing), then visits the page's `back` link or the number form this app showed last (memory only). Without either it is not shown, so it never leaves the app.

### Security

- The code never stays in the renderer after a submit and is never shown from server values; the code page shows no number. The resend control only navigates; it never posts.

### Acceptance criteria

- Tests against the D109 fixtures (`auth/valid/{login-phone,login-phone-code,register-phone,forgot-phone,otp,otp-sign-up-password,reset-phone-code}.json`, `page/valid/{auth-otp-errors,auth-login-phone-throttled}.json`), the echo and clear rules, the countdown and the back navigation.
- Screenshots light, dark, phone: `/mnt/project-files/brand/xitekit-phone-auth/`.

---

## VUE-26 — Dashboard page commands (D100)

> **Status:** Done. XIT-207 (vue#69).

- **Priority:** P1
- **Dependencies:** spec 0.6.0-alpha.21 (spec #45 D100, XIT-203).

### Scope

1. Pin 0.6.0-alpha.21.
2. A dashboard's `buttons` (global `link` and `modal` only) render in the page header with the detail page's header component: next to the breadcrumbs when the layout offers its page-actions area, else above the widgets.
3. `action` commands, other scopes and repeated keys are dropped; nothing is ever posted from a dashboard.
4. A modal loads its form without a key and, after a save without `redirect`, reloads the dashboard with a full visit. Confirmed links ask first (D43).

### Security

- The list is a UI hint filtered by the server; the form's endpoint authorizes every call. No new POST target.

### Acceptance criteria

- Tests against `dashboard/valid/page-buttons.json` and `dashboard/invalid/buttons-{action,row-scope,duplicate-key}.json`, plus the modal load, create and full reload.

## VUE-25 — Activity block load more (D99)

> **Status:** Done. XIT-205 (vue#68).

- **Priority:** P2
- **Dependencies:** spec 0.6.0-alpha.20 (spec #44 D99, XIT-198; D97/D98 need nothing from a renderer).

### Scope

1. Pin 0.6.0-alpha.20.
2. An activity block with a valid `url` (`widgetUrl`, no query) and `cursor` together shows "Load more" (`ui.detail.activity_more`); otherwise none.
3. `GET {url}?cursor=` as plain JSON, one at a time (button disabled while it runs); a strict `activityPage` answer appends `items` and replaces the cursor, `null` removes the button (`href` stays). At most 1000 entries per block, then no button.
4. Errors: network, 5xx or an answer that is not an `activityPage` keep what is loaded and offer a retry; 429 shows the message and allows the retry after `Retry-After`; 403/404 discard every entry of the block and show `ui.state.forbidden` / `ui.state.not_found`; 401/419 discard them and go to session expiry. Answers started before a visit or a user change are dropped, and loaded entries go with the next visit.

### Security

- Loaded entries live in memory only; the cursor is opaque and sent only to the block's own `/_xk/` URL; any refusal discards the block's entries.

### Acceptance criteria

- Tests against `detail/valid/blocks-activity-more.json`, the `detail/invalid/activity-*` fixtures and `detail/defs/activityPage/*`, plus the error, throttle, visit and 1000-entry rules. Playground `/mock/detail-all` history block pages through older entries.

## VUE-24 — Record key on resolve and options (D94), keyless modal forms (D95), row confirmation text (D96)

> **Status:** Done. XIT-201 (vue#67).

- **Priority:** P1
- **Dependencies:** spec 0.6.0-alpha.18 (spec #38 D94, XIT-195; spec #39 D95, XIT-196; spec #40 D96).

### Scope

1. Pin 0.6.0-alpha.18.
2. D94: an edit form sends its `model.key` (with its JSON type) as `key` in every `/resolve` body, and as the query parameter `key` (after `search`, `limit`, `cursor`, before `values[...]`) on the options calls of its `async_select` fields. Filter options never carry `key`. An edit form whose key breaks the spec pattern sends neither call.
3. D94 refusals: after a `/resolve` 403/404 or an options 403 under the key, no resolve or options call runs for that form until it is loaded again; an options 404 stops only that field. Nothing is retried without `key`; fields and values stay; the form stays open.
4. D95: `formRef.keyless: true` (global modal commands) loads the form without `key` (`fill` as before); the form creates (`POST {endpoint}`), and a detail page reloads fully after the save. The page's key is never added. `keyless: true` drops a row command and a field's `create` / `edit` ref (rejected placements).
5. D96: `rows[].confirms` rewords a row command's confirmation for that row (never adds or removes one; `danger` and missing labels inherited); malformed entries drop the command for the row, a malformed `confirms` drops every confirmed command of the row.

### Security

- `keyless` only removes data; the owner in the endpoint is re-authorized by the server on every call.
- No fallback to a keyless resolve or options call after a refusal: that would ask about another record set.
- Row confirmation text is escaped plain text built by the server; a row can never weaken `danger`, and a malformed entry never runs with the command's text.

### Acceptance criteria

- Tests against `form/defs/resolveRequest/valid/edit-key.json`, `edit-string-key.json`, `options/defs/request/valid/record-key.json`, `common/defs/formRef/valid/keyless.json`, `detail/valid/modal-create-keyless.json`, the `command/*` keyless fixtures and `table-data/{valid,invalid}/row-confirm*.json`, plus the refusal rules.

## VUE-23 — Renderer side of spec D90 (column variants and interactions)

> **Status:** Done. XIT-187 (vue#65).

- **Priority:** P1 (owner-visible, downstream app tables)
- **Dependencies:** spec 0.6.0-alpha.12 (spec #33, XIT-182).

### Context

Everyday admin table patterns: stacks, belongs-to and has-many relations, counters linked to the related table, badge and status styles, and filtering by a click on a value. A downstream app also reported four renderer gaps: the actions column scrolls away on wide tables, `asRow` stacks wrap, a header with `bold` or `small` looks different from sortable headers, and decorations (a prefix) show around empty cells.

### Scope

1. Pin 0.6.0-alpha.12.
2. Badge `variant` `soft` (default), `solid`, `outline`, `subtle` (text color), `dot` (status); `cell.icon` on badges; `hideText` keeps the text for assistive technology and the tooltip. `paintOverText` stays a solid badge when no `variant` is sent.
3. Relations: single = label linked by a `localHref`; many = chips (`display: "chips"`, default, in the column's `variant`) or comma text, at most `limit`, "+N" linked by `cell.href`; counter (`count: true` wins over `many`) = the number, muted at 0, linked by `cell.href`. Every relation link is a `localHref`, anything else plain text.
4. Stack: children's cells without headers, top to bottom or side by side (`asRow`, no wrapping); `text`, `badge`, `relation`, `media`, `link`, `component` children only; a child's `bold`, `small`, `center`, `noWrap` and `class` apply to its part.
5. Click to filter: the value itself (badge, status, label, text) is a button named `ui.table.quick_filter`; a link keeps its label and gets a funnel button. Scalar filters set the value, `multiple` ones replace the list with it; range and boolean filters never; no-op when exactly applied; page back to 1; an async filter chip shows the cell's text until its options load. Not in embedded widget tables or widgets without `features.filters`; never on masked cells or many-relation chips.
6. Downstream app gaps: the actions column is pinned right (sticky, opaque background matching the stripe); `bold` and `small` style cells, not headers; an empty cell gets no prefix, suffix, icon, copy, popover or filter.

### Security

- Relation links only as `localHref`; external or protocol-relative values are text.
- A quick filter only applies a filter the table declared for the actor, never from masked cells; its value travels like any filter value in the URL.
- No new HTML: every value is escaped text; class maps are fixed literals.

### Acceptance criteria

- Tests against `table/valid/column-variants.json` and `table-data/valid/column-variants.json`, plus variant, relation, counter, stack, quick filter and pinning tests; screenshots (light, dark, phone); owner feedback before merge.

## VUE-22 — Renderer side of spec D85–D89

> **Status:** Done. XIT-185 (vue#64).

- **Priority:** P1 (owner-visible)
- **Dependencies:** spec 0.6.0-alpha.11 (spec #32, XIT-181, XIT-183).

### Context

The owner's layout review: the profile area as tabs, "Profile" in the user dropdown, a confirmation before every one-click table action, a configurable time zone and hour cycle, and the app version next to the logo. The renderer duties are in the spec's `docs/decisions.md` (D85–D89).

### Scope

1. Pin 0.6.0-alpha.11.
2. D85: `xk.page.tabs` as a `nav` (`ui.a11y.page_tabs`) under the title and breadcrumbs, links only (each tab is a visit), the current tab `aria-current="page"` (`active`, else the first tab with the URL path), scrollable on phones with the current tab in view; `app` layout only; fewer than two valid tabs show no bar.
3. D86: `xk.userMenu` entries (links and dividers) in the user dropdown above sign-out; the server's menu replaces the `createXitekit({ userMenu })` links, which stay the fallback when it sends none.
4. D87: every one-click `action` (row, global, detail, bulk without fields) asks first unless `confirm: false`; default dialog `ui.confirm.run` with the command title, plus `ui.confirm.selected` with the count for a bulk run; focus on cancel for `danger`, else on confirm; the confirm button ignores clicks for 300 ms after opening and presses that began before; one confirmation runs once.
5. D88: `xk.datetime` zone, hour cycle and date style for every instant shown (cells, stats, detail values, activity, notifications, chart axes and tooltips) and for `datetime` inputs with `time: true` (wall time in the zone, gap moves forward, ambiguous takes the earlier instant, the zone's short name next to the input); `hourCycle` on `time` columns; a pattern keeps its layout; an unresolvable zone retries its alias, else uses the browser's zone and names it once in the page chrome.
6. D89: `layout.brand.version` small and muted next to the brand title, a tooltip in the collapsed rail; never outside the `app` layout; a version breaking the pattern is not shown.

### Security

- Tabs and user menu entries are same-origin `get` links only (`localHref`); anything else is dropped, never rendered as a link. Sign-out stays the renderer's own control.
- A confirmation can only be skipped by an explicit `confirm: false`; a malformed `confirm` still drops the command (D43). The double-click guard keeps a stray second click from confirming.
- The time zone is display only; the wire stays UTC; an unknown zone is never applied silently.
- The version is shown only in the `app` layout and only when it matches the spec pattern (no markup).

### Acceptance criteria

- Tests per item against the spec fixtures of D85–D89; screenshots of tabs, user menu, default confirmation, zone label and version (light, dark, phone); owner feedback before merge.

### Known limits (follow-ups)

- `xk.datetime` is held in one module-level ref per bundle, set by the page shell. One app per page is fine; concurrent SSR renders in one process could briefly format with another request's zone until hydration. A per-page view passed to every formatter is the follow-up.
- Native `time` and `datetime-local` inputs follow the browser's 12/24-hour display; the datetime field shows the value in the app's zone and hour cycle on the line under the input, the `time` field does not yet.
- D86 entries live in the header dropdown on phones too (reachable there); the phone drawer has no separate user section.

## VUE-21 — Renderer side of spec D79–D84

> **Status:** Done. XIT-180: part 1 vue#60 (pin 0.6.0-alpha.10, D83, D80), part 2 vue#63 (D79, D81, D82, D84).

- **Priority:** P1
- **Dependencies:** spec 0.6.0-alpha.10 (spec #31, XIT-178).

### Context

Spec D79–D84 closed gaps the coverage audit of 0.6.0-alpha.9 found. The renderer duties are in the spec's `docs/decisions.md` (D79–D84, "Behaviour to adopt"). Split into several PRs.

### Scope

1. Pin 0.6.0-alpha.10. D83: chart table view and tooltips use `ui.chart.value`/`min`/`max`/`x`/`y`/`label`.
2. D80: `createForm`/`editForm` show nothing (already the case); while a `fillOnCreate` filter is applied (`meta.filters` of the latest data answer), every `global` `modal` command of the same table loads with `fill[<name>]` (scalars and lists; ranges and `null` not sent), over `formRef.fill`. Never row, bulk or link commands or child forms.
3. D84: `rulesClient` and field `rules` vocabulary on blur and submit; only `required` blocks the submit, the rest only show their message.
4. D79: palette server search `GET /_xk/palette` when `xk.palette.search` (app layout only): `minLength`, 200 ms pause, one request in flight, modules after the local groups, "load more" per module, 429 pauses silently, 403 hides until the next visit, nothing stored.
5. D81: generate button on `text` fields with `generator`: `POST {endpoint}/generate/{name}` without passwords, masked, sensitive, hidden or locked values; `X-Xitekit-Parent` in child forms; a password value shown, never stored.
6. D82: realtime through a host-given client (`createXitekit` option): run progress on `private-xk.run.{runId}`, notifications on `settings.channel`; polling stays, HTTP is the authority.

### Security

- D80 fills only the actor's applied filters (already in the URL) and only global modal forms; the server's fill allowlist decides.
- D84 rules are UX only; the renderer never adds blocking beyond `required`.
- D79 results and D81 values are never stored (no storage, URL or logs); 401/419 go to session expiry; palette answers from before a visit or user change are dropped.
- D81 never sends secrets: passwords and their confirmation, masked, `sensitive`, hidden and locked values stay out of the request.
- D82 payloads are signals only; every result is fetched over HTTP; subscriptions end on sign-out and user change.

### Acceptance criteria

- Tests per item against the spec fixtures named in D79–D84; screenshots of the visible parts (palette modules, generate button, rule messages).

## VUE-18 — Column format options and header icons

> **Status:** Done. XIT-175 (vue#58).

- **Priority:** P1
- **Dependencies:** none (spec `column.schema.json`, already pinned).

### Context

Coverage audit against spec 0.6.0-alpha.9 (coordinator, 2026-12-06 22:05 Kyiv): column keys the renderer ignores today.

### Scope

1. `text` columns, `formatOptions`: `precision` (fraction digits for `number`, `percent`, `money`), `hideZero` (a zero shows as empty), `showSign` (`+` on positive figures), `hideSymbol` (money without the currency symbol, digits at the currency's scale).
2. `format: phone` shows the number internationally formatted (libphonenumber, already a dependency), `email` as text; with `asLink` they become `tel:` and `mailto:` links built from the value (never from server markup).
3. `format: uuid`, `boolean`, `enum`, `plain`: shown as the value (uuid in monospace, boolean through the boolean cell).
4. Badge `paintOverText` (solid instead of subtle), `hideText` kept; media `innerClass` on each thumbnail; base `titleIcon` before the header title.

### Security

- `tel:` and `mailto:` links are built from the cell value after a strict check (digits and `+` only for phone, one address without spaces or `?` for email); a value that fails is plain text. No server string becomes markup; `innerClass` goes through `cssClass` like every class.

### Acceptance criteria

- Tests for every option on number, percent, money, phone and email cells, the link checks, badge and header icon.
- Screenshots of a table with the options (light, dark, phone); owner feedback before merge.

## VUE-19 — Accessibility and form helper strings

> **Status:** Done. XIT-176 (vue#61).

- **Priority:** P1
- **Dependencies:** none (spec dictionary keys already pinned).

### Context

The spec dictionary has renderer strings that nothing uses yet: `ui.a11y.skip_to_content`, `ui.a11y.masked_value`, `ui.password.caps_lock`, `ui.form.characters_left`, `ui.form.required`, `ui.form.optional`, `ui.state.saving`, `ui.state.offline`, `ui.table.sort_clear`, `ui.money.amount`, `ui.phone.number`, `ui.theme.light` / `dark`.

### Scope

1. A skip link to the main content in every layout.
2. Masked values (cells, detail values, masked fields) carry `ui.a11y.masked_value` for screen readers.
3. Password inputs warn about Caps Lock while focused.
4. Text inputs with `maxLength` show the characters left. (`rulesClient` moved to XIT-180: spec D84 defines its vocabulary and client messages.)
5. The submit button says `ui.state.saving` while it saves; an offline notice while the browser reports no network.
6. Sort menus offer `ui.table.sort_clear`; money and phone sub-inputs get their accessible names; the theme toggle names light and dark.

### Security

- Nothing new is sent; Caps Lock and online state are read locally and never leave the page.

### Acceptance criteria

- Tests per item, an axe-style check of the playground pages where practical, screenshots of the visible ones.

## VUE-20 — Reorder in widget and page tables (D92, D93)

> **Status:** Done. XIT-177 (vue#66).

- **Priority:** P2
- **Dependencies:** spec 0.6.0-alpha.15 (spec #35 D92, XIT-189; spec #36 D93, XIT-191).

### Scope

1. Pin 0.6.0-alpha.15 (D91 needs nothing from a renderer). D93 applies the same rules to page tables: no synthetic handle column, no `up`/`down` across pages, tracked partial reload, query changes wait for a move, refusal held until the next full visit.
2. A lazy widget with `features.reorder: true` whose table has `sortableRows` shows move up, move down and drag in its own `drag_handle` column; without that column, without the flag or on an embedded widget nothing is offered (the column is not rendered).
3. Active only when the widget's last answer is in the default order: `meta.sort` equal to `sort.default` (a descending default fails closed), no `meta.filters`, empty search term and fields; otherwise disabled with `ui.table.reorder_default_order`. Disabled while a widget request or a reorder call is in flight.
4. Every move is `POST {table.endpoint}/reorder` `{op: "order", keys}`: the two adjacent rows on screen for a button (never past the first or last row on screen), every row on screen for a drag.
5. After a call: rollback on failure; 400/403/404 show the server's `{message}` (escaped) or the state text; re-request the widget's `url` with its query, except after 401/419 (session expiry) and 429 (no re-request before `Retry-After`).

### Security

- Keys only from rows on screen, at most 500 (D68); the flag is presentation only, the server checks every call (D52).
- No reorder while filters or search hide rows, so a move never permutes rows the user cannot see.

### Acceptance criteria

- Tests for up, down, drag, the default-order rule, failure rollback with messages, no re-request after 401/419/429, in-flight lock and the embedded case, against `dashboard/valid/lazy-table-reorder.json` and the `sortable-rows` answer.

## VUE-17 — Chart widget (D78)

> **Status:** Done. XIT-167.

- **Priority:** P1
- **Dependencies:** spec D78 (0.6.0-alpha.9, XIT-165). rs data builder XIT-166 (rs #40).

### Context

Owner, 2026-12-06 18:41 Kyiv: a set of charts with a good render and live updates, fed by a standard backend data builder; ten base types. Owner chose Apache ECharts (SVG renderer) over hand-drawn SVG (decision card, 21:31 Kyiv).

### Scope

1. Repin spec 0.6.0-alpha.9. `chart` widgets on dashboards and detail pages (D77 block type; an embedded empty chart block is left out).
2. Ten kinds through ECharts with the SVG renderer, tree-shaken (`echarts/core`), exact pin, external in the library build: `line`, `area`, `bar`, `bar_horizontal`, `radar`, `pie`, `donut`, `funnel`, `scatter`, `gauge`. `stacked` (nulls count as 0, negatives stack down), lines break at `null`, bars and areas from zero, pie and donut tooltips with the share.
3. Data checked against the kind before drawing (the spec's `chartProblems` rules, figures as safe integers or canonical decimal strings); an embedded chart that breaks them shows the error state, a lazy answer that does not fit too.
4. Formatting: `valueFormat` (`number`, `percent`, `money` with currency) through `Intl.NumberFormat` in the interface locale, exact for decimal strings in tooltips and the table, compact on axes; `date` labels without conversion, `datetime` in the browser zone, label format by `xUnit`.
5. Look: theme colors from the CSS tokens (series `color` tokens, otherwise a palette from primary), light and dark, legend by the D78 default, `height` sm/md/lg, responsive (resize observer), phones first.
6. Accessibility: `title` as the accessible name, series told apart without color (markers and dash patterns on lines, decal patterns on bars, labels on slices), a table view toggle (`ui.chart.show_table` / `show_chart`), `ui.chart.empty`.
7. Lazy and live: `url` loads like a lazy stat; `refreshMs` re-requests while the page is visible, one request per chart, at most 4 widget requests in flight across the page with refreshes behind first loads, backoff doubling to `min(10 × refreshMs, 1 h)` and never before `Retry-After`, data kept and marked `ui.chart.stale` on failures, dropped on 403/404 (state shown) and 401/419 (session expiry), stopped on unmount, user change and in guest/auth layouts.
8. Playground page with every kind, screenshots light, dark and phone.

### Security

- Values only: labels, series labels and axis titles are drawn as SVG text or escaped in the tooltip formatter; no server text reaches HTML unescaped. Colors are tokens resolved to theme colors, never raw CSS from the server.
- Nothing remote: ECharts is bundled by the host, no fonts or scripts from another origin; the CSP baseline stays.
- Lazy URLs pass `safeWidgetUrl`; no redirect is followed; refused data is dropped from the screen at once.
- Polling stops on hidden tabs, sign-out and user change, so an unattended tab does not keep asking.

### Acceptance criteria

- Tests: every valid chart fixture renders, every invalid one is refused; formatting (exact decimals, money, percent, dates); refresh scheduler (cap, order, backoff, Retry-After, 401/403/404 handling, visibility, stop on user change); detail chart block.
- Screenshots light, dark and phone; owner feedback before merge.

## VUE-16 — Two-factor sign-in challenge and settings (D76)

> **Status:** Done. XIT-172.

- **Priority:** P1
- **Dependencies:** spec D76 (0.6.0-alpha.7, pinned by XIT-170). rs XIT-171 serves the flow; the renderer follows the spec and the fixtures.

### Context

Owner, 2026-12-06: two-factor authentication (TOTP and recovery codes) in the xitekit core, spec, rs and vue, then a downstream app. The UI goes into a client cabinet for ordinary users, so the secrets must never leak.

### Scope

1. **Challenge (`auth.twofactor`).** With both `code` and `recovery_code`, one input at a time, starting with `code`, and a toggle link (`auth.twofactor.use_recovery` / `use_code`). The hidden input is sent as `""`; in recovery mode `remember_device` is hidden and sent as `false`. Focus moves to the shown input. Without `recovery_code`, no toggle.
2. **Settings (`profile.twofactor`).** The status, the recovery codes left (a warning at 3 or fewer), the form's re-authentication fields, and one button per listed action; no generic submit. Actions are plain-JSON POSTs with `X-Xitekit: 1` and CSRF to `{endpoint}/enable|confirm|recovery-codes|disable`, only to an endpoint under `/_xk/profile/`.
3. **Enroll.** `enable` answers a setup: the QR code is drawn locally as inline SVG from `otpauthUri` (library `uqr`, owner approved, exact version), the setup key in groups of four with a copy button, the scan hint, a code input and Confirm / Cancel. A setup that fails the D76 checks (URI secret differs, extra or repeated parameters, weak algorithm, non-base32 key) shows an error and no QR code. A wrong code shows under the input; `409` goes back to the first step.
4. **Recovery codes.** Shown once in a dialog: notice, the codes as text, copy, download as a text file built from a Blob, closed only by its button. After it closes, and after `disable`, the page reloads (a full Inertia visit). `disable` asks first.
5. Owner, 20:29 Kyiv: the code as six large single-digit boxes (`OtpInput` on Nuxt UI PinInput, `otp`, numeric keyboard, paste fills all); a full code submits. The challenge has no digits hint in the contract, so it shows 6 boxes; the enrollment follows the URI's `digits`. A re-authentication `code` on the settings page stays a text input, because it also takes recovery codes.
6. Mock pages in the playground, screenshots light, dark and phone.

### Security

- The secret, the URI and the codes live only in component memory: never in props, history, storage, the URL, a toast or the console; dropped when the step or the dialog closes. The leak helper checks history, storage, location and title in the tests.
- No network request for the QR code: no image URL, no `data:` or `blob:` image (the CSP baseline needs nothing new). The download Blob URL is revoked right after the click.
- Values (the current password) go only to the form's own endpoint under `/_xk/profile/`, and are cleared after every answer.
- 401/419 calls `onSessionExpired`; 429 shows the message and counts down `Retry-After` on the buttons.
- Secret text is marked for session-replay tools (`ph-no-capture`, `rr-block`, `data-private`).

### Decisions

- Recovery codes are shown as escaped text when there are 1 to 16 printable strings of at most 64 characters, without the format and entropy checks of `check:schema`: the server has already replaced the old set, and hiding the new codes would lock the user out. If a `confirm` or `recovery-codes` answer cannot be read at all, an error toast shows and the page reloads to the new state. A setup, by contrast, fails closed (no QR code).
- The setup key has a copy button: on a phone the authenticator app usually runs on the same device, so the key cannot be scanned.
- Actions the status does not allow (`enable` while enabled, `disable` or `regenerate` while disabled) get no button: the server refuses them anyway.

### Acceptance criteria

- Tests: the toggle and what each mode sends; enable → QR (inline SVG, no image) → confirm → codes dialog (Escape does not close it) → reload; a mismatching setup shows no QR; 422 under the code and under the password; 409 back to step one; disable asks first; nothing sent outside `/_xk/profile/`; every valid `twoFactorResponse` fixture read, every invalid setup refused.
- Screenshots light, dark and phone; owner feedback before merge.

## VUE-15 — Detail page from standard blocks

> **Status:** Done. Part A: XIT-161 (vue#54). Part B: XIT-170 on spec D77 (0.6.0-alpha.8).

- **Priority:** P1
- **Dependencies:** Part A none. Part B: spec D77 detail blocks (XIT-168), rs builder helpers (XIT-169).

### Context

Owner, 2026-12-06: after the forms, the view page of a record, "with blocks". Then, 18:41 Kyiv: everything must be cut from standard components, so such pages are assembled quickly and the same way; charts (ten base types, a server data builder) are a separate task (XIT-165 spec, XIT-166 rs, XIT-167 vue). Today the detail page (D54) is one component: a heading that repeats the breadcrumbs, commands next to it, key-value sections as full-width cards, then dashboard widgets.

### Part A (vue only, no contract change)

1. Standard blocks as exported components, each usable on its own in a custom page and by the detail renderer: `XitekitDetailHeader` (title, description, commands; `page` makes it the page's own header), `XitekitDetailCommands`, `XitekitFieldsBlock` (a titled key-value section), and the existing stat and table widgets through `XitekitWidgetGrid`. The detail renderer only composes them.
2. Title once: under a layout whose breadcrumbs carry the title (as tables and forms), the header shows only the description; the record commands go to the page-actions area next to the breadcrumbs, else they stay in the header.
3. Fields block look: a definition grid of label above value (quiet small label), no divider under the block title, an empty value as a dash, long values spanning, several media as a gallery of larger thumbnails; one column on phones. (A label column with row dividers was tried and dropped: stacked pairs read better in two and three columns.)
4. Phones: every block one column, commands wrap without overflow, 44 px targets.
5. A playground page with every block (`/mock/detail-all`), light, dark and phone screenshots before and after.

### Part B (XIT-170, spec D77 first)

An optional `blocks` list on detail pages, in display order on a 12-column grid with `span` (one column on phones): `fields` (today's sections), `stats`, `table`, `media` (a gallery of the record's images and files), `activity` (a timeline of who did what when), `chart` (reserved for XIT-165), and `component` (an app block from `defineRegistry`). A header `status` badge and a few `meta` facts under the title. Proposal sent to the spec thread; not started.

### Security

- Part A changes layout only: no new requests, data or storage. Masked values keep the reveal flow (POST reveal, value in memory only, cleared on record change and unmount). Commands keep their checks (confirm, `localHref`, `noopener` on new tabs) wherever they render; moving them to the page-actions area must not drop the confirmation or the running/locked state.
- Part B: every block is absent when the actor may not see it (no placeholder, no access key on the wire); media URLs pass the existing safe-URL checks; activity texts are plain text; a component block gets only its own props.

### Acceptance criteria

- Part A: screenshots light/dark/phone before and after, owner feedback before merge. Tests: title not repeated under the layout, commands in the page-actions area with confirm and loading intact, blocks render on their own.

## VUE-14 — Forms design pass: every field type, modal and edit page

> **Status:** Done (XIT-160, vue#52).

- **Priority:** P1
- **Dependencies:** none (child forms stay VUE-9 / XIT-148).

### Context

Owner, 2026-12-06, after the table was approved: check every field type, especially custom (component) fields, and the overall look of the modal form and the full edit page. A playground page with one field of each type (`/mock/form-all`, a registered `ColorPicker` component field) shows the current state.

### Scope (vue)

1. Date and time: the clear button sits inside the field (trailing slot). Native inputs stay (decision, see below). A stored instant with an offset shows empty by design: the spec allows only canonical UTC (`…Z`); the playground value was wrong and is fixed.
2. Phone: a compact country picker (calling code) so the number keeps most of the width on phones.
3. Page title once: in a layout whose breadcrumbs carry the title, the form card shows only the description (as tables do).
4. Actions: a sticky action bar at the bottom of a page form (Save, and Cancel to the page's back link, else the nearest linked breadcrumb); two equal buttons on phones. Auth and profile presets keep their plain submit row. The modal footer already has Cancel and Save and stays.
5. Rich text and Markdown: no stray indent, a sensible minimum height, a toolbar band.
6. Upload fields: a clearer drop zone (icon and "Drop files here" from `sm` up, Choose file, then the accepted types and size limit as the button's description).
7. Spacing: help texts, switches, radios and checkboxes aligned to one rhythm; light, dark and phone.
8. Owner, 2026-12-06 17:02 Kyiv: number inputs on Nuxt UI `UInputNumber` and a polished money field with its currency. The value path stays exact (D68): the wire value comes from the typed text, the float only shows it, and values a float cannot spell keep the decimal text input.
9. Owner, 17:15 Kyiv: model select with search, tree (nested set) and multiple: chips for picked records, tree connectors. The server side (a configurable options API for models) is rs work, raised with the coordinator.
10. Owner, 17:21–17:23 Kyiv: multiple model select as tags; phone validated with libphonenumber, number shown without the calling code the picker shows, picker and number joined in one input group.

### Security

- Values, names, upload and save protocols do not change; number and money values stay exact decimal strings (tests cover 2^53+1 and long amounts). Date/time conversion keeps the existing validation (an unparsable stored value shows empty and sends what the server sent, never a guessed date). Accepted-type and size hints are text from the schema, escaped as today.

### Acceptance criteria

- Screenshots before and after: page form light/dark/phone, modal; owner feedback before merging.
- Tests: sticky bar and Cancel target on page forms only, title not repeated under a layout that shows it, upload limits text.

### Decisions

- Native date and time inputs stay. On phones they open the system picker, which beats any in-page calendar for touch, and their text follows the browser's language. A Nuxt UI date field would add a calendar popover and its own parsing for no gain in a client cabinet. The schema's `format` pattern already shows the value in the interface locale under the field.
