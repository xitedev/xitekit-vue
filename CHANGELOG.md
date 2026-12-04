# Changelog

## [Unreleased]

### Added

- Pin `xitekit-spec` 0.2.0-alpha.0 (`8a5f6a1`) and vendor its TS types, i18n dictionaries and the fixtures the renderer uses into `vendor/xitekit-spec` (`npm run sync:spec`); `check:spec` also verifies the vendored copy byte for byte.
- Page renderer: `createXitekit()` Vue plugin with `resolve()` for `createInertiaApp`, an explicit registry (`defineRegistry`), the `Xitekit` page that dispatches on `schema.kind`, and a visible error for unknown kinds or missing schemas.
- Layouts `guest`, `app`, `auth` and `error` with Nuxt UI (`UDashboard*`, `UHeader`, `UMain`, `UNavigationMenu`, `UBreadcrumb`, `UColorModeButton`, locale switcher, toasts from `xk.notify`), menu, breadcrumbs and topbar from shared props, and `XitekitDialog` (UModal or UDrawer from spec `ModalOptions`).
- i18n from the spec dictionaries (`en`, `uk`, `ru`, `ka`) with a minimal translator; the server dictionary in `xk.i18n` wins.
- `form` kind for auth and profile presets and simple forms: `text`, `textarea`, `boolean`, `checkbox` and `radio` fields, `{values}` save requests, Inertia errors and spec 422 `validation-error` bodies on the fields.
- Mock host serves the auth and form fixtures as Inertia pages (`/auth/<name>`, `/form/<name>`), a 404 error page, the locale switch and spec-shaped save answers.
- Vitest component tests (happy-dom) that mount every valid auth and form fixture.
- `docs/inertia-compat.md`: what the pending check against `inertia-laravel-rust` 0.1.1 will cover.
- Git installs build the library: a `prepare` script runs `vite build`, so `github:xitedev/xitekit-vue#<sha>` ships a usable `dist/`. README covers pinning, peers, `allowScripts`, `ui({ router: 'inertia' })` and the Tailwind `@source`.

### Fixed

- `check:scrub` passes `rg` an explicit path, so it no longer waits on stdin in non-interactive shells.
- gitleaks: ignore the `generic-api-key` false positive on the `fixtures/auth` entry in `VENDOR_PATHS` (`.gitleaksignore` for the old commit, inline `gitleaks:allow` on the current line).

### Previous (R1.1)

- Scaffold the unpublished `@xitedev/xitekit` 0.0.0 Vite library (Vue 3.5, Inertia v3, Nuxt UI v4, Tailwind 4).
- Pin `xitekit-spec` in `spec.lock` and check the schema bundle hash in CI.
- Add `playground/vue-mock` with a mock Inertia host and a Nuxt UI hello page.
- Add CI for lint, typecheck, Vitest, library build, license-check, gitleaks, and a source scrub.
- Tighten mock-host 404s, spec/license/scrub gates, playground typecheck, and the library version shown on the hello page.
