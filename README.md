# xitekit-vue

Vue 3 + Inertia v3 + Nuxt UI v4 renderer for xitekit.

Status: pre-alpha. The package is `@xitedev/xitekit` at `0.0.0` and is not published.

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

`XitekitPage` picks the component for `schema.kind` from the registry (an unknown kind shows a visible error, it does not throw) and a layout: `auth` for forms with an `auth.*` preset, otherwise `shared.xk.layout.kind` (`app` or `guest`). Texts come from the spec dictionaries (`en`, `uk`, `ru`, `ka`), overridden by `xk.i18n` from the server.

Built in today: the `form` kind (page forms, plus modal/drawer forms through `XitekitDialog`) with `text`, `textarea`, `boolean`, `checkbox` and `radio` fields, and the `guest`, `app`, `auth` and `error` layouts. Other field types and the `table` kind render a "not registered" notice until they land.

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

`playground/vue-mock` is a Vite app with a mock Inertia host. It serves the vendored spec fixtures as pages: `fixtures/auth/valid/login.json` is `/auth/login`, `fixtures/form/valid/create.json` is `/form/create`, and `/` lists them all. Unknown paths answer 404 with the error page.

## Spec sync

`vendor/xitekit-spec` holds the spec TS types, the i18n dictionaries and the fixtures the renderer uses, copied byte for byte from the commit in `spec.lock`. Do not edit those files by hand.

```bash
npm run check:spec -- --write --commit <sha>   # re-pin spec.lock (default: spec main)
npm run sync:spec                              # refresh vendor/xitekit-spec from the pinned commit
npm run check:spec                             # verify spec.lock and the vendored copy (CI)
```

All three accept `--from <path to a xitekit-spec checkout>` (or `XITEKIT_SPEC_DIR`) to read a local clone instead of cloning from GitHub. The list of vendored paths is `VENDOR_PATHS` in `scripts/lib/spec-source.mjs`.

License: MIT.
