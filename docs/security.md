# Security model

xitekit pages may serve untrusted users, such as a client cabinet. The renderer is one layer of defence. **Authorization always stays on the server**: every page, load, save, options, selection, command, reveal and upload call must check the session, the actor's scope and the ability again. Never rely on what the renderer hides.

## What the renderer guarantees

- **No markup from the server.** Server text is rendered as escaped text. Inline help and descriptions allow only `<b>`, `<i>` and `<a href>` with a safe link, through a tokenizer, not HTML. `rich_text` and `markdown` values are parsed by the editor into a restricted document schema (no images, no scripts, links through the same safe-link check), never inserted as HTML. Lint forbids `v-html`, `innerHTML`, `insertAdjacentHTML`, `document.write`, `eval` and `new Function` in `src/` (`eslint.config.js`). `tests/security-model.test.ts` scans the tree for the same patterns.
- **Same-origin requests only.** Every request and navigation target is checked as a whole before use (D25: `localHref`, `endpoint`, widget URLs, options and command targets). The host endpoints in `createXitekit({ endpoints })` must be same-origin paths, or `createXitekit` throws. A refused URL is never requested. Redirects in JSON answers are followed only when they are a `localHref`. Plain-JSON calls carry `X-Xitekit: 1` (D24) and Inertia's CSRF header, and use `redirect: "error"`.
- **Secrets stay out of URLs, storage and logs.**
  - Password inputs start empty, are cleared after every answer, and never go into preserved state.
  - Passwords are left out of `/resolve` and `/validate` bodies. They are never sent as `values[...]` in an options URL, because GET queries land in server and proxy logs.
  - Revealed values live only in the view: never in history state, storage or the URL, and they are dropped on new rows.
  - The renderer never puts a lockedState token (D66) or an upload token into a URL or web storage. Tokens that arrive in page props sit in history with those props; see the server duties below.
  - Browser storage holds only the colour mode, the ids of recent palette pages and the ids of toasts already shown. A sign-in page forgets the recent pages, so the next person on a shared device does not see them.
  - Signing out from the user menu forgets those recent pages and toast ids, and clears Inertia's history once the logout succeeds. A page the server sends for another signed-in user (a guest signing in and a sign-out included), or with `clearHistory`, counts as an actor change: before it renders, the renderer forgets the recent pages, the shown toast ids and the toasts on screen, the phone-code trail, and stops live polls, refreshes and subscriptions; a visit that keeps the page component mounts it afresh, so no typed or revealed value of the previous actor stays on screen.
  - A child form's `parent` handle (D73) is sent only as the `X-Xitekit-Parent` header to that child form's own endpoints, never in a URL or body, and is never stored. Masked, `sensitive` and password fields never travel as `fill` or options `dependsOn` values.
  - A created secret (D74) is shown once as text, kept only in that dialog's memory, marked for session-replay tools to skip, and gone when the dialog closes. A lost save answer is never resent automatically.
  - Unsaved form values stay in memory only; the leave guard stores nothing.
  - Saved table views (D246) live on the server: the list is fetched with `cache: "no-store"` each time the menu opens and kept in memory only. A save sends the table's current query pairs, which never hold a masked or hidden column, and never `page`.
  - A table export (D245) is fetched with `X-Xitekit: 1` and `no-store`, never opened as a plain link; only an answer of the requested media type is saved, under a cleaned name with the extension of the requested format, through an object URL revoked shortly after the click; a download still on its way when the table goes away is aborted, and after a `429` the control waits for `Retry-After`.
  - The password confirmation dialog (D253) opens only right after a call the user started by a click or a submit answered `423` with `X-Xitekit-Confirm: password`, and only on a page that carries `xk.passwordConfirmation`. Its texts come from the dictionaries, never from the answer. The password goes only to the fixed `/_xk/auth/confirm-password` with `X-Xitekit` and the CSRF token, lives only in the input and is cleared after each attempt and on close. Each waiting call is sent again exactly once after the `204`; a page visit or cancel ends them with their `423`.
  - Cookies are only read (`XSRF-TOKEN`).
  - The library logs only development warnings about invalid payloads.
- **An expired session stops.** A 401 or 419 from a JSON call, a 401 from a page-form save (outside the sign-in presets, where 401 means wrong credentials), a failed locale switch and the notifications poll all go to `onSessionExpired`. The notifications poll stops, and no call is retried with the old session. On a page-form save, a 419 reloads the page props for a fresh CSRF token and keeps the typed values, passwords excepted.
- **Hidden means absent.** A field, column, command or menu item the server leaves out is not rendered, and nothing is invented in its place (the active menu entry taken from the URL only highlights an entry the server sent). Masked values are rendered as masks, attributes included.

## What the server must do

- Check access on every call (above), and leave out what the actor may not see; do not just mark it hidden.
- Send no secret in page props. Inertia keeps page props in the browser history, so use masks and `reveal` for sensitive values. Set Inertia's `encryptHistory` on authenticated pages, and `clearHistory` on sign-out.
- Keep every client-held reference opaque and bound to the actor (lockedState, D66). A raw id the client could swap is not enough.
- Answer `401` / `419` on an expired session.
- Bind every child-form handle (D73) to the actor, the session, the parent and the child form; check it on every child call, answer `Cache-Control: no-store`, and never log the `X-Xitekit-Parent` header. A key a child returns is still checked by the parent's own save.
- Send a created secret only in a JSON save answer (`saveResponse.secret`, D74), never in props, flashes or toasts.
- Send `export` (D245) only to actors with the export ability, and mask `sensitive` columns in every file; answer every export and views call with `Cache-Control: no-store`, and bind views to the actor, tenant and table with one bare `404` for any other id (D246).
- Keep secrets out of URLs. Table search and filter values, and modal `fill[...]`, travel in GET queries by the spec, so they end up in server logs and history. Do not offer filters on secret values.
- Send the usual security headers: a strict `Content-Security-Policy`, `Referrer-Policy: strict-origin-when-cross-origin` or stricter, `X-Frame-Options` / `frame-ancestors`, and `Secure` / `HttpOnly` / `SameSite` session cookies.
