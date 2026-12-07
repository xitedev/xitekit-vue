import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

// Vitest runs from the repository root. (In the happy-dom environment
// import.meta.url is not a file URL, so resolve from the cwd instead.)
const ROOT = join(process.cwd(), 'vendor', 'xitekit-spec')

export function fixture<T = Record<string, unknown>>(path: string): T {
  return JSON.parse(readFileSync(join(ROOT, 'fixtures', path), 'utf8')) as T
}

/** `[relative path, parsed JSON]` for every `*.json` in a fixture directory. */
export function fixtureDir<T = Record<string, unknown>>(dir: string): [string, T][] {
  return readdirSync(join(ROOT, 'fixtures', dir))
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => [`${dir}/${file}`, fixture<T>(`${dir}/${file}`)])
}

export function dictionary(locale: string): Record<string, string> {
  return JSON.parse(readFileSync(join(ROOT, 'i18n', `${locale}.json`), 'utf8')) as Record<string, string>
}

/**
 * `shared-props/valid/full.json` without the notifications bell: the bell
 * loads the inbox on mount, and tests that count `/_xk/` calls are about
 * something else. `tests/notifications.test.ts` covers the bell.
 */
export function appShared<T = Record<string, unknown>>(): T {
  const shared = fixture<Record<string, unknown>>('shared-props/valid/full.json')
  return { ...shared, layout: { ...(shared.layout as Record<string, unknown>), showNotifications: false } } as T
}

/**
 * Spec `invalid` fixtures that break their schema only by a member the
 * schema does not declare. Producers must not send them; a renderer ignores
 * the member and reads the rest (D115 item 1).
 */
export const IGNORED_KEY_FIXTURES: ReadonlySet<string> = new Set([
  'auth/defs/twoFactorResponse/invalid/setup-qr-image.json',
  'dashboard/defs/chart/invalid/extra-key.json',
  'dashboard/defs/chart/invalid/scatter-values.json',
  'dashboard/defs/chartWidgetResponse/invalid/y-min-in-answer.json',
  'dashboard/defs/listWidgetResponse/invalid/extra-key.json',
  'dashboard/defs/statWidgetResponse/invalid/with-label.json',
  'detail/defs/activityPage/invalid/extra-key.json',
  'notifications/invalid/menu-badge-extra-key.json',
  'shared-props/defs/paletteResponse/invalid/total-in-module.json',
  'shared-props/invalid/head-theme-color-pair-extra-key.json',
  'upload/invalid/unknown-key.json',
  'upload/invalid/url.json',
])

/** `fixtureDir` of an `invalid` directory without the D115 fixtures a renderer reads. */
export function refusedFixtureDir<T = Record<string, unknown>>(dir: string): [string, T][] {
  return fixtureDir<T>(dir).filter(([path]) => !IGNORED_KEY_FIXTURES.has(path))
}
