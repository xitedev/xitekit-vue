# Installation and setup

How to add `@xitedev/xitekit` to an Inertia + Vue app. Which package version speaks which spec version: [`../compatibility.md`](../compatibility.md).

## Stack

- Vue `^3.5.47`
- `@inertiajs/vue3` `^3.11.0` (and `@inertiajs/core` `^3.11.0`)
- `@nuxt/ui` `^4.13.1` with `ui({ router: 'inertia' })`, and `reka-ui` `^2.11.0`, which must be the one copy that `@nuxt/ui` depends on (leave it out of your own dependencies)
- Tailwind CSS `^4.3.5`
- TypeScript
- Vite library build

The JSON contract lives in [xitekit-spec](https://github.com/xitedev/xitekit-spec). This repo pins it in `spec.lock` (the version and commit are in that file) and vendors the parts it uses in `vendor/xitekit-spec` (see "Spec sync" in [`CONTRIBUTING.md`](../../CONTRIBUTING.md)).

## Install

From npm ([`docs/release.md`](../release.md) describes releases):

```bash
npm install @xitedev/xitekit @iconify/vue @inertiajs/core @inertiajs/vue3 @nuxt/ui tailwindcss vue
```

The registry package carries the built `dist/` (no install script runs), its types (`dist/index.d.ts`, the spec types inlined), the licence and `THIRD-PARTY-NOTICES.md`, and a provenance statement that links it to the commit and workflow that built it (`npm audit signatures` checks it). The [Setup](#setup) (Vite, CSS, Inertia) is the same for both installs.

## Peers

- The peers are `^major` ranges from the tested minimum: `vue` `^3.5.47`, `@inertiajs/vue3` and `@inertiajs/core` `^3.11.0`, `@nuxt/ui` `^4.13.1`, `tailwindcss` `^4.3.5`, `@iconify/vue` `^5.0.5`. npm installs missing peers on its own, but list them (all but `reka-ui`) in your `package.json` so the versions stay under your control.
- `reka-ui` is `^2.11.0` from the version `@nuxt/ui` 4.13.1 depends on, and must resolve to the one copy your `@nuxt/ui` uses: a second copy splits reka-ui's injection contexts (the table's tooltip provider stops reaching Nuxt UI's tooltips). `@nuxt/ui` depends on one exact reka-ui version, so leave `reka-ui` out of your `package.json` and let npm satisfy the peer with that copy (on pnpm or yarn, check `pnpm why reka-ui` / `yarn why reka-ui` shows one version); if you must list it, pin it to exactly `npm view @nuxt/ui@<your version> dependencies.reka-ui`, never a bare or `^` range, which can install a second, newer copy. reka-ui is tested only at the version the newest in-range `@nuxt/ui` depends on.
- `@inertiajs/core` must be the copy your `@inertiajs/vue3` uses (the renderer registers an Inertia visit interceptor on the app's router). `npm ls reka-ui @inertiajs/core` must show one version of each.
- The lockfile tests the minimum of each range; `scripts/check-peer-range.sh` (run before a release and when a peer publishes a new version) tests the newest versions in range and fails on a duplicate copy.
- Runtime dependencies (`echarts`, `libphonenumber-js`, `uqr`) stay pinned exactly: `libphonenumber-js` metadata decides which phone numbers are valid, as the spec's vectors expect.

## Unreleased builds from git

Use the npm package above. Only to try unreleased work from `main`, pin a git dependency by full commit SHA (never a branch): `"@xitedev/xitekit": "github:xitedev/xitekit-vue#<commit-sha>"`, with `"allowScripts": { "github:xitedev/xitekit-vue": true }`.

- `dist/` is not committed: npm clones the repo, installs its dev dependencies and runs `prepare` (`vite build`), which needs Node 22 or newer and the approval in `allowScripts` (for git dependencies the key is the repository spec, not the package name).
- npm records `git+ssh://git@github.com/xitedev/xitekit-vue.git#<sha>` as `resolved` in the lockfile even for `github:` specs, but fetches over HTTPS first; in CI without SSH keys add `git config --global url."https://github.com/".insteadOf "ssh://git@github.com/"` before `npm ci`. Never put a token into the dependency URL.
- Do not use the codeload tarball URL: npm does not run `prepare` for a tarball, so the package has no `dist/`.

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

## Usage

Register the plugin and let it resolve the xitekit page components:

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
