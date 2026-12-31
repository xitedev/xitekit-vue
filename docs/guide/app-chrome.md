# App chrome

The app layout around the pages: user menu, page tabs, confirmations, time zone, version, document head, accessibility helpers and the command palette.

## User menu

The avatar dropdown in the header shows the user's name and email, then the host's account links, then Sign out:

```ts
createXitekit({
  userMenu: [
    { label: 'auth.profile.title', href: '/profile', icon: 'i-lucide-user' },
  ],
})
```

Labels are dictionary keys or text. Links must be same-origin paths (`createXitekit` throws otherwise). The server still authorizes the pages they open.

A server that sends `xk.userMenu` (D86) replaces these links with its own entries and dividers; the host links stay the fallback for a server that sends none. Entries whose `href` is not a same-origin path are dropped, and the current page's entry is marked `aria-current="page"`.

## Page tabs, confirmations, time zone, version

- **Tabs (D85).** `xk.page.tabs` show as a tab bar under the title and breadcrumbs (app layout only). Each tab is a link to its own page; the current one is `active`, else the first whose path is the URL's.
- **Confirmations (D87).** Every one-click action (row, toolbar, detail, bulk without fields) asks "Run “…”?" first unless the command has `confirm: false`. The confirm button ignores clicks in the first 300 ms, so a double click on a command never confirms it. A row may reword it with `rows[].confirms` (D96): the row's own text, never a weaker `danger`; a malformed entry hides that command on that row.
- **Time zone (D88).** `xk.datetime` `{timeZone, hourCycle, dateStyle}` applies to every instant shown (cells, stats, detail values, notifications, chart axes) and to `datetime` inputs with time, which edit wall time in that zone and show its short name. Without it the browser's zone and the locale's hour cycle are used. A zone the browser does not know is retried under its old name (`Europe/Kiev`), else the browser's zone is used and named once under the page title.
- **Version (D89).** `layout.brand.version` shows small next to the brand, in the app layout only.
- **Document head (D125).** `xk.head` sets the tab title (`head.title`, else the last breadcrumb, the page title, the preset or dashboard title; joined with `head.appName` or the brand title by `titleTemplate`, default `{title} · {app}`) and the `meta[data-xk-head]` tags: description, theme colour (one tag for the forced theme), robots, and Open Graph on public `guest` pages with `robots: index`. `app` and `auth` pages are always `noindex, nofollow`. It is applied after every full visit, host pages included; partial reloads and JSON loads change nothing. Render the same tags server-side with `data-xk-head` and the root title as `<title data-xk-default="App name">`. Do not set titles with Inertia `<Head>` on apps that send `head`.

## Idle-session warning

With `xk.session` `{idleSeconds, warnSeconds}` (D244) and a signed-in user, the app layout warns before the server's idle timeout signs the user out. It first asks the server how much time is left (`GET /_xk/session`, which never extends the session), so activity in another tab counts; the warning opens only when fewer than `warnSeconds` (default 120) remain. "Stay signed in" posts `POST /_xk/session`, the only call that extends the session; "Sign out" signs out; Escape means stay. A `401`, `419` or zero time left takes the session-expiry path (`onSessionExpired`). Move both calls with `createXitekit({ endpoints: { session } })` (same-origin only). The notifications poll never counts as activity.

## Password confirmation

When the page carries `xk.passwordConfirmation` (D253), the app layout mounts the renderer's password dialog. It opens only when a call the user started (a modal form's load or save, generate, a plain command, a bulk run, a reorder, a reveal, an upload, an export, the profile settings actions, saved views) answers `423` with `X-Xitekit-Confirm: password`. The password goes to `POST /_xk/auth/confirm-password`; after its `204` each waiting call is sent again once. Cancel, `Escape` or a page visit ends the waiting calls with their `423`. A host calling the exported `getJson` for its own user-started action passes `prompt: true`. The `auth.confirm` page (`preset: "auth.confirm"`) renders in the auth layout with the dictionary texts.

