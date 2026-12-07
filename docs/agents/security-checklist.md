# Security checklist (xitekit-vue)

Walk the whole diff against this list before every push. It follows the "Security and contract checklist" of `docs/backlog.md` in xitekit-spec, plus the renderer's duties (`xitekit-spec/docs/security.md` §8, "Security model" in `README.md` here).

1. **Contract.** The change follows the pinned spec (`spec.lock`). Behaviour the spec does not define goes to the spec first. A payload the spec refuses fails safe: render less, request nothing, never crash (`tests/hostile-fixtures.test.ts`).
2. **Links.** Every navigation target goes through `safeLocalHref` / `safeNavHref`, display links through `safeHref`, protocol calls through `safeEndpoint` (`src/security/href.ts`). Computed targets stay `endpoint + "/" + encodeURIComponent(String(key))`. No new open redirect.
3. **No HTML from data.** No `v-html`, `innerHTML` or `eval` (eslint bans them). Inline text goes through `src/security/inline.ts`. Head texts are set as `document.title` or attribute values.
4. **Secrets.** Masked values never show or travel (`isMasked`, D113). Passwords, one-time codes and `sensitive` fields are never prefilled, logged, put in URLs, query strings, storage or `dependsOn` requests, and are cleared after a submit. Show-once secrets live in memory only.
5. **Storage.** Browser storage holds only the colour scheme, palette ids and shown toast ids (`tests/security-model.test.ts`).
6. **Requests.** Only same-origin endpoints; `X-Xitekit` on protocol calls; 401/419 stop polling and call `onSessionExpired`.
7. **CSP.** No inline script, no third-party origin, no remote font or image from the theme (`src/theme.ts` filter).
8. **Names and data.** No private names (`npm run check:scrub`); fixtures and playground data are synthetic.
9. **Tests.** Every new rule has a denial test: a refused value, an unsafe link, a hostile fixture.
10. **Dependencies.** New ones pass `npm run check:licenses`; the lockfile is edited by hand.
