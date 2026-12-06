// @vitest-environment happy-dom
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { XitekitPage, type Form } from '../src/index.ts'
import { readRecent, rememberRecent } from '../src/layouts/palette.ts'
import { fixture } from './helpers/fixtures.ts'
import { mount, type Mounted } from './helpers/mount.ts'

/**
 * The client-side guarantees of the README's "Security model", checked over
 * the whole source tree, so a new file cannot quietly break them.
 */
const SRC = join(__dirname, '..', 'src')

function sources(dir = SRC): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) {
      return sources(path)
    }
    return /\.(ts|vue)$/.test(entry) && !path.endsWith(join('icons', 'lucide.ts')) ? [path] : []
  })
}

const files = sources().map((path) => ({ path: relative(SRC, path).split('\\').join('/'), text: readFileSync(path, 'utf8') }))

describe('security model: what the renderer keeps in the browser', () => {
  it('uses browser storage only for the theme, the palette ids and shown toast ids', () => {
    const users = files.filter((file) => /\b(localStorage|sessionStorage|indexedDB)\b/.test(file.text)).map((file) => file.path)
    expect(users.sort()).toEqual(['layouts/colorMode.ts', 'layouts/palette.ts', 'layouts/toasts.ts'])
  })

  it('never writes cookies (the session cookie is the server’s; XSRF-TOKEN is only read)', () => {
    const writers = files.filter((file) => /document\.cookie\s*=(?!=)/.test(file.text)).map((file) => file.path)
    expect(writers).toEqual([])
  })

  it('logs nothing but warnings', () => {
    const logs = files.filter((file) => /console\.(log|info|debug|error|trace|table|dir)\b/.test(file.text)).map((file) => file.path)
    expect(logs).toEqual([])
  })

  it('never turns server text into markup or code', () => {
    const markup = files.filter((file) => /v-html|innerHTML|outerHTML|insertAdjacentHTML|document\.write|new Function|\beval\(/.test(file.text)).map((file) => file.path)
    expect(markup).toEqual([])
  })
})

describe('security model: a shared device', () => {
  let mounted: Mounted | undefined

  afterEach(() => {
    mounted?.unmount()
    mounted = undefined
    window.localStorage.clear()
  })

  it('a sign-in page forgets the palette’s recent pages of the previous person', async () => {
    rememberRecent('orders')
    expect(readRecent()).toEqual(['orders'])
    const login = fixture<Form>('auth/valid/login.json')
    mounted = await mount(XitekitPage, { schema: login, xk: { i18n: {}, locale: 'en', user: null } }, undefined, '/login')
    expect(readRecent()).toEqual([])
  })
})
