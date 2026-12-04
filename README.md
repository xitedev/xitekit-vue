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

The JSON contract lives in [xitekit-spec](https://github.com/xitedev/xitekit-spec). This repo pins that contract in `spec.lock`.

Related repositories:

- https://github.com/xitedev/xitekit-spec
- https://github.com/xitedev/xitekit-rs
- https://github.com/xitedev/xitekit-php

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

`playground/vue-mock` is a Vite app with a mock Inertia host. It currently serves a hello page built from standard Nuxt UI components. Spec fixtures will be wired as pages later.

License: MIT.
