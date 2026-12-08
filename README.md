# xitekit-vue

Vue 3 + Inertia v3 + Nuxt UI v4 renderer for xitekit.

Status: alpha, pre-1.0 (the spec's 1.0 checklist is `docs/v1-readiness.md` in xitekit-spec). The package is `@xitedev/xitekit` at `0.0.0` and is not published to npm; install it from git (see [Install from git](#install-from-git)).

## Stack

- Vue `^3.5.47`
- `@inertiajs/vue3` `^3.11.0` (and `@inertiajs/core` `^3.11.0`)
- `@nuxt/ui` `^4.13.1` with `ui({ router: 'inertia' })`, and `reka-ui` `^2.11.0`, which must be the one copy that `@nuxt/ui` depends on (leave it out of your own dependencies)
- Tailwind CSS `^4.3.5`
- TypeScript
- Vite library build

The JSON contract lives in [xitekit-spec](https://github.com/xitedev/xitekit-spec). This repo pins it in `spec.lock` (the version and commit are in that file) and vendors the parts it uses in `vendor/xitekit-spec` (see [Spec sync](#spec-sync)).

Related repositories:

- https://github.com/xitedev/xitekit-spec
- https://github.com/xitedev/xitekit-rs
- https://github.com/xitedev/xitekit-php

## Install

From npm, once the first release is out (nothing is published yet; [`docs/release.md`](docs/release.md) is the checklist):

```bash
npm install @xitedev/xitekit @iconify/vue @inertiajs/core @inertiajs/vue3 @nuxt/ui tailwindcss vue
```

The registry package carries the built `dist/` (no install script runs), its types (`dist/index.d.ts`, the spec types inlined), the licence and `THIRD-PARTY-NOTICES.md`, and a provenance statement that links it to the commit and workflow that built it (`npm audit signatures` checks it). The [Setup](#setup) (Vite, CSS, Inertia) is the same for both installs.

### Compatibility

| `@xitedev/xitekit` | xitekit-spec | Vue | Inertia | Nuxt UI |
| --- | --- | --- | --- | --- |
| git `main` (unreleased) | 0.8.0-alpha.24 (`spec.lock`) | `^3.5.47` | `^3.11.0` | `^4.13.1` (reka-ui `^2.11.0`) |

A release adds its row here; the spec version is the one in `spec.lock` at the release commit. A backend (xitekit-rs, xitekit-php) must speak the same spec version.

## Install from git

The package is not on npm yet. Pin it as a git dependency by commit SHA (or by a release tag once they exist), never by branch:

```json
{
  "dependencies": {
    "@xitedev/xitekit": "github:xitedev/xitekit-vue#<commit-sha>",
    "@iconify/vue": "^5.0.5",
    "@inertiajs/core": "^3.11.0",
    "@inertiajs/vue3": "^3.11.0",
    "@nuxt/ui": "^4.13.1",
    "tailwindcss": "^4.3.5",
    "vue": "^3.5.47"
  },
  "devDependencies": {
    "@vitejs/plugin-vue": "6.1.1",
    "vite": "8.4.1"
  },
  "allowScripts": {
    "github:xitedev/xitekit-vue": true
  }
}
```

- `dist/` is not committed. On a git install npm clones the repo, installs its dev dependencies and runs the `prepare` script (`vite build`), so the first install takes a while and needs Node 22 or newer. The lockfile records the resolved commit.
- The peers are `^major` ranges from the tested minimum: `vue` `^3.5.47`, `@inertiajs/vue3` and `@inertiajs/core` `^3.11.0`, `@nuxt/ui` `^4.13.1`, `tailwindcss` `^4.3.5`, `@iconify/vue` `^5.0.5`. `reka-ui` is `^2.11.0` from the version `@nuxt/ui` 4.13.1 depends on, and must resolve to the one copy your `@nuxt/ui` uses: a second copy splits reka-ui's injection contexts (the table's tooltip provider stops reaching Nuxt UI's tooltips). `@nuxt/ui` depends on one exact reka-ui version, so leave `reka-ui` out of your `package.json` and let npm satisfy the peer with that copy (on pnpm or yarn, check `pnpm why reka-ui` / `yarn why reka-ui` shows one version); if you must list it, pin it to exactly `npm view @nuxt/ui@<your version> dependencies.reka-ui`, never a bare or `^` range, which can install a second, newer copy. The range only spares a peer conflict when `@nuxt/ui` moves to a newer reka-ui 2.x; reka-ui is tested only at the version the newest in-range `@nuxt/ui` depends on (the lockfile's minimum comes from `@nuxt/ui` 4.13.1). `@inertiajs/core` must be the copy your `@inertiajs/vue3` uses (the renderer registers an Inertia visit interceptor on the app's router). `npm ls reka-ui @inertiajs/core` must show one version of each. The lockfile tests the minimum of each range; `scripts/check-peer-range.sh` (run before a release and when a peer publishes a new version) tests the newest versions in range and fails on a duplicate copy. npm installs missing peers on its own, but list them (all but `reka-ui`) in your `package.json` so the versions stay under your control. Runtime dependencies (`echarts`, `libphonenumber-js`, `uqr`) stay pinned exactly: `libphonenumber-js` metadata decides which phone numbers are valid, as the spec's vectors expect.
- `allowScripts` approves the `prepare` build. npm 11 warns about unreviewed install scripts today and will block them in a later release (try it now with `--strict-allow-scripts`). For git dependencies the key is the repository spec (optionally `#<sha-prefix>`), not the package name, so `npm approve-scripts @xitedev/xitekit` does not cover it. Nuxt UI pulls in `vue-demi`, whose `postinstall` needs the same approval in your project.

### `git+ssh` in `package-lock.json`

npm writes `"resolved": "git+ssh://git@github.com/xitedev/xitekit-vue.git#<sha>"` into the lockfile even when `package.json` says `github:` or `git+https://`. Checked with npm 11.21.1 (Node 24, a scratch project, the public repository at a pinned SHA):

| Spec in `package.json` | `resolved` in the lockfile | Installs without SSH | `prepare` runs (`dist/` built) |
| --- | --- | --- | --- |
| `github:xitedev/xitekit-vue#<sha>` | `git+ssh://git@github.com/...#<sha>` | yes | yes |
| `git+https://github.com/xitedev/xitekit-vue.git#<sha>` | `git+ssh://git@github.com/...#<sha>` | yes | yes |
| `https://github.com/xitedev/xitekit-vue.git#<sha>` | `git+ssh://git@github.com/...#<sha>` | not checked (lockfile only) | not checked |
| `https://codeload.github.com/xitedev/xitekit-vue/tar.gz/<sha>` | the same `https://` URL | yes | **no**: the raw source without `dist/`, unusable |

- The `git+ssh` in the lockfile is only a record. For a GitHub repository npm fetches the commit as a tarball over HTTPS (`codeload.github.com`), then tries `git clone` over HTTPS, and uses SSH only when both fail. `npm install` and `npm ci` from such a lockfile worked with SSH blocked (`GIT_SSH_COMMAND` failing at once), and `prepare` built `dist/` both times. npm prints `skipping integrity check for git dependency`: the commit SHA is the pin.
- Use `github:` (or `git+https://`) with the full commit SHA. Do not use the codeload tarball URL: npm does not run `prepare` for a tarball, so the package has no `dist/`.
- CI without SSH keys: npm reaches the SSH URL only when the HTTPS fetches fail (a private fork, GitHub errors), and other tools that read the lockfile may use it directly. Rewrite it to HTTPS in the CI job, before `npm ci`:

  ```bash
  git config --global url."https://github.com/".insteadOf "ssh://git@github.com/"
  ```

  With this rewrite, git reaches `ssh://git@github.com/xitedev/xitekit-vue.git` over HTTPS with SSH blocked (checked with `git ls-remote`). Run it in the CI job only, not on a developer machine where SSH works. Never put a token into the dependency URL: npm keeps an authenticated `https://` URL in the lockfile as it is.
## Setup

The bundle imports Nuxt UI components from `@nuxt/ui/components/*.vue`, so it has to go through your Vite build with the Nuxt UI plugin. Plain Node cannot import it.

`vite.config.ts`:

```ts
import vue from '@vitejs/plugin-vue'
import ui from '@nuxt/ui/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [vue(), ui({ router: 'inertia' })],
})
```

Your main CSS file. The `@source` path is relative to that file and lets Tailwind see the classes in the library bundle:

```css
@import "tailwindcss";
@import "@nuxt/ui";
@source "../node_modules/@xitedev/xitekit/dist";
```

Then wire it into `createInertiaApp` as shown in [Usage](#usage).

## Docs

- [`docs/inertia-compat.md`](docs/inertia-compat.md) — how the renderer talks to an Inertia backend
- [`docs/release.md`](docs/release.md) — publishing preparation and the release checklist (nothing is published yet)
- [`docs/backlog.md`](docs/backlog.md) — planned work, as self-sufficient briefs for the next tasks
- [`docs/ci.md`](docs/ci.md) — CI jobs, the self-hosted runner and its threat model
- [`docs/theme.md`](docs/theme.md) — theme tokens: radius, density, fonts, shadows and colours
- [`docs/a11y.md`](docs/a11y.md) — accessibility checks, keyboard matrix, right to left
- [`AGENTS.md`](AGENTS.md), [`docs/agents/`](docs/agents/) — for coding agents: map, commands, contract map, how-tos
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — checks, commit rules and test data
- [`SECURITY.md`](SECURITY.md) — supported versions and private vulnerability reporting

## Usage

```ts
import { createInertiaApp } from '@inertiajs/vue3'
import ui from '@nuxt/ui/vue-plugin'
import { createXitekit, defineRegistry } from '@xitedev/xitekit'
import { createApp, h } from 'vue'
import ReportPage from './ReportPage.vue'

const xitekit = createXitekit({
  // Optional: your own page kinds, field types and layouts. Registration is
  // explicit; the library never globs for components.
  registry: defineRegistry({ kinds: { report: ReportPage } }),
})

createInertiaApp({
  resolve: (name) => xitekit.resolve(name) ?? resolveYourOwnPage(name),
  setup({ el, App, props, plugin }) {
    createApp({ render: () => h(App, props) }).use(plugin).use(ui).use(xitekit).mount(el)
  },
})
```

The host keeps the Nuxt UI Vite plugin (`ui({ router: 'inertia' })`) and lets Tailwind see the library classes:

```css
@import "tailwindcss";
@import "@nuxt/ui";
@source "../node_modules/@xitedev/xitekit/dist";
```

### Gradient primary colour

The full token API (radius, density, fonts, font size, shadows, status and surface colours per mode) is in [`docs/theme.md`](docs/theme.md).

`theme` makes the primary colour a gradient for the whole app (the host's own Nuxt UI components included):

```ts
const xitekit = createXitekit({
  theme: {
    primaryGradient: 'linear-gradient(135deg, #7c3aed, #c026d3)',
    // Optional solid fallback (sets `--ui-primary`, light and dark).
    primary: '#7c3aed',
  },
})
```

The gradient (`--xk-primary-gradient`) paints the solid primary surfaces Nuxt UI draws with `bg-primary`: solid buttons, badges and alerts, progress bars, checked checkboxes and switches, selected calendar days, the highlight bar of a navigation menu (`highlight`; the default active pill keeps `text-primary`), and stepper and timeline indicators. Text on it uses `primaryForeground` (white by default); a hover brightens it. Everything a gradient cannot paint keeps the solid `--ui-primary`: text, links, borders, focus rings and tints (`bg-primary/10`, soft and subtle variants). `primaryGradientDark` and `primaryDark` set dark mode; each defaults to its light value. Set `primary` to a colour inside the gradient so text and rings match it; it changes `--ui-primary` only, not the `primary-50…950` shades.

Only CSS gradients (`linear-`, `radial-`, `conic-`, `repeating-`) and plain colours are taken, with no `url()`, quotes or anything that could end the style sheet; a refused value is skipped (a development build warns). The rules sit in `@layer components`, so a utility on the element (`bg-none`) still wins, and expect Tailwind without a class `prefix`. The style element (`<style data-xk-theme>`) is added to `<head>` on install in the browser; a server-rendered app puts `themeCss(theme)` in such an element itself, which install then reuses.

### Motion

Short CSS enter animations, with no animation library:
- Rows that a reload adds to the page rise in (by record key). Nothing animates on first render, on a page, sort or filter change that keeps no row, or when rows only move.
- The rows dim while a table reload takes longer than a moment.
- A changed stat value rises in.
- Field errors and form alerts rise in.
- The auth form rises in, and the theme switch knob springs.
- The command palette opens with a scale-in, and its highlighted item slides a hair to the side.

They use Nuxt UI's own keyframes and Tailwind's `motion-safe:` / `motion-reduce:` variants, so `prefers-reduced-motion` turns them off. `createXitekit({ motion: false })` turns these off for everyone. Modals, slideovers, toasts and menus keep Nuxt UI's own transitions, which this option does not change.

### User menu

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

### Page tabs, confirmations, time zone, version

- **Tabs (D85).** `xk.page.tabs` show as a tab bar under the title and breadcrumbs (app layout only). Each tab is a link to its own page; the current one is `active`, else the first whose path is the URL's.
- **Confirmations (D87).** Every one-click action (row, toolbar, detail, bulk without fields) asks "Run “…”?" first unless the command has `confirm: false`. The confirm button ignores clicks in the first 300 ms, so a double click on a command never confirms it. A row may reword it with `rows[].confirms` (D96): the row's own text, never a weaker `danger`; a malformed entry hides that command on that row.
- **Time zone (D88).** `xk.datetime` `{timeZone, hourCycle, dateStyle}` applies to every instant shown (cells, stats, detail values, notifications, chart axes) and to `datetime` inputs with time, which edit wall time in that zone and show its short name. Without it the browser's zone and the locale's hour cycle are used. A zone the browser does not know is retried under its old name (`Europe/Kiev`), else the browser's zone is used and named once under the page title.
- **Version (D89).** `layout.brand.version` shows small next to the brand, in the app layout only.
- **Document head (D125).** `xk.head` sets the tab title (`head.title`, else the last breadcrumb, the page title, the preset or dashboard title; joined with `head.appName` or the brand title by `titleTemplate`, default `{title} · {app}`) and the `meta[data-xk-head]` tags: description, theme colour (one tag for the forced theme), robots, and Open Graph on public `guest` pages with `robots: index`. `app` and `auth` pages are always `noindex, nofollow`. It is applied after every full visit, host pages included; partial reloads and JSON loads change nothing. Render the same tags server-side with `data-xk-head` and the root title as `<title data-xk-default="App name">`. Do not set titles with Inertia `<Head>` on apps that send `head`.

### Accessibility helpers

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

### Command palette

The app layout renders the server's menu (`shared.xk.menu`, built per project, for example with the xitekit-rs `Menu` builder) in a sidebar. Below `lg` it is a drawer behind the menu button, closed after each visit, with larger tap targets; the header then keeps only the command palette and the notifications bell, and topbar items, the locale switcher and the theme toggle move into the drawer (a dot on the menu button stands for a topbar badge). An entry is active when the server says so; when the server marks no entry, the one whose local link best matches the current URL is active (whole path segments, the longest match, `/` only on itself, never an external link), and its groups open. That is display only: it grants nothing, and the server still checks every route. The page title is the last breadcrumb rather than a second heading in the header, a table page's global commands sit at the end of that row, the command palette's search sits on the header's left, the user menu in its right corner, and the light/dark switch at the foot of the sidebar next to the collapse button. Breadcrumbs truncate long titles, and on phones a trail longer than two shows the last two after an ellipsis that links one level up.

The app layout has a command palette: the search button in the header, or <kbd>Ctrl</kbd>+<kbd>K</kbd> (<kbd>⌘</kbd>+<kbd>K</kbd> on Apple devices) anywhere, on any keyboard layout. An editor that handles the chord itself keeps it, and the palette does not open over another dialog. It lists:
- **Recent**: the last five pages opened from the palette, before the user types. Only menu ids are stored (`localStorage['xitekit:palette-recent']`); labels and links always come from the current menu, so an entry the server stopped sending is not offered.
- **Commands**: the toolbar commands of the tables on the page, with the table title when the command has no description. They run as their buttons do (a confirmation first when the command asks for one, a modal command opens its form) once the palette has closed, and are disabled while the table is busy.
- **Pages**: the menu links (up to 50 results), with their groups as a suffix. Local links are Inertia visits; external links and `target: _blank` leave the app as their menu items do.

A page component of your own offers commands with `usePaletteCommands(() => [{ id, label, icon, description, disabled, run }])` while it is mounted (outside the app layout it does nothing). The palette is not shown when there is nothing to list. It opens with Nuxt UI's modal animation, the highlighted item slides a hair to the side, and both stay still under `prefers-reduced-motion` or `createXitekit({ motion: false })`.

With `shared.xk.palette.search` (D79) the palette also asks the server: `GET /_xk/palette?q=` (`createXitekit({ endpoints: { palette } })` to move it, same-origin only) 200 ms after typing stops, once the term has `minLength` characters (default 2). Server modules come after the palette's own groups, each with "Load more" while it has a cursor; URL results are Inertia visits and event results go to `onClientEvent`. Results are never stored.

### Realtime

Without a realtime client the renderer polls. Give it one to push run progress and notification changes (D82):

```ts
createXitekit({
  realtime: {
    subscribe: (channel, event, listener, onError) => {
      echo.private(channel).listen(`.${event}`, listener).error(() => onError?.())
      return () => echo.leave(channel)
    },
  },
})
```

Bulk commands with `realtime: true` listen on `xk.run.{runId}`; the notifications bell on `settings.channel`, except a run (`private-xk.run.`) or encrypted (`private-encrypted-`) channel, where it only polls. Payloads are only signals: the run's result and the inbox are always read over HTTP, and polling stays as a safety net. Channels are left when a run ends, on unmount, on a change of user and on sign-out.

### Icons

Every icon the renderer and Nuxt UI draw by themselves comes from a bundled Lucide subset (`lucideIcons`, under 100 icons, about 22 KB). It is registered with Iconify on install, so these icons render offline, under SSR and without calls to the Iconify API. This needs the host to have one copy of `@iconify/vue`, the one Nuxt UI uses.

Where the server sends no `icon`, the renderer adds a default:
- **Two-factor (D76):** the `auth.twofactor` challenge shows `code` or `recovery_code` with a toggle link. The `profile.twofactor` page shows the status and the codes left, and runs its actions as plain-JSON calls: enrollment with a QR code drawn locally (inline SVG through `uqr`, no network), the setup key and a code check; recovery codes shown once with copy and download. Secrets stay in component memory only.
- **Submit buttons:** by preset (sign in, register, password reset, two-factor, verification, profile), otherwise save. This covers page, modal and bulk-field forms.
- **Commands** (toolbar, row and bulk): the first unambiguous verb among the key's words (`create`, `add`, `edit`, `delete`, `export`, `import`, `view`, `duplicate`, `restore`, `archive`, `refresh`, `send`, `approve`, `publish`, `reject`, `print`). Words are split on `_`, `-` and camelCase, so `bulk_delete`, `archive-selected` and `exportCsv` match. The confirm button of a command shows the command's icon.
- **Toasts and alerts:** by type.
- **Empty states:** tables (empty or no results) and the notifications inbox.
- **Other controls:** search, select all, clear selection, mark all read, and the drag handle.

A server `icon` always wins. The spec has no "no icon" value, so a command whose key matches a verb always shows one. Menu items get no default icon. A topbar item without an icon shows its title.

Icons the server names itself (menu, commands, cells) are loaded by Iconify as usual. To render those offline too, register their set in the host:

```ts
import { addCollection } from '@iconify/vue'
import lucide from '@iconify-json/lucide/icons.json' // the whole set; or build a subset of the names you use

addCollection(lucide)
```

Adding an `i-lucide-*` name to the renderer needs `npm run icons`; a test fails until the set includes it.

### Auth pages and colour mode

Sign-in, sign-up, password reset and two-factor pages use a split layout: the form on an open page on one side and, from the `lg` breakpoint up, a brand panel painted with the theme gradient (solid primary without one) on the other. Below `lg` the brand sits above the form. `auth` configures the panel:

```ts
createXitekit({
  auth: {
    logo: '/logo.svg',            // beside the brand title above the form, at every width; else layout.brand.logo
    panelLogo: '/logo-white.svg', // light variant on the gradient panel; without it the panel shows the title only
    tagline: 'Every price, one place.',
    description: 'One line under the tagline.',
    image: '/auth-preview.png', // optional picture under the text
    // aside: MyBrandPanel,     // a component of your own instead; declare its `brand` prop
    // panel: false,            // form only, no panel
  },
})
```

Pick a `logo` that reads on both light and dark backgrounds. `logo`, `panelLogo` and `image` go through the same URL check as links (a `javascript:` or `data:` URL is dropped). `tagline` and `description` are plain strings, not translated. The form rises in once on load; the theme toggle in the app header and on auth pages is a switch (`role="switch"`, checked = dark) with a sliding knob. Both use CSS transitions only and stay still under `prefers-reduced-motion`. The toggle stores the choice like Nuxt UI's colour mode (`localStorage['vueuse-color-scheme']` and the `dark` class on `<html>`), and follows changes made by the host's own Nuxt UI controls or another tab.

For an auth page of your own, register your component as the `auth` layout. It gets the page's `chrome` and `title` props, and the form in its default slot. Wrap the slot in a `<main>` landmark (the built-in layout uses Nuxt UI's `UMain`), and do not provide `LAYOUT_HEADING_KEY`, so the form keeps its `h1`.

The built-in pieces are exported for it:
- `XitekitBrand` (`brand`, `large`, `compact`). The logo is decorative (`alt=""`), so keep a title next to it.
- `XitekitControls`: the locale switcher and theme switch, honouring the server's `showLocaleSwitcher` / `showThemeToggle` and the locale count. Pass `:topbar="false"` on auth pages. Prefer it over the single pieces `XitekitThemeToggle` (`size`: `sm` or `md`) and `XitekitLocaleSwitcher`, which do not check those flags (gate them with `layoutFlags(...)` yourself).
- `useDarkMode()`: returns `{ dark, set }`. `dark` is a `Ref<boolean | undefined>`, `undefined` until mounted, and `set(dark)` stores the choice. Call it in `setup`.

Read the brand from `usePageContext().shared.value.layout.brand`. `useXitekit().options.auth` holds the built-in options only; keep app-specific values (such as your own logo files) in your layout.

```ts
import { createXitekit, defineRegistry } from '@xitedev/xitekit'
import MyAuthLayout from './MyAuthLayout.vue'

createXitekit({ registry: defineRegistry({ layouts: { auth: MyAuthLayout } }) })
```

To change only the panel, pass `auth.aside`.

What the server sends:

| Inertia component | Props |
| --- | --- |
| `Xitekit` | `schema` (the page payload, told apart by `kind`: `form`, `table`, `dashboard`), `xk` (`shared-props.schema.json`), `errors` (one string per key), `data` (table pages only) |
| `XitekitError` | `status` (400–599), `message` (D127; plain text, shown only for actionable 4xx, the page also works without it), `retryAfter` (whole seconds 1–86400, read only on 429 and 503: a countdown), `reference` (support id, `[A-Za-z0-9._:-]`), `xk`; status `0` is the renderer's own offline page (`createXitekit({ errorPages: { loginUrl, offline } })`) |

`XitekitPage` picks the component for `schema.kind` from the registry (an unknown kind shows a visible error, it does not throw) and a layout: `auth` for forms with an `auth.*` preset, always (D18; development builds warn when the server sends another layout kind for one), otherwise `shared.xk.layout.kind` (`app`, `guest` or `auth`). Texts come from the spec dictionaries `en` and `uk` (other locales come later; an app can still supply its own through `createXitekit({ messages })` or `xk.i18n`), overridden by `xk.i18n` from the server. Layers, lowest first: built-in `en`, app `en` (`createXitekit({ messages })`), built-in locale, app locale, `xk.i18n`.

A page form's actions stick to the bottom of the screen: Save, and Cancel to the page's back link, else the nearest linked breadcrumb (auth and profile presets keep a plain submit row). Under a layout that shows the title as the last breadcrumb, the form card does not repeat it.

Page forms save with an Inertia visit; the canonical answer is a 303 redirect, with `props.errors` (keys relative to `values`: `email`, not `values.email`) when validation fails or the submit is over a rate limit (D26; the message under `email` on `auth.*` presets). Details, the tolerated plain-JSON fallback and what the renderer refuses (unsafe links and redirects, `field.attrs` outside an allowlist) are in [`docs/inertia-compat.md`](docs/inertia-compat.md).

Plain-JSON requests the renderer makes itself (lazy widgets, async filter options, the locale switch, selection, bulk runs, reorder, reveal) carry `Accept: application/json` and `X-Xitekit: 1` (D24). When one answers 401 or 419, `createXitekit({ onSessionExpired })` is called; the default is `router.reload()`, which the backend answers with its login redirect.

Built in today:

- the `form` kind (page forms, plus modal/drawer forms through `XitekitDialog`) with the field types `text`, `textarea`, `boolean`, `checkbox` (one checkbox or a group), `radio`, `select` (static `options`, `multiple`, `searchable`, `nullable` with a clear button; values keep their JSON type), `async_select` (options from `GET {endpoint}/options/{name}` on open and on search, `minInputLength`, `limit`, load more by `cursor`, `selected` labels, `multiple`, `nullable`, `tree` indent; `create` and `edit` open their D59 form in a nested dialog, `$q` filled with the search text, and the saved `model` `{key, label}` becomes the value or its new label, with no redirect or reload), `datetime` (a date, or with `time: true` a canonical UTC instant typed as wall time in `xk.datetime.timeZone` (D88), else the browser's time zone; `mode: range`, `min`/`max`, `allowClear`; the native input shows the browser's locale format, and the CLDR `format` / `timeFormat` patterns render the current value on a line under it), `time` (`HH:MM`, or `HH:MM:SS` with `seconds`) `money` (`{amount, currency}` at the ISO 4217 scale or `precision`; a fixed currency or a `currencies` picker; `lazy`; keystrokes that cannot become an amount are refused; an amount outside `min` / `max` or off `step` gets an announced hint, and is still sent for the server to decide) and `phone` (`{number, country}` with the region of the number itself, parsed with `libphonenumber-js` max metadata; `country` is the default region for national input, `countries` a picker of it; invalid numbers, and non-geographic ones unless the field has `nonGeographic: true` (D114: then `{number, country: null}`, shown in international form; never on `auth.*` or `profile.*` forms), send `null` and say so); preset titles, submit labels and field labels from the dictionaries (D15);
- the `dashboard` kind (D14): title (or `ui.dashboard.title`), description, a grid of `grid.cols` columns; `stat` widgets (value formatted with the display locale, D19; delta with arrow, accessible direction label and tone; optional safe link); `table` widgets (row commands and links work in them, see below), embedded (`table` + `data`) or lazy (`GET {url}` under `/_xk/` with `X-Xitekit: 1`), with loading, error-with-retry, forbidden, not-found and empty states, each with its own `table.id` (D17); widgets follow new props on a preserve-state reload (a lazy widget refetches only when its `url` changes);
- the `table` kind (D16): the schema in `schema`, the rows in `data`. Search (`search`, `search[field]` for the allowlist, `strict=1`), sort, filters (`text`, `number`, `select`, `boolean`, `async_select`, `date`, `date_range`, `number_range`) and pagination (`page`, `perPage`) are Inertia partial visits of the page URL (`only: ["data"]`) with the Spatie query string of §8.1; the controls always show the state the server reports in `data.meta`. The toolbar shows the global search with an "exact match" toggle in the same field group (`aria-pressed`; typing applies after a pause, Enter at once) and a "Filters" button with the number of active filters that opens the filter panel (a grid, closed by default). Active filters show as chips under the toolbar (choice labels, `from – to`, lists joined), each with a remove button, plus "Clear all filters". `search[field]` inputs are not shown for now; a value the URL carries still applies and shows as a removable chip. Async filter options load with `GET {endpoint}/options/{name}?search=&limit=` (plain JSON, D25 target), and "Load more" follows `cursor` while `hasMore`. A 422 on a filter shows its messages; loading, empty, no-results and error-with-retry states. Cells: text, number, percent and id formats (D19) with `formatOptions` `precision`, `showSign`, `hideZero` and `hideSymbol` for figures and `asLink` for `phone` (`tel:`) and `email` (`mailto:`) values that pass a strict check, monospace `uuid`, solid badges with `paintOverText`, media `innerClass`, header `titleIcon`, date, datetime and time in the display locale or by a CLDR `formatOptions.pattern` (`dd.MM.yyyy HH:mm`; `y M L d E H h m s a` and quoted text, month and weekday names from `Intl`; any other letter falls back to the locale's medium style), money, boolean, badges, relation items, media, link columns, `component` columns (the host component registered with `defineRegistry({ columnComponents })` gets copies of the column `props`, the cell `props`, the column and the cell; unregistered or masked: the cell text), prefix/suffix/icon/tooltip/copy/popover/quick_filter decorations (copy puts `cell.copy` or the shown text on the clipboard; the popover shows `cell.popover` as text; a quick filter sets the cell's `filter` when the table has that filter as one value or a list), and server `class` strings on rows, columns and cells (`cssClass`; Tailwind only styles classes your build sees); links only through `safeHref`. Masked cells show their mask only, a cell of a masked column without the flag shows nothing, and masked columns get no search, sort or filter;
- table commands (§2.3, `command.schema.json`): global `link` commands (Create) and global `action` commands (D39, `POST {endpoint}/buttons/{key}` without `rowKey`) in the table toolbar; an `actions` column with each row's commands, only those its `buttons` list: row links go to the row's `links[key]` (or the command `href`), `localHref` only, as Inertia visits (`target: "_blank"` opens a new tab with `noopener noreferrer`); a row or toolbar link with `confirm` is a button that asks first and navigates only after the confirm button (cancel goes nowhere); row actions confirm first (`confirm`, escaped texts, cancel sends nothing), then on a page table `router.post(endpoint + "/buttons/" + encodeURIComponent(key), {rowKey, return}, {preserveScroll: true})` (D25 target, checked; `return` is the current page URL, D40). The server answers 303 to `return` with a flash toast, or with a refusal in `props.errors` under the command key (shown in the table's error area), and the page props reload. Actions of dashboard widget tables are plain-JSON calls answered with `buttonResponse`, so they never leave the dashboard (D40). One action at a time in the whole app (while it runs, every command of every table on the page is disabled, so one widget cannot cut off another's action); 403, 404, 409, 419, 422, 5xx and network failures show an error toast and keep the table usable. The row's commands sit together in one `actions` cell: the first three as icon buttons (the server `icon`, else one by verb, else a generic one) with the title as tooltip and accessible name, larger on touch screens; any more, and any whose icon an earlier button already shows, go behind a "More actions" menu. Body rows are striped unless the server colours the row. Page tables and dashboard widgets alike (a lazy widget reloads its rows after an action);
- selection and bulk commands (§3, §8.3.1) on `selectable` tables (pages, and dashboard widgets with `features.selection`): a checkbox column (the schema's `checkbox` column, or one in front), a page checkbox in its header, a visually hidden live region that announces the server's count and the run progress, a "Bulk actions" button with the count as a badge after the Filters button (only while rows are selected, a run is on its way or the aside is open; it spins during a run; icon only on phones), and a right-side panel (aside) that the button opens with "select all matching rows" (`op: "all"`), "show selected only" (`toggleShowSelected`, then the rows reload), "clear selection", the bulk commands as full-width rows with their description, and the run progress. Every change is a plain-JSON `POST {endpoint}/selection` (D24 headers, D25 target); nothing changes on screen before the answer, and `meta.selection` replaces the state with each new page of rows. Bulk commands (`table.actions`) are enabled with a non-empty selection: an optional confirmation, a step in the aside for their `fields` (with a back button) (rendered with the field registry; a command with a field type nobody renders is not shown), then `POST {endpoint}/actions/{key}` `{fields, background, state?}` and a poll of `GET {endpoint}/actions/runs/{runId}` about every second until it is finished (at most about ten minutes; it stops when the table unmounts), then the rows reload. A 422 keeps the fields step open with its messages;
- reorder (D34, D92, D93) on `sortableRows` table pages and lazy widgets with `features.reorder: true`: move up / move down buttons and native drag and drop in the table's own `drag_handle` column (none without one), `POST {endpoint}/reorder` with `{op: "order", keys}` naming only rows on screen (two adjacent keys, or every row on screen for a drag), 204 on success. Enabled only in the default order of the last answer (`meta.sort` equal to a non-descending `sort.default`, no filters, no search); otherwise disabled with `ui.table.reorder_default_order`. The move shows at once and is rolled back on any failure; the rows reload after every call except 401/419 and 429 (no move before `Retry-After`); after a 403 or 404 the controls stay off until the table is answered again;
- reveal (§6a.5) of masked `revealable` form fields of a stored record (`{key: model.key, column: name}`; the value is shown next to the field, which stays masked and unsent) and of masked cells of `revealable` columns, on pages and widgets: a button per cell, `POST {endpoint}/reveal` `{key, column}`; the value (a scalar, money or phone) is shown only after a successful `{value}` answer and hidden again on demand or when the rows change; any failure keeps the mask and shows an error toast;
- `meta.ignored` (Q13, D44): a small notice above the table lists each query parameter the server dropped, with its reason (the spec dictionary keys `ui.table.ignored.*`), as escaped text; it can be closed;
- dashboard table widgets share the table view: a lazy widget turns on the search, sort, filters and pagination its `features` enable (D14) and loads them with `GET {url}?{query}` (plain JSON); a failed query reload keeps the rows and controls and shows the failure above them (422 messages, refusal, or an error with retry); embedded widgets enable only `selection` (row commands, links and reveal still work);
- rapid table changes build on the request still on its way, and a typed but unsent search term goes with any other change, so no input is lost to a cancelled request;
- the `guest`, `app`, `auth` and `error` layouts; `auth.*` presets always render in `auth` (D18), with the `links.forgot` / `links.register` auth links when present (D21: app path or `https://`, navigation only);
- spec 0.3.0-alpha.1 (D26–D33): a rate-limited submit's message (the 303 back with `props.errors`) shows on the field with that key or, for a key no rendered field shows (`email` on `auth.twofactor`, a hidden `token`), in the form's error alert (D27); a `429 {message}` answer to a save shows the message in the alert, and the submit button counts down `Retry-After` (1 s without one) disabled; typed values stay and password inputs are cleared either way. A form whose input names repeat, counting the `<name>_confirmation` input of a `confirmation: true` field, is not rendered (D28, fail closed, a development warning names them). An application field on a preset form without `label` and without a dictionary row is labelled with its humanized name, with a development warning (D29). The asset-version `409` with `X-Inertia-Location` is left to Inertia (a full page load, D30). `auth.login` without `remember` renders and submits without it (D31). Boolean filters send `filter[x]=1` / `0`, or the option value (D32). The table's error area shows only the `errors` of the latest answer (also when it repeats the bag already shown), and an absent `errors` on a partial reload of a table page counts as `{}`, in the page props, the history entry and Inertia's error events too, whoever made the reload (D33; see [`docs/inertia-compat.md`](docs/inertia-compat.md));
- spec 0.3.0-alpha.2 (D35–D53): boolean filters offer any / yes / no (D35); a cleared filter with a `default` is sent blank (`filter[x]=`, `filter[x][]=`, `filter[x][from]=&filter[x][to]=`) on every request while `meta.filters` does not report it (D36, D37); `meta.filters` is read typed (D38); invalid filters arrive as `props.errors` on the page (D48) and show in the error area; a `multiple` select sends `[]` for nothing (D45); a blank `label` is none, and only the password input named `current_password` is labelled `ui.password.current` and gets `autocomplete="current-password"` (D51); a 429 on any plain-JSON call shows its `{message}` and nothing is retried before `Retry-After` (D50). Details in [`docs/inertia-compat.md`](docs/inertia-compat.md);
- spec 0.4.0-alpha.0 and 0.5.0-alpha.0 (D54–D57): detail pages (`kind: "detail"`, D54) with sections of labelled values in the table cell format, reveal of masked values, the record's link and action commands and dashboard widgets; stat value types `text`, `date`, `datetime`, `badge` and `link`, with `ui.dashboard.no_value` for `null` (D55); lazy stats loaded by plain JSON with loading, error and retry states (D56); integer keys only within the safe integer range (D57). Details in [`docs/inertia-compat.md`](docs/inertia-compat.md);
- translatable fields (§4.1, D71) of the types `text`, `textarea`, `rich_text`, `markdown`, `tags`, `text_list`, `select`, `radio`, `checkbox` and `key_value`: one control per locale of `translatable`, named `name.<locale>` with its own errors (`name.<locale>.<index>` for list items), the value sent as `{locale: value}` with each locale a value of the type (locales the field does not list are kept; a missing locale starts with the type's empty value);
- dependent fields (§5): a change of a field that another names in `dependsOn` is resolved after a 250 ms pause with `POST {endpoint}/resolve` `{values, changed}` (plain JSON, passwords left out; an edit form adds its `model.key` as `key`, D94, and so does its options query, never a filter's; after a refusal under the key neither call is repeated, and never without it), one call at a time; the answer replaces the specs of the fields it names (shown, hidden, options, required) and patches values. `disableUntilDependenciesSet` disables a field until each dependency has a value, and an `async_select` sends its dependencies with every options request (`values[name]=…`) and forgets options loaded for other values;
- notifications inbox (§8.9) in the `app` layout's top bar when `layout.showNotifications` is `true` and a user is signed in: a bell with the unread count, a panel with page 1 of `GET {notifications}?page=N` (plain JSON, more pages on demand), mark one read (`POST {notifications}/{id}/read`, then a visit to its `url`, `localHref` only, D21) and mark all read (`POST {notifications}/read-all`). It reloads when opened and every `shared.xk.notifications.pollMs` (at least one second) while the tab is visible, and waits out a `429`. The endpoint is `/_xk/notifications`, or `createXitekit({ endpoints: { notifications } })`;
- modal commands (D59, spec 0.5.0-alpha.2) on table rows and toolbars, widget tables, detail pages and dashboards (D100: dashboard `buttons`, global `link` and `modal` only, in the page header; after a save the dashboard reloads): the form is loaded with a plain-JSON `GET` of `formRef.endpoint` (or `/_xk/form/{form}`) with `key` and `fill[name]` (D58 encoding, `$q` is the search text; no `key` for `formRef.keyless`, D95, a create form opened from a detail page), shown in a modal or drawer (`formRef.mode`), saved with the JSON form protocol (422 and 409 keep it open), then the answer's `redirect` is followed or the place it came from is refreshed (a page table reloads its `data` prop, a lazy widget its rows, an embedded widget or a detail page the whole page);
- spec 0.6.0-alpha.8 (D77): detail pages built from typed blocks on the page grid (`fields`, `stat`, `table`, `media`, `activity`, `component`; one block per row on phones; a stat without `span` covers `ceil(cols / 4)` columns, any other block the full row), and a header with a `status` badge and `meta` values. Media blocks show raster images (png, jpeg, gif, webp, avif) as a gallery that opens the image in a new tab and every other file as a download link with its size. Activity blocks show the timeline with who and when, and a "Show all" link (`localHref`); with `url` and `cursor` (D99) a "Load more" button appends older entries in place (`GET {url}?cursor=`, at most 1000 per block, all discarded on a 401/403/404/419). App blocks are components registered with `defineRegistry({ blockComponents })` (the spec's `registerBlock`); each gets copies of the block's `props` and of the block, and a block whose component is not registered is left out with its heading. Every block is also exported for custom pages: `XitekitDetailHeader`, `XitekitFieldsBlock`, `XitekitMediaBlock`, `XitekitActivityBlock`, `XitekitBlockCard`, `XitekitDetailBlocks`;
- spec 0.5.0-alpha.4 and 0.5.0-alpha.5 (D61, D62): a `nullable` filter gets no "not set" choice from the renderer, only the options the server declares (D61); a widget without `span` covers `ceil(cols / 4)` columns when it is a stat and the full row otherwise, on dashboards and detail pages (D62);
- spec 0.5.0-alpha.6 and 0.5.0-alpha.7 (D63, D64): `select` and `async_select` bind plain `aria-*`, `data-*` and `title` from `attrs` on the menu trigger, nothing else and nothing on a masked field (D63); a stat delta shows its comparison period (`delta.label`) as visible text after the change (D64);
- spec 0.5.0-alpha.8 to 0.5.0-alpha.10 (D65–D67): `guest` without a layout, never `app` inferred (D65); locked state tokens sent back unchanged, never stored, and a refused bulk run or modal save shown with a reload where it applies (D66); the form `model.version` lock sent with every save and taken from the save answer (D67);
- spec 0.6.0-alpha.0 (D68, breaking): figures as safe integers or decimal strings (number inputs are decimal text inputs and send fractions as canonical strings), breadcrumbs, back links, the brand and stat card links only as `localHref`, menu items outside the app only with `external: true`, at most 500 keys per reorder;
- spec 0.6.0-alpha.3 (D72): a lazy table widget with `features.history` keeps its page, page size, sort, filters and search in the page URL under its id (`orders[page]=2`, `orders[filter][status]=paid`), so a reload, back/forward or a shared link restores it. Several such tables on one dashboard or detail page each keep their own keys. The widget reads its keys on load (and when a visit or back/forward changes them), sends them bare on its first request, and writes them only after a current answer, by replacing the history entry and the Inertia page URL without a request. Defaults are left out, other query keys stay as they were, keys of widgets that are not on the page stay untouched, and a URL over 2048 characters keeps that widget's state in memory instead. A 422 naming filters drops those filters' keys (the blank form when the filter has a default and the table is known), keeps the messages in the widget, and asks once more; a second failure shows the error state. Selection and tokens never go into the URL;
- spec 0.6.0-alpha.4 to 0.6.0-alpha.6 (D73–D75):
  - **Child forms (D73).** `async_select` `create` / `edit` open their form stacked over the parent (page form or modal), which keeps its values. `fillFrom` sends the current values of the named parent fields as `fill[...]` (only key-like fields: selects, radios, checkboxes, booleans, dates, times and number inputs; never a hidden, masked, `sensitive` or locked one, and never an object value); on the same name it wins over `fill`. The ref's `parent` handle goes only in the `X-Xitekit-Parent` header of every call the child makes (load, options, resolve, validate, upload, save). The stack is at most three children deep: a form at depth 3 shows no create or edit button. The saved `model` comes back as the value (`create`) or the new label (`edit`, same key only), unless the parent field became disabled, readonly or masked meanwhile.
  - **Unsaved changes (D73).** A form is dirty when the values a user can change differ from the loaded ones (or those of the last save that kept it open), or an upload is pending. A modal with `confirmDirtyClose` asks "Stay" / "Leave" before closing. A page form guards leaving the page by default (`page.confirmDirtyLeave`, never on `auth.*`): an Inertia visit away asks the same question, closing or reloading the tab gets the browser's own prompt. Its own save, the navigation after it, session expiry (401, 419), the asset-version reload and partial reloads pass. On a table, dashboard or detail page, a dirty modal with `confirmDirtyClose` guards it the same way.
  - **A secret shown once (D74).** A save answer's `secret` (an API key) shows in a dialog with a copy button and `ui.secret.notice`, as plain text, before the answer's redirect, refresh or the child's answer back. Only its close button closes it; the value lives only in that dialog. Masked and `sensitive` fields are never sent as `dependsOn` values in an options URL. External and new-tab menu links get `noopener noreferrer`.
  - **Live menu badges (D75).** `menuBadges` in the notifications answer updates the menu's badges in place (any depth, `null` removes, an absent id keeps the built badge) until the next full visit. It rides only on the bell's own poll; an answer from before a full visit or a user change is dropped, and a 401, 403 or 419 drops the live badges. Changes are announced politely once per poll.
- spec 0.6.0-alpha.9 (D78): `chart` widgets and detail blocks in ten kinds (`line`, `area`, `bar`, `bar_horizontal`, `radar`, `pie`, `donut`, `funnel`, `scatter`, `gauge`), drawn with Apache ECharts' SVG renderer (tree-shaken to these charts, no remote code or fonts). Every widget and every answer is checked first against the spec's rules (figures as safe integers or canonical decimals, unique keys and labels, equal lengths, per-kind shape, ascending `date` and `datetime` labels, gauge `min <= value <= max`); one that breaks them shows the error state and requests nothing more. Values show with `valueFormat` (number, percent, money in the locale; axes compact, tooltips and the table view digit for digit), `date` labels as calendar days, `datetime` labels in the browser's time zone, formatted by `xUnit`. Colors come from the theme's CSS variables (a series `color` is a token), and series also differ by marker shape, dash and fill pattern; tooltips are built from text nodes. A button switches each chart to a table of the same values (`ui.chart.show_table` / `ui.chart.show_chart`). No data shows `ui.chart.empty`, and an embedded chart block with no data is left out of a detail page. A lazy chart (`url`) loads like a lazy stat; with `refreshMs` it re-requests while the tab is visible and the layout is `app`: at most four widget requests in flight on the page (first loads first), one per chart, the shown data kept and marked `ui.chart.stale` on a failed refresh with backoff (doubling up to `min(10 × refreshMs, 1 h)`, never before `Retry-After`), 403 and 404 drop the data and stop, 401 and 419 also call `onSessionExpired`; it stops on unmount, on a visit to another page, on sign-out and when the user changes. Exported: `XitekitChart`, `chartView`, `readChartData`, `loadChartWidget`, `chartOption`;
- URL checks for every server URL (`safeHref`, `safeLocalHref`, `safeNavHref`, `safeEndpoint`, `safeWidgetUrl`, `computedTarget` for D25, `notificationHref`, and `tableVisitTarget`, `widgetQueryTarget`, `optionsTarget`, `buttonTarget` for the URLs the table builds, each checked as a whole), see [`docs/inertia-compat.md`](docs/inertia-compat.md).

Field types: `text`, `textarea`, `boolean`, `checkbox`, `radio`, `select`, `async_select`, `datetime`, `time`, `money`, `phone`, `tags`, `text_list`, `rich_text`, `markdown`, `key_value`, `file`, `media_gallery` and `component` are registered. `rich_text` and `markdown` edit through Nuxt UI's `UEditor` (TipTap): server HTML and Markdown are parsed into the editor's schema (no images, no `javascript:` links), never inserted as markup; `markdown` edits the source with a preview (`previewStyle`) or visually (`initialEditType`). `key_value` edits an object of strings as rows. `component` renders the host component registered under its `component` name (`defineRegistry({ fieldComponents: { ColorPicker } })`, the spec's `registerField`): it gets `modelValue`, `props` (the field's JSON `props`), `field`, `values`, `form`, `invalid`, `readonly` and `disabled`, and emits `update:modelValue`; an unregistered name shows a notice. `tags` and `text_list` (D60) edit a string array (`[]` when empty): `tags` offers `suggestions` and accepts new labels unless `allowCreate` is `false`, trims them and drops duplicates; `text_list` is one input per item with move up / down, add and remove; both stop at `maxItems` (at most 1000) and show `<name>.<index>` errors on their item. `file` and `media_gallery` upload each picked file to `POST {endpoint}/upload/{name}` (D69, one multipart part `file`, one at a time) and keep the returned token; the value is `{id}` for a kept file and `{token}` for a new one, a single item or `null` for a single `file`, a list otherwise (`maxFiles`, at most 1000). Files the field's `accept` or `maxSize` refuses are not sent; a sortable gallery moves items up and down; `<name>.<index>` errors show on their item. After a save that does not redirect the page reloads, so new tokens become stored ids. Bulk commands with upload fields are not offered (D69).

Commands (row, global and bulk) take the server `class`; a row command's `description` follows its title in the tooltip and is its `aria-description`; a toolbar command's is a tooltip; a bulk command's fields step also shows the description as inline text (§8.2: only `<b>`, `<i>` and `<a href>` with a safe link, opened in a new tab; any other `<` shows as typed) and widens the aside by `size` (1–12; up to 4 keeps the default width). Field `help` and form `description` are inline text the same way. Row commands in the overflow menu show the description under their label.

Live validation is off by default, so a backend without `/validate` sees no extra calls. `createXitekit({ liveValidation: true })` turns it on: 500 ms after the last change of a field the form sends (not a password, a field with a confirmation input, or a masked, readonly or hidden field; never on preset auth/profile forms), after any pending `/resolve`, the form posts `{values, field}` (secrets left out) to `POST {endpoint}/validate` and shows the answer's errors for that field only (`{errors}` with 200, or a 422 validation error); `{errors: {}}` clears them. An answer is dropped when the value changed meanwhile, a save is running or the schema changed; 5xx and network errors change nothing, a 429 pauses live validation until `Retry-After` (its message is not shown: the user did not ask for the call), and a 401, 419, 403 or 404 stops it for that form. An edit form sends its `model.key` as `key` (D70), so record-aware rules (`unique` ignoring the record itself) answer as the save would; the backend must be on spec 0.6.0-alpha.2 or later, because `validateRequest` is a closed object. Only the changed field's errors are refreshed, so a cross-field error on another field stays until that field changes or the form is saved.

Not built in yet (deferred to later releases):

- Tables: embedded dashboard widgets enable only `selection` (row commands, links and reveal still work, as the spec says).
- Command palette: row and bulk commands are not offered (they need a row or a selection).
- Widget refresh is defined for charts (D78) and lazy stats (D110); tables load once per visit.

- `translatable` fields of other types: D71 defines per-locale values only for the types listed above. Any other built-in type (`boolean`, dates, `money`, `phone`, `async_select`, files, number, password or hidden inputs) with a non-empty `translatable` list (and a translatable value that is not an object) shows a visible "not supported yet" notice, its value is sent back unchanged, and its `name.<locale>` errors are shown under the notice. A host component registered for the field type can support it.
- Dependent fields: `displayIf` / `isRequiredWhen` are the server's (it answers `/resolve` with the patched fields); live validation (`POST {endpoint}/validate`) is opt-in, see below.

Validation errors that no rendered field shows (a hidden input such as a reset `token`, a hidden field, an unknown key) are listed in the form's error alert.

## Security model

xitekit pages may serve untrusted users, such as a client cabinet. The renderer is one layer of defence. **Authorization always stays on the server**: every page, load, save, options, selection, command, reveal and upload call must check the session, the actor's scope and the ability again. Never rely on what the renderer hides.

### What the renderer guarantees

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
  - Cookies are only read (`XSRF-TOKEN`).
  - The library logs only development warnings about invalid payloads.
- **An expired session stops.** A 401 or 419 from a JSON call, a 401 from a page-form save (outside the sign-in presets, where 401 means wrong credentials), a failed locale switch and the notifications poll all go to `onSessionExpired`. The notifications poll stops, and no call is retried with the old session. On a page-form save, a 419 reloads the page props for a fresh CSRF token and keeps the typed values, passwords excepted.
- **Hidden means absent.** A field, column, command or menu item the server leaves out is not rendered, and nothing is invented in its place (the active menu entry taken from the URL only highlights an entry the server sent). Masked values are rendered as masks, attributes included.

### What the server must do

- Check access on every call (above), and leave out what the actor may not see; do not just mark it hidden.
- Send no secret in page props. Inertia keeps page props in the browser history, so use masks and `reveal` for sensitive values. Set Inertia's `encryptHistory` on authenticated pages, and `clearHistory` on sign-out.
- Keep every client-held reference opaque and bound to the actor (lockedState, D66). A raw id the client could swap is not enough.
- Answer `401` / `419` on an expired session.
- Bind every child-form handle (D73) to the actor, the session, the parent and the child form; check it on every child call, answer `Cache-Control: no-store`, and never log the `X-Xitekit-Parent` header. A key a child returns is still checked by the parent's own save.
- Send a created secret only in a JSON save answer (`saveResponse.secret`, D74), never in props, flashes or toasts.
- Keep secrets out of URLs. Table search and filter values, and modal `fill[...]`, travel in GET queries by the spec, so they end up in server logs and history. Do not offer filters on secret values.
- Send the usual security headers: a strict `Content-Security-Policy`, `Referrer-Policy: strict-origin-when-cross-origin` or stricter, `X-Frame-Options` / `frame-ancestors`, and `Secure` / `HttpOnly` / `SameSite` session cookies.

## Scripts

```bash
npm install
npm run lint
npm run typecheck
npm test
npm run build
npm run check:spec
npm run check:licenses
npm run check:scrub
npm run dev:playground
npm run e2e          # browser E2E against the playground (Playwright, Chromium)
bash scripts/check-all.sh   # everything CI runs (docs/ci.md)
```

`playground/vue-mock` is a Vite app with a mock Inertia host. It serves the vendored spec fixtures as pages: `fixtures/auth/valid/login.json` is `/auth/login`, `fixtures/dashboard/valid/overview.json` is `/dashboard/overview`, `fixtures/form/valid/create.json` is `/form/create`, `fixtures/page/valid/dashboard.json` is `/page/dashboard`, and `/` lists them all. `fixtures/table/valid/full.json` is `/table/full` with search, sort, filters and pagination over synthetic rows, the fixture's Create link, a row link and the `archive` row action (demo only, every 13th row answers 403), selection with two synthetic bulk commands (`tag` with a text field, `archive-selected` with a confirmation; runs report 5 rows per second) and reveal of the `phone` column, `/mock/table-reorder` is a `sortableRows` table (reorder, every 13th row answers 403), lazy widget URLs answer the spec's `tableWidgetResponse` table with the controls their `features` enable, `/mock/dashboard-states` shows every widget failure state, and plain requests under `/_xk/` without `X-Xitekit: 1` answer 400. A successful sign-in goes to the dashboard. Unknown paths answer 404 with the error page. Saves answer with the canonical Inertia protocol (303, `props.errors` on validation failure); a client without `X-Inertia` gets the plain-JSON answers, and the renderer gets them with `?protocol=json` (see `playground/vue-mock/README.md`). The login is rate limited like a backend (D26: the password `wrong-password` fails; after three failures for one email the next submits for 60 s get the 303 with the message under `email`, or `429` with `Retry-After` for a JSON client). Inertia `GET` visits without the asset version `dev` answer `409` with `X-Inertia-Location` (D30). Table partial reloads carry `errors` (`{}` when empty, D33); `/mock/table-without-errors` leaves it out.

`npm run e2e` builds the playground, serves it with `vite preview` on port 4173 and runs the Playwright specs in `e2e/` in Chromium: sign-in (success, failure, throttle), the overview dashboard and its embedded table, a lazy widget with a feature query, the widget failure states, and on `/table/full` and `/page/table` search, sort, the boolean, select and async select filters, pagination, a row link, the `archive` row action (confirm, cancel, success toast, a 403 row), `meta.ignored` and a 422 filter. Requests that leave the mock host are blocked, so the run is offline and uses synthetic data only. Run `npx playwright install chromium` once first. Failures leave screenshots in `test-results/` (CI uploads them as an artifact). `/table/full` also has the spec's `active` boolean filter fixture (every third row is inactive).

## Spec sync

`vendor/xitekit-spec` holds the spec TS types, the i18n dictionaries and the fixtures the renderer uses, copied byte for byte from the commit in `spec.lock`. Do not edit those files by hand.

```bash
npm run check:spec -- --write --commit <sha>   # re-pin spec.lock (default: spec main)
npm run sync:spec                              # refresh vendor/xitekit-spec from the pinned commit
npm run check:spec                             # verify spec.lock and the vendored copy (CI)
```

All three accept `--from <path to a xitekit-spec checkout>` (or `XITEKIT_SPEC_DIR`) to read a local clone instead of cloning from GitHub. The list of vendored paths is `VENDOR_PATHS` in `scripts/lib/spec-source.mjs`.

License: MIT.
