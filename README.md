# xitekit-vue

The Vue 3 renderer of [xitekit](https://github.com/xitedev/xitekit-spec): it draws the forms, tables, dashboards, detail and auth pages a server builds as JSON, with Inertia v3 and Nuxt UI 4.

[![npm](https://img.shields.io/npm/v/@xitedev/xitekit)](https://www.npmjs.com/package/@xitedev/xitekit) · stable 1.x · which spec version each release speaks, the version policy and the matching xitekit-rs and xitekit-php releases: [`docs/compatibility.md`](docs/compatibility.md)

xitekit has three parts: the contract ([xitekit-spec](https://github.com/xitedev/xitekit-spec)), a backend that builds pages ([xitekit-rs](https://github.com/xitedev/xitekit-rs)), and this renderer. The server decides what each user sees and checks every call; the renderer draws what it is sent and never trusts it ([security model](docs/security.md)).

## Install

```bash
npm install @xitedev/xitekit @iconify/vue @inertiajs/core @inertiajs/vue3 @nuxt/ui tailwindcss vue
```

Leave `reka-ui` to `@nuxt/ui`. Peers, git builds and the details: [`docs/guide/installation.md`](docs/guide/installation.md).

## Quick start

`vite.config.ts` keeps the Nuxt UI plugin:

```ts
import vue from '@vitejs/plugin-vue'
import ui from '@nuxt/ui/vite'
import { defineConfig } from 'vite'

export default defineConfig({ plugins: [vue(), ui({ router: 'inertia' })] })
```

Your main CSS file lets Tailwind see the library classes:

```css
@import "tailwindcss";
@import "@nuxt/ui";
@source "../node_modules/@xitedev/xitekit/dist";
```

And the app resolves the xitekit page components:

```ts
import { createInertiaApp } from '@inertiajs/vue3'
import ui from '@nuxt/ui/vue-plugin'
import { createXitekit } from '@xitedev/xitekit'
import { createApp, h } from 'vue'

const xitekit = createXitekit()

createInertiaApp({
  resolve: (name) => xitekit.resolve(name) ?? resolveYourOwnPage(name),
  setup({ el, App, props, plugin }) {
    createApp({ render: () => h(App, props) }).use(plugin).use(ui).use(xitekit).mount(el)
  },
})
```

Every page the server renders as the `Xitekit` Inertia component now draws itself.

## Documentation

- [Installation and setup](docs/guide/installation.md): stack, peers, git builds, your own page kinds
- [What the renderer renders](docs/guide/rendering.md): props, layouts, every built-in feature and what is not built yet
- [Auth pages and colour mode](docs/guide/auth-pages.md) · [App chrome](docs/guide/app-chrome.md) (user menu, tabs, palette, accessibility) · [Icons](docs/guide/icons.md) · [Realtime](docs/guide/realtime.md)
- [Theme](docs/theme.md): gradient primary, tokens, motion
- [Security model](docs/security.md): what the renderer guarantees and what the server must do
- [Inertia protocol](docs/inertia-compat.md): what a backend must answer
- All docs: [`docs/README.md`](docs/README.md)

## Contributing

[`CONTRIBUTING.md`](CONTRIBUTING.md) has the setup, the checks and the playground; coding agents start at [`AGENTS.md`](AGENTS.md). Report vulnerabilities privately ([`SECURITY.md`](SECURITY.md)).

License: MIT.
