import { readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  ERROR_COMPONENT,
  INDEX_COMPONENT,
  LOCALES,
  PAGE_COMPONENT,
  buildErrorPageObject,
  buildPageObject,
  fixtureRoutes,
  handleLocale,
  handleSave,
  injectPage,
  lookupPage,
  pathOf,
  readFixture,
  readLocaleCookie,
  serializeInertiaPage,
  sharedProps,
} from '../playground/vue-mock/inertia-mock-host.ts'

const FIXTURES = new URL('../vendor/xitekit-spec/fixtures/', import.meta.url)

describe('inertia mock host', () => {
  it('derives one route per auth and form fixture from the fixture file names', () => {
    const expected = ['auth', 'form'].flatMap((dir) =>
      readdirSync(new URL(`${dir}/valid/`, FIXTURES))
        .filter((file) => file.endsWith('.json'))
        .map((file) => `/${dir}/${file.replace(/\.json$/, '')}`),
    )
    expect(fixtureRoutes().map((route) => route.path)).toEqual(expected.sort())
    expect(fixtureRoutes().find((route) => route.path === '/auth/login')?.fixture).toBe('auth/valid/login.json')
  })

  it('serves a fixture as the Xitekit page with schema, shared props and errors', () => {
    const page = buildPageObject('/auth/login?next=1')
    expect(page).toMatchObject({ component: PAGE_COMPONENT, url: '/auth/login?next=1', version: 'dev' })
    expect(page?.props.schema).toEqual(readFixture('auth/valid/login.json'))
    expect(page?.props.errors).toEqual({})
    expect(page?.props.xk).toMatchObject({ locale: 'en', locales: LOCALES, layout: { kind: 'guest' } })
  })

  it('uses the app shared-props fixture for non-auth forms', () => {
    const xk = buildPageObject('/form/create')?.props.xk as Record<string, unknown>
    const full = readFixture('shared-props/valid/full.json')
    expect(xk.menu).toEqual(full.menu)
    expect(xk.layout).toEqual(full.layout)
    expect(xk.page).toEqual(full.page)
    expect(xk.user).toEqual(full.user)
  })

  it('produces page objects with the envelope keys', () => {
    for (const route of fixtureRoutes()) {
      const page = buildPageObject(route.path)!
      expect(typeof page.component).toBe('string')
      expect(typeof page.url).toBe('string')
      expect(typeof page.version).toBe('string')
      expect(page.props).toBeTypeOf('object')
      expect(Array.isArray(page.props)).toBe(false)
    }
  })

  it('serves the index on / and on the menu dashboard link', () => {
    expect(pathOf('/?x=1')).toBe('/')
    expect(lookupPage('/')?.component).toBe(INDEX_COMPONENT)
    expect(lookupPage('/admin')?.component).toBe(INDEX_COMPONENT)
  })

  it('returns nothing for an unknown path and a 404 error page instead', () => {
    expect(lookupPage('/missing')).toBeUndefined()
    expect(buildPageObject('/missing')).toBeUndefined()
    const error = buildErrorPageObject('/missing', 404)
    expect(error).toMatchObject({ component: ERROR_COMPONENT, url: '/missing', props: { status: 404 } })
    expect(error.component).not.toBe('Hello')
  })

  it('escapes < so the page script cannot close itself', () => {
    const page = {
      component: PAGE_COMPONENT,
      props: { title: '</script><img>' },
      url: '/',
      version: 'dev',
      encryptHistory: false,
      clearHistory: false,
    }
    const encoded = serializeInertiaPage(page)
    expect(encoded).not.toContain('</script>')
    expect(encoded).toContain('\\u003c/script>')
    expect(encoded).toContain('\\u003cimg>')
    const html = injectPage('<html><body><div id="app"></div></body></html>', page)
    expect(html.match(/<\/script>/g)).toHaveLength(1)
    expect(html).toContain('<script data-page="app" type="application/json">')
  })

  it('injects page JSON with $ patterns verbatim', () => {
    const page = buildErrorPageObject('/x', 404)
    const tricky = { ...page, props: { ...page.props, note: "a $' b $& c $` d" } }
    const html = injectPage('<html><body><div id="app"></div></body></html>', tricky)
    expect(html).toContain(serializeInertiaPage(tricky))
    expect(html.endsWith('</body></html>')).toBe(true)
  })

  it('switches the locale with a cookie and serves its dictionary', () => {
    const response = handleLocale({ locale: 'uk' })
    expect(response.status).toBe(204)
    expect(response.headers?.['Set-Cookie']).toContain('xk_locale=uk')
    expect(handleLocale({ locale: 'xx' }).status).toBe(422)
    expect(readLocaleCookie('a=1; xk_locale=ka')).toBe('ka')
    expect(readLocaleCookie('xk_locale=xx')).toBe('en')
    const xk = sharedProps('guest', 'uk')
    expect(xk.locale).toBe('uk')
    expect((xk.i18n as Record<string, string>)['auth.login.title']).toBe(
      (readFixture('../i18n/uk.json') as Record<string, string>)['auth.login.title'],
    )
  })

  it('answers saves with spec shapes: 422 validation errors, auth redirect, save response', () => {
    const invalid = handleSave('POST', '/_xk/auth/login', { values: { email: '', password: '' } }, 'en')!
    expect(invalid.status).toBe(422)
    expect(JSON.parse(invalid.body!)).toEqual({
      errors: { email: ['Email is required.'], password: ['Password is required.'] },
    })

    const ok = handleSave('POST', '/_xk/auth/login', { values: { email: 'a@example.com', password: 'x' } }, 'en')!
    expect(ok.status).toBe(200)
    expect(JSON.parse(ok.body!)).toMatchObject({ redirect: '/' })

    const mismatch = handleSave(
      'POST',
      '/_xk/profile/password',
      { values: { current_password: 'a', password: 'b', password_confirmation: 'c' } },
      'en',
    )!
    expect(JSON.parse(mismatch.body!).errors.password[0]).toContain('confirmation does not match')

    const update = handleSave('PUT', '/_xk/form/admin.items.edit-form/12', { values: { name: 'X', brand_id: 3 } }, 'en')!
    expect(JSON.parse(update.body!)).toEqual(readFixture('form/defs/saveResponse/valid/updated.json'))

    expect(handleSave('POST', '/_xk/form/nope', {}, 'en')).toBeUndefined()
  })
})
