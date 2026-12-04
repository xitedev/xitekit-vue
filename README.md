# xitekit-vue

Vue 3 + Inertia v3 + Nuxt UI v4 renderer for xitekit.

Status: pre-alpha. The package is `@xitedev/xitekit` at `0.0.0` and is not published to npm; install it from git (see [Install from git](#install-from-git)).

## Stack

- Vue `3.5.47`
- `@inertiajs/vue3` `3.11.0`
- `@nuxt/ui` `4.13.1` with `ui({ router: 'inertia' })`
- Tailwind CSS 4
- TypeScript
- Vite library build

The JSON contract lives in [xitekit-spec](https://github.com/xitedev/xitekit-spec). This repo pins it in `spec.lock` (currently `0.2.0-alpha.0`) and vendors the parts it uses in `vendor/xitekit-spec` (see [Spec sync](#spec-sync)).

Related repositories:

- https://github.com/xitedev/xitekit-spec
- https://github.com/xitedev/xitekit-rs
- https://github.com/xitedev/xitekit-php

## Install from git

The package is not on npm yet. Pin it as a git dependency by commit SHA (or by a release tag once they exist), never by branch:

```json
{
  "dependencies": {
    "@xitedev/xitekit": "github:xitedev/xitekit-vue#<commit-sha>",
    "@inertiajs/vue3": "3.11.0",
    "@nuxt/ui": "4.13.1",
    "tailwindcss": "4.3.5",
    "vue": "3.5.47"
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
- The peers are pinned exactly: `vue` `3.5.47`, `@inertiajs/vue3` `3.11.0`, `@nuxt/ui` `4.13.1`, `tailwindcss` `4.3.5`. npm installs missing peers on its own, but list them in your `package.json` so the versions stay under your control.
- `allowScripts` approves the `prepare` build. npm 11 warns about unreviewed install scripts today and will block them in a later release (try it now with `--strict-allow-scripts`). For git dependencies the key is the repository spec (optionally `#<sha-prefix>`), not the package name, so `npm approve-scripts @xitedev/xitekit` does not cover it. Nuxt UI pulls in `vue-demi`, whose `postinstall` needs the same approval in your project.
- The bundle imports Nuxt UI components from `@nuxt/ui/components/*.vue`, so it has to go through your Vite build with the Nuxt UI plugin. Plain Node cannot import it.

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

What the server sends:

| Inertia component | Props |
| --- | --- |
| `Xitekit` | `schema` (a page schema with `kind`, e.g. a `form.schema.json` form), `xk` (`shared-props.schema.json`), `errors` |
| `XitekitError` | `status`, optional `message`, `xk` |

`XitekitPage` picks the component for `schema.kind` from the registry (an unknown kind shows a visible error, it does not throw) and a layout: `auth` for forms with an `auth.*` preset, otherwise `shared.xk.layout.kind` (`app` or `guest`). Texts come from the spec dictionaries (`en`, `uk`, `ru`, `ka`), overridden by `xk.i18n` from the server. Layers, lowest first: built-in `en`, app `en` (`createXitekit({ messages })`), built-in locale, app locale, `xk.i18n`.

Page forms save with an Inertia visit; the canonical answer is a 303 redirect, with `props.errors` (keys relative to `values`: `email`, not `values.email`) when validation fails. Details, the tolerated plain-JSON fallback and what the renderer refuses (unsafe links and redirects, `field.attrs` outside an allowlist) are in [`docs/inertia-compat.md`](docs/inertia-compat.md).

Built in today: the `form` kind (page forms, plus modal/drawer forms through `XitekitDialog`) with `text`, `textarea`, `boolean`, `checkbox` and `radio` fields, and the `guest`, `app`, `auth` and `error` layouts. Other field types and the `table` kind render a "not registered" notice until they land.

Not built in yet (deferred to later releases):

- `translatable` fields: a field with a non-empty `translatable` list shows a visible "not supported yet" notice, its `{locale: text}` value is sent back unchanged, and its `name.<locale>` errors are shown under the notice. A host component registered for the field type can support it.
- Dependent fields: `dependsOn`, `disableUntilDependenciesSet` and `POST {endpoint}/resolve` are not implemented. Nothing calls `/resolve`, so a field the server hides (`visible: false`) does not appear when another value changes.
- Sensitive values: `revealable` and `POST {endpoint}/reveal` are not implemented. Masked fields stay masked and readonly, and are never sent.

Validation errors that no rendered field shows (a hidden input such as a reset `token`, a hidden field, an unknown key) are listed in the form's error alert.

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
```

`playground/vue-mock` is a Vite app with a mock Inertia host. It serves the vendored spec fixtures as pages: `fixtures/auth/valid/login.json` is `/auth/login`, `fixtures/form/valid/create.json` is `/form/create`, and `/` lists them all. Unknown paths answer 404 with the error page. Saves answer with the canonical Inertia protocol (303, `props.errors` on validation failure); the plain-JSON fallback is served only with `?protocol=json` (see `playground/vue-mock/README.md`).

## Spec sync

`vendor/xitekit-spec` holds the spec TS types, the i18n dictionaries and the fixtures the renderer uses, copied byte for byte from the commit in `spec.lock`. Do not edit those files by hand.

```bash
npm run check:spec -- --write --commit <sha>   # re-pin spec.lock (default: spec main)
npm run sync:spec                              # refresh vendor/xitekit-spec from the pinned commit
npm run check:spec                             # verify spec.lock and the vendored copy (CI)
```

All three accept `--from <path to a xitekit-spec checkout>` (or `XITEKIT_SPEC_DIR`) to read a local clone instead of cloning from GitHub. The list of vendored paths is `VENDOR_PATHS` in `scripts/lib/spec-source.mjs`.

License: MIT.
