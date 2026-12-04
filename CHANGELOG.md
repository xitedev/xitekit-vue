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

- Security: save and auth redirects are followed only to same-origin app paths (`safeRedirect`); anything else (`//host`, `/\host`, `javascript:`, `data:`, other origins, control characters) is not followed and shows the form error alert. `window.location.assign` is no longer used.
- Security: server links (menu, breadcrumbs, back, brand link and logo, topbar url actions, user avatar) are rendered only when they pass the spec `href` rules (`safeHref`); only an allowlist of plain input attributes from `field.attrs` is bound (`aria-*`, `data-*`, `inputmode`, `pattern`, `title`, `spellcheck`, `autocapitalize`, `autocorrect`, `enterkeyhint`, `dir`, `lang`, `tabindex`, `accept`; compared case-insensitively). Handlers, `style`, the attributes the renderer binds itself and the Nuxt UI component props (`as`, `model-modifiers`, `default-value`, ...) are dropped, so attrs can neither override the input bindings nor change the component (for example trim a password). A masked field gets no server attrs at all.
- Security: form values are sent only to a same-origin app path. The check (`safeEndpoint`) runs on `form.endpoint` and on the URL actually sent after the model key is appended, and refuses `//`, `/\`, empty and dot segments, backslashes, control characters and percent-encoded dots, slashes, backslashes and control characters (also double-encoded). Redirects with such encoded characters in their path are not followed either.
- Security: password inputs (`inputType: password`, and `currentPassword: true` fields whatever their `inputType`) start empty whatever `values` carries, and are cleared after every save outcome on every form: success, 422, 409, 419, other 4xx/5xx, a 2xx that is not a save answer, a network error, a save cancelled by another visit and a refused save URL.
- Forms: no form state carries over between pages. Save visits use `preserveState: 'errors'`, the kind component is keyed on the schema identity and page path, values are re-initialised when the schema changes, and passwords are cleared after a successful save.
- Forms: `page.redirectAfterSave` is followed after a save answer without a redirect; a successful save whose redirect is refused shows the success toast and a warning alert instead of the error alert; Inertia error pages returned by a save are rendered; a 419 reloads the page props.
- Forms: `translatable` fields show a visible "not supported yet" notice instead of an empty input that replaced the `{locale: text}` value with a string; the value is sent back unchanged, and `name.<locale>` errors are shown under the notice.
- Forms: validation errors that no rendered field shows (a hidden `token` input, a hidden field, `values.email`, an unknown key) are listed, as text, in the form's error alert instead of being dropped; field errors of an earlier attempt are cleared after a successful JSON save.
- Forms: masked `boolean`, `checkbox` and `radio` fields are readonly (masked fields of every type are passed `readonly: true`); a modal create form without `can.save` has no open button, and a modal edit form without it opens with "Show" instead of "Edit".
- Security: redirects with whitespace anywhere in their path (`/a b`, `/ /x`, non-breaking spaces) are not followed.
- i18n: an app's `en` messages no longer hide the built-in translation of the user's locale.
- Toasts from `xk.notify` are shown once per tab (bounded id set, mirrored to `sessionStorage`), not again on back/forward.
- Accessibility: no nested `<nav>` or `<main>`, one `<h1>` per app page; error pages set the document title and keep Nuxt UI's "Back to home" label. Forms without `can.save` are readonly.
- Mock host: page JSON containing `$'` / `$&` is injected verbatim; saves answer the canonical 303 protocol; a malformed `Referer` no longer leaves a save request hanging.
- `check:scrub` passes `rg` an explicit path, so it no longer waits on stdin in non-interactive shells.
- gitleaks: ignore the `generic-api-key` false positive on the `fixtures/auth` entry in `VENDOR_PATHS` (`.gitleaksignore` for the old commit, inline `gitleaks:allow` on the current line).

### Previous (R1.1)

- Scaffold the unpublished `@xitedev/xitekit` 0.0.0 Vite library (Vue 3.5, Inertia v3, Nuxt UI v4, Tailwind 4).
- Pin `xitekit-spec` in `spec.lock` and check the schema bundle hash in CI.
- Add `playground/vue-mock` with a mock Inertia host and a Nuxt UI hello page.
- Add CI for lint, typecheck, Vitest, library build, license-check, gitleaks, and a source scrub.
- Tighten mock-host 404s, spec/license/scrub gates, playground typecheck, and the library version shown on the hello page.