## Accessibility helpers

- Every layout starts with a "Skip to content" link (visible on focus) that moves focus past the header and menu.
- A "You are offline" notice shows while the browser reports no network (read from `navigator.onLine`; nothing is sent).
- Masked field labels tell screen readers "Hidden value"; masked table and detail cells say it before the mask. Required editors, lists, uploads and custom fields (no native required control) say "Required".
- Password inputs say "Caps Lock is on" under the input while it has focus (from key events; nothing leaves the page).
- Textareas with `maxLength` show the characters left; text inputs (not passwords) show them within the last fifth. Lengths count UTF-16 units, as the input's own `maxlength` does.
- A form says "Saving…" in a live region while it saves.
- A chosen descending sort offers "Remove sorting" (back to the table default) as its next step, unless the default sorts the same column.
- "Skip to content" focuses the page heading (or the `<main>` of the auth and guest layouts).
- Money amount and phone number inputs are named with their field label ("Price: Amount").
- The theme toggle is a switch named "Toggle theme: Dark" (on while the dark theme is on); its tooltip names the current theme.

## Command palette

The app layout renders the server's menu (`shared.xk.menu`, built per project, for example with the xitekit-rs `Menu` builder) in a sidebar. Below `lg` it is a drawer behind the menu button, closed after each visit, with larger tap targets; the header then keeps only the command palette and the notifications bell, and topbar items, the locale switcher and the theme toggle move into the drawer (a dot on the menu button stands for a topbar badge). An entry is active when the server says so; when the server marks no entry, the one whose local link best matches the current URL is active (whole path segments, the longest match, `/` only on itself, never an external link), and its groups open. That is display only: it grants nothing, and the server still checks every route. The page title is the last breadcrumb rather than a second heading in the header, a table page's global commands sit at the end of that row, the command palette's search sits on the header's left, the user menu in its right corner, and the light/dark switch at the foot of the sidebar next to the collapse button. Group titles are bold and brighter than links, links below the first level are lighter, and every nested group indents its children on a guide line of its own, under the group's icon or, without one, under its title; on the open tree only the current page's link gets the tinted pill, and the groups on its trail are tinted with a highlight bar on each guide line. Breadcrumbs truncate long titles, and on phones a trail longer than two shows the last two after an ellipsis that links one level up.

The app layout has a command palette: the search button in the header, or <kbd>Ctrl</kbd>+<kbd>K</kbd> (<kbd>⌘</kbd>+<kbd>K</kbd> on Apple devices) anywhere, on any keyboard layout. An editor that handles the chord itself keeps it, and the palette does not open over another dialog. It lists:
- **Recent**: the last five pages opened from the palette, before the user types. Only menu ids are stored (`localStorage['xitekit:palette-recent']`); labels and links always come from the current menu, so an entry the server stopped sending is not offered.
- **Commands**: the toolbar commands of the tables on the page, with the table title when the command has no description. They run as their buttons do (a confirmation first when the command asks for one, a modal command opens its form) once the palette has closed, and are disabled while the table is busy.
- **Pages**: the menu links (up to 50 results), with their groups as a suffix. Local links are Inertia visits; external links and `target: _blank` leave the app as their menu items do.

A page component of your own offers commands with `usePaletteCommands(() => [{ id, label, icon, description, disabled, run }])` while it is mounted (outside the app layout it does nothing). The palette is not shown when there is nothing to list. It opens with Nuxt UI's modal animation, the highlighted item slides a hair to the side, and both stay still under `prefers-reduced-motion` or `createXitekit({ motion: false })`.

With `shared.xk.palette.search` (D79) the palette also asks the server: `GET /_xk/palette?q=` (`createXitekit({ endpoints: { palette } })` to move it, same-origin only) 200 ms after typing stops, once the term has `minLength` characters (default 2). Server modules come after the palette's own groups, each with "Load more" while it has a cursor; URL results are Inertia visits and event results go to `onClientEvent`. Results are never stored.
