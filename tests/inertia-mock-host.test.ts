import { readChartData } from '../src/chart/model'
import { readdirSync } from 'node:fs'
import { createServer, request, type IncomingHttpHeaders, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  ERRORS_COOKIE,
  LOGIN_DECAY_SECONDS,
  LOGIN_MAX_ATTEMPTS,
  MOCK_WRONG_PASSWORD,
  assetVersionConflict,
  loginRetryAfter,
  resetLoginThrottle,
  throttleMessage,
  ERROR_COMPONENT,
  FLASH_COOKIE,
  INDEX_COMPONENT,
  LOCALES,
  PAGE_COMPONENT,
  buildErrorPageObject,
  buildPageObject,
  dictionary,
  fixtureRoutes,
  handleLocale,
  handleLogout,
  handleSave,
  handleWidget,
  handleDetail,
  handleDependent,
  handleModalForm,
  handleNotifications,
  resetNotifications,
  DEPENDENT_FORM_PATH,
  DETAIL_REVEALED,
  injectPage,
  lazyWidgetUrls,
  lookupPage,
  mockHostMiddleware,
  pathOf,
  readFlash,
  readFixture,
  readLocaleCookie,
  saveProtocol,
  serializeInertiaPage,
  sharedProps,
  missingXitekitHeader,
  statesDashboard,
  xitekitPageRoutes,
  AUTH_SUCCESS_PATH,
  STATES_PATH,
  STATE_WIDGETS,
} from '../playground/vue-mock/inertia-mock-host.ts'

const FIXTURES = new URL('../vendor/xitekit-spec/fixtures/', import.meta.url)

describe('inertia mock host', () => {
  it('derives one route per auth, dashboard and form fixture from the fixture file names', () => {
    const expected = ['auth', 'dashboard', 'form'].flatMap((dir) =>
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
    expect(page?.props.xk).toMatchObject({ locale: 'en', locales: LOCALES, layout: { kind: 'auth' } })
  })

  it('serves auth.* presets with the auth layout fixture and profile presets with the app layout (D18)', () => {
    for (const route of fixtureRoutes().filter((entry) => entry.path.startsWith('/auth/'))) {
      const xk = buildPageObject(route.path)?.props.xk as { layout: unknown; user?: unknown; menu?: unknown }
      const preset = String(route.schema.preset)
      if (preset.startsWith('auth.')) {
        expect(xk.layout, route.path).toEqual(readFixture('layout/valid/auth.json'))
        expect(xk.menu).toBeUndefined()
      } else {
        expect((xk.layout as { kind: string }).kind, route.path).toBe('app')
      }
    }
  })

  it('serves dashboard fixtures as Xitekit pages in the app layout', () => {
    const page = buildPageObject('/dashboard/overview')
    expect(page?.component).toBe(PAGE_COMPONENT)
    expect(page?.props.schema).toEqual(readFixture('dashboard/valid/overview.json'))
    expect((page?.props.xk as { layout: { kind: string } }).layout.kind).toBe('app')
    expect(page?.props).not.toHaveProperty('data')
  })

  it('serves the whole Xitekit page fixtures with a schema as they are (D16)', () => {
    const routes = xitekitPageRoutes()
    expect(routes.map((route) => route.path)).toEqual(
      expect.arrayContaining(['/page/auth-login', '/page/dashboard', '/page/form', '/page/table']),
    )
    expect(routes.map((route) => route.path)).not.toContain('/page/partial-data')
    expect(buildPageObject('/page/dashboard')?.props).toEqual(readFixture<{ props: unknown }>('page/valid/dashboard.json').props)
  })

  it('serves the synthetic states dashboard with one lazy widget per answer', () => {
    const page = buildPageObject(STATES_PATH)
    expect(page?.props.schema).toEqual(statesDashboard())
    const urls = (statesDashboard().widgets as { url: string }[]).map((widget) => widget.url)
    expect(urls).toEqual([...Object.keys(STATE_WIDGETS), '/admin/logout'])
  })

  it('uses the app shared-props fixture for non-auth forms', () => {
    const xk = buildPageObject('/form/create')?.props.xk as Record<string, unknown>
    const full = readFixture('shared-props/valid/full.json')
    // The playground appends nested groups after the fixture menu (XIT-390).
    expect((xk.menu as unknown[]).slice(0, (full.menu as unknown[]).length)).toEqual(full.menu)
    expect((xk.menu as { id: string }[]).map((entry) => entry.id)).toContain('api')
    // The playground adds a build version to the brand (D89).
    expect(xk.layout).toEqual({ ...(full.layout as object), brand: { ...(full.layout as { brand: object }).brand, version: '0.7.0+4c1f18b' } })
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
    expect(readLocaleCookie('a=1; xk_locale=uk')).toBe('uk')
    expect(readLocaleCookie('a=1; xk_locale=ka')).toBe('en')
    expect(readLocaleCookie('xk_locale=xx')).toBe('en')
    const xk = sharedProps('guest', 'uk')
    expect(xk.locale).toBe('uk')
    expect((xk.i18n as Record<string, string>)['auth.login.title']).toBe(
      (readFixture('../i18n/uk.json') as Record<string, string>)['auth.login.title'],
    )
  })

  it('answers saves on request with the JSON fallback: 422 validation errors, auth redirect, save response', () => {
    const invalid = handleSave('POST', '/_xk/auth/login', { values: { email: '', password: '' } }, 'en', 'json')!
    expect(invalid.status).toBe(422)
    expect(JSON.parse(invalid.body!)).toEqual({
      errors: { email: ['Email is required.'], password: ['Password is required.'] },
    })

    const ok = handleSave('POST', '/_xk/auth/login', { values: { email: 'a@example.com', password: 'x' } }, 'en', 'json')!
    expect(ok.status).toBe(200)
    expect(JSON.parse(ok.body!)).toMatchObject({ redirect: AUTH_SUCCESS_PATH })

    const mismatch = handleSave(
      'POST',
      '/_xk/profile/password',
      { values: { current_password: 'a', password: 'b', password_confirmation: 'c' } },
      'en',
      'json',
    )!
    expect(JSON.parse(mismatch.body!).errors.password[0]).toContain('confirmation does not match')

    const update = handleSave('PUT', '/_xk/form/admin.items.edit-form/12', { values: { name: 'X', brand_id: 3 } }, 'en', 'json')!
    expect(JSON.parse(update.body!)).toEqual(readFixture('form/defs/saveResponse/valid/updated.json'))

    expect(handleSave('POST', '/_xk/form/nope', {}, 'en')).toBeUndefined()
  })

  it('mocks the D109 phone flows: code requests, code pages, phone password login', () => {
    const body = (response: { body?: string }) => JSON.parse(response.body!)
    const sent = handleSave('POST', '/_xk/auth/login-code', { values: { phone: { number: '+380501234567', country: 'UA' } } }, 'en', 'json')!
    expect(body(sent)).toEqual({ redirect: '/auth/otp', message: 'If this number can receive a code, we have sent one.' })
    expect(body(handleSave('POST', '/_xk/auth/forgot-password', { values: { phone: { number: '+380501234567', country: 'UA' } } }, 'en', 'json')!).redirect).toBe('/auth/reset-phone-code')
    expect(body(handleSave('POST', '/_xk/auth/forgot-password', { values: { email: 'a@example.com' } }, 'en', 'json')!).redirect).toBe(AUTH_SUCCESS_PATH)

    const wrong = handleSave('POST', '/_xk/auth/code', { values: { code: '000000' } }, 'en', 'json')!
    expect(wrong.status).toBe(422)
    expect(body(wrong)).toEqual({ errors: { code: ['This code is invalid or has expired.'] } })
    expect(body(handleSave('POST', '/_xk/auth/code', { values: { code: '123456' } }, 'en', 'json')!).redirect).toBe(AUTH_SUCCESS_PATH)

    const failed = handleSave('POST', '/_xk/auth/login', { values: { phone: { number: '+380501234567', country: 'UA' }, password: 'wrong-password' } }, 'en', 'json')!
    expect(body(failed).errors.phone).toHaveLength(1)
    const reset = handleSave('POST', '/_xk/auth/reset-password', { values: { code: '12345678', password: 'p', password_confirmation: 'p' } }, 'en')!
    expect(reset.headers?.Location).toBe('/auth/login-phone')
  })

  it('picks the JSON fallback only when asked for it', () => {
    expect(saveProtocol('/_xk/auth/login')).toBe('inertia')
    expect(saveProtocol('/_xk/auth/login', { referer: 'http://localhost:5173/auth/login' })).toBe('inertia')
    expect(saveProtocol('/_xk/auth/login?protocol=json')).toBe('json')
    expect(saveProtocol('/_xk/auth/login', { referer: 'http://localhost:5173/auth/login?protocol=json' })).toBe('json')
    expect(saveProtocol('/_xk/auth/login', { 'x-xk-protocol': 'json' })).toBe('json')
  })

  it.each(['http://[', 'http://[::1/auth/login?protocol=json', 'http://exa mple/?protocol=json', 'http://:99999/'])(
    'treats a malformed Referer %j as no protocol choice',
    (referer) => {
      expect(saveProtocol('/_xk/auth/login', { referer })).toBe('inertia')
    },
  )

  it('answers a failed save with a 303 back to the same form page, errors in a short-lived cookie', () => {
    const invalid = handleSave('POST', '/_xk/auth/login', { values: { email: '', password: '' } }, 'en')!
    expect(invalid.status).toBe(303)
    expect(invalid.headers?.Location).toBe('/auth/login')
    const [cookie] = invalid.headers?.['Set-Cookie'] as string[]
    expect(cookie).toMatch(new RegExp(`^${ERRORS_COOKIE}=`))
    expect(cookie).toContain('Max-Age=60')
    expect(cookie).toContain('HttpOnly')

    const header = cookie!.split(';')[0]
    const { flash, clear } = readFlash('/auth/login', header)
    // D23: props.errors has one string per key.
    expect(flash.errors).toEqual({ email: 'Email is required.', password: 'Password is required.' })
    expect(clear).toEqual([expect.stringMatching(new RegExp(`^${ERRORS_COOKIE}=; .*Max-Age=0`))])
    expect(buildPageObject('/auth/login', 'en', flash)?.props.errors).toEqual(flash.errors)
    // Errors belong to their form page only.
    expect(readFlash('/form/create', header).flash.errors).toBeUndefined()
  })

  it('answers a successful save with a 303 to the next page and an xk.notify toast', () => {
    const login = handleSave('POST', '/_xk/auth/login', { values: { email: 'a@example.com', password: 'x' } }, 'en')!
    expect(login.status).toBe(303)
    expect(login.headers?.Location).toBe(AUTH_SUCCESS_PATH)

    const update = handleSave('PUT', '/_xk/form/admin.items.edit-form/12', { values: { name: 'X', brand_id: 3 } }, 'en')!
    expect(update.status).toBe(303)
    expect(update.headers?.Location).toBe('/form/with-model')
    const [cookie] = update.headers?.['Set-Cookie'] as string[]
    expect(cookie).toMatch(new RegExp(`^${FLASH_COOKIE}=`))
    const { flash } = readFlash('/form/with-model', cookie!.split(';')[0])
    expect(flash.notify).toEqual([{ id: expect.any(String), type: 'success', message: dictionary('en')['ui.state.saved'] }])
    const xk = buildPageObject('/form/with-model', 'en', flash)?.props.xk as { notify: { id: string }[] }
    expect(xk.notify.map((toast) => toast.id)).toContain(flash.notify![0]!.id)
  })

  it('joins several messages of one key with a space in props.errors (D23)', () => {
    const cookie = `${ERRORS_COOKIE}=${encodeURIComponent(JSON.stringify({ path: '/auth/login', errors: { email: ['A.', 'B.'] } }))}`
    expect(readFlash('/auth/login', cookie).flash.errors).toEqual({ email: 'A. B.' })
  })

  it('answers lazy widget URLs with the tableWidgetResponse table and synthetic orders, unknown widgets with 404', () => {
    expect(lazyWidgetUrls()).toEqual([
      '/_xk/dashboard/admin.customer/widgets/orders',
      '/_xk/dashboard/admin.customer/widgets/refunds',
      '/_xk/dashboard/admin.dashboard/widgets/last-sign-in',
      '/_xk/dashboard/admin.dashboard/widgets/recent-orders',
      '/_xk/dashboard/admin.dashboard/widgets/revenue',
      '/_xk/dashboard/admin.dashboard/widgets/revenue-year',
      '/_xk/dashboard/admin.sales/widgets/menu-items',
      '/_xk/dashboard/admin.sales/widgets/top-products',
      '/_xk/dashboard/widgets/requests',
      '/_xk/items/12/widgets/orders',
      '/_xk/items/12/widgets/revenue',
      '/_xk/mock/charts/live-requests',
      '/_xk/widgets/sync',
      '/_xk/widgets/top-sellers',
    ])
    const chart = handleWidget('GET', '/_xk/mock/charts/live-requests')!
    expect(readChartData(JSON.parse(chart.body!), { kind: 'line', xType: 'datetime' })?.group).toBe('category')
    const ok = handleWidget('GET', '/_xk/dashboard/admin.sales/widgets/top-products?page=2')!
    expect(ok.status).toBe(200)
    const body = JSON.parse(ok.body!) as { table: { id: string; columns: unknown[] }; data: { rows: unknown[]; meta: { page: number } } }
    const fixtureTable = readFixture<{ table: { id: string; columns: unknown[] } }>('dashboard/defs/tableWidgetResponse/valid/recent-orders.json').table
    expect(Object.keys(body)).toEqual(['table', 'data'])
    expect(body.table.id).toBe(fixtureTable.id)
    expect(body.table.columns).toHaveLength(fixtureTable.columns.length)
    expect(body.data.meta.page).toBe(2)
    expect(handleWidget('GET', '/_xk/dashboard/admin.sales/widgets/nope')).toEqual({
      status: 404,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Not Found' }),
    })
    expect(handleWidget('POST', '/_xk/dashboard/admin.sales/widgets/top-products')).toBeUndefined()
    expect(handleWidget('GET', '/_xk/mock/widgets/forbidden')?.status).toBe(403)
    expect(handleWidget('GET', '/_xk/mock/widgets/malformed')?.headers?.['Content-Type']).toContain('text/html')
  })

  it('answers lazy stats with the statWidgetResponse of their valueType (D56)', () => {
    const datetime = handleWidget('GET', '/_xk/dashboard/admin.dashboard/widgets/last-sign-in')!
    expect(datetime.status).toBe(200)
    expect(JSON.parse(datetime.body!)).toEqual(readFixture('dashboard/defs/statWidgetResponse/valid/datetime.json'))
    const money = handleWidget('GET', '/_xk/items/12/widgets/revenue')!
    expect(JSON.parse(money.body!)).toEqual(readFixture('dashboard/defs/statWidgetResponse/valid/money.json'))
    expect(JSON.parse(handleWidget('GET', '/_xk/items/12/widgets/orders')!.body!)).toHaveProperty('table')
  })

  it('answers the detail page commands and reveal (D54)', () => {
    const inertia = { 'x-inertia': 'true' }
    const archived = handleDetail('POST', '/_xk/items/12/buttons/archive', { return: '/page/detail?tab=1' }, inertia)!
    expect(archived.status).toBe(303)
    expect(archived.headers?.Location).toBe('/page/detail?tab=1')
    const elsewhere = handleDetail('POST', '/_xk/items/12/buttons/archive', { return: '//evil.example/' }, inertia)!
    expect(elsewhere.headers?.Location).toMatch(/^\/page\/detail/)
    expect(JSON.parse(handleDetail('POST', '/_xk/items/12/buttons/archive', {}, { 'x-xitekit': '1' })!.body!).notify).toHaveLength(1)
    expect(handleDetail('POST', '/_xk/items/12/buttons/edit', {}, inertia)).toBeUndefined()
    expect(JSON.parse(handleDetail('POST', '/_xk/items/12/reveal', { key: 12, column: 'phone' }, {})!.body!)).toEqual({ value: DETAIL_REVEALED })
    expect(handleDetail('POST', '/_xk/items/12/reveal', { key: 12, column: 'name' }, {})!.status).toBe(404)
    expect(handleDetail('POST', '/_xk/items/12/reveal', { key: 13, column: 'phone' }, {})!.status).toBe(404)
    expect(handleDetail('GET', '/_xk/items/12/reveal', {}, {})).toBeUndefined()
  })

  it('serves the dependent form: resolve patches and options by brand', () => {
    expect(lookupPage(DEPENDENT_FORM_PATH)?.props.schema).toMatchObject({ kind: 'form', id: 'mock.orders.edit' })
    const resolve = (body: unknown) => JSON.parse(handleDependent('POST', '/_xk/form/mock.orders.edit/resolve', body)!.body!)
    expect(resolve({ values: { status: 'paid' }, changed: 'status' })).toMatchObject({ fields: [{ name: 'discount_note', visible: true }], values: {} })
    expect(resolve({ values: { status: 'draft' }, changed: 'status' })).toMatchObject({ fields: [{ visible: false }], values: { discount_note: null } })
    expect(resolve({ values: { brand_id: 3 }, changed: 'brand_id' })).toEqual({ fields: [], values: { model_id: null } })
    expect(handleDependent('POST', '/_xk/form/mock.orders.edit/resolve', { values: {}, changed: 'title' })!.status).toBe(422)
    const options = JSON.parse(handleDependent('GET', '/_xk/form/mock.orders.edit/options/model_id?limit=25&values[brand_id]=3', undefined)!.body!)
    expect(options.items).toEqual([{ value: 31, label: 'Bolt B1' }])
    expect(JSON.parse(handleDependent('GET', '/_xk/form/mock.orders.edit/options/model_id', undefined)!.body!).items).toEqual([])
  })

  it('serves the notifications inbox with read marks (§8.9)', () => {
    resetNotifications()
    const page = (n: number) => JSON.parse(handleNotifications('GET', `/_xk/notifications?page=${n}`)!.body!)
    expect(page(1)).toMatchObject({ unreadCount: 2, hasMore: true })
    expect(page(1).items.map((item: { id: string }) => item.id)).toEqual(['n-export', 'n-import'])
    expect(page(2)).toMatchObject({ hasMore: false, items: [{ id: 'n-welcome', read: true }] })
    expect(handleNotifications('POST', '/_xk/notifications/n-export/read')?.status).toBe(204)
    expect(page(1).unreadCount).toBe(1)
    expect(handleNotifications('POST', '/_xk/notifications/nope/read')?.status).toBe(404)
    expect(handleNotifications('POST', '/_xk/notifications/read-all')?.status).toBe(204)
    expect(page(1).unreadCount).toBe(0)
    resetNotifications()
  })

  it('loads and saves the edit modal of /table/full (D59)', () => {
    const form = JSON.parse(handleModalForm('GET', '/_xk/form/admin.items.edit-form?key=2', undefined)!.body!)
    expect(form).toMatchObject({ kind: 'form', endpoint: '/_xk/form/admin.items', model: { key: 2 }, values: { name: expect.any(String) } })
    const before = form.values.name as string
    expect(handleModalForm('GET', '/_xk/form/admin.items.edit-form?key=999', undefined)!.status).toBe(404)
    expect(handleModalForm('PUT', '/_xk/form/admin.items/2', { values: { name: ' ' } })!.status).toBe(422)
    expect(JSON.parse(handleModalForm('PUT', '/_xk/form/admin.items/2', { values: { name: 'Renamed' } })!.body!)).toMatchObject({ status: 'updated', model: { key: 2 } })
    expect(JSON.parse(handleModalForm('GET', '/_xk/form/admin.items.edit-form?key=2', undefined)!.body!).values.name).toBe('Renamed')
    handleModalForm('PUT', '/_xk/form/admin.items/2', { values: { name: before } })
    expect(handleModalForm('POST', '/_xk/form/admin.items/2', { values: {} })).toBeUndefined()
  })

  it('requires X-Xitekit: 1 on plain requests under /_xk/, not on Inertia visits (D24)', () => {
    expect(missingXitekitHeader({})).toBe(true)
    expect(missingXitekitHeader({ 'x-xitekit': '0' })).toBe(true)
    expect(missingXitekitHeader({ 'x-xitekit': 'true' })).toBe(true)
    expect(missingXitekitHeader({ 'x-xitekit': '1' })).toBe(false)
    expect(missingXitekitHeader({ 'x-inertia': 'true' })).toBe(false)
  })

  describe('throttled login (D26, D27)', () => {
    beforeEach(() => {
      resetLoginThrottle()
    })

    const start = Date.UTC(2026, 11, 5, 12, 0, 0)
    const wrong = { values: { email: 'User@Example.test', password: MOCK_WRONG_PASSWORD } }

    function fail(times: number, now = start): void {
      for (let i = 0; i < times; i += 1) {
        const answer = handleSave('POST', '/_xk/auth/login', wrong, 'en', 'inertia', now)!
        expect(answer.status).toBe(303)
      }
    }

    it('reports a wrong password under email, then throttles after LOGIN_MAX_ATTEMPTS failures', () => {
      const first = handleSave('POST', '/_xk/auth/login', wrong, 'en', 'json', start)!
      expect(first.status).toBe(422)
      expect(JSON.parse(first.body!)).toEqual({ errors: { email: ['These credentials do not match our records.'] } })
      fail(LOGIN_MAX_ATTEMPTS - 1)
      expect(loginRetryAfter('user@example.test', start)).toBe(LOGIN_DECAY_SECONDS)
      // Throttled: even the right password is refused before it is checked.
      const inertia = handleSave('POST', '/_xk/auth/login', { values: { email: 'user@example.test', password: 'right' } }, 'en', 'inertia', start + 17_500)!
      expect(inertia.status).toBe(303)
      expect(inertia.headers?.Location).toBe('/auth/login')
      expect(inertia.headers).not.toHaveProperty('Retry-After')
      const cookie = (inertia.headers!['Set-Cookie'] as string[])[0]!.split(';')[0]!
      const { flash } = readFlash('/auth/login', cookie)
      expect(flash.errors).toEqual({ email: throttleMessage(43) })
      const json = handleSave('POST', '/_xk/auth/login', { values: { email: 'user@example.test', password: 'right' } }, 'en', 'json', start + 59_001)!
      expect(json.status).toBe(429)
      expect(json.headers).toMatchObject({ 'Retry-After': '1' })
      expect(json.headers).not.toHaveProperty('Location')
      // Exactly the errorBody shape (common.schema.json#/$defs/errorBody).
      expect(Object.keys(JSON.parse(json.body!) as object)).toEqual(['message'])
      expect(JSON.parse(json.body!)).toEqual({ message: throttleMessage(1) })
      // After the decay the login works again and resets the count.
      const after = handleSave('POST', '/_xk/auth/login', { values: { email: 'user@example.test', password: 'right' } }, 'en', 'inertia', start + 60_000)!
      expect(after.headers?.Location).toBe(AUTH_SUCCESS_PATH)
    })

    it('never echoes the submitted password in a throttled answer', () => {
      fail(LOGIN_MAX_ATTEMPTS)
      const secret = 'typed-secret-0000'
      for (const protocol of ['inertia', 'json'] as const) {
        const answer = handleSave('POST', '/_xk/auth/login', { values: { email: 'user@example.test', password: secret } }, 'en', protocol, start)!
        expect(JSON.stringify(answer)).not.toContain(secret)
        expect(decodeURIComponent(JSON.stringify(answer))).not.toContain(secret)
      }
    })

    it('keys the limit on the email and leaves other forms alone', () => {
      fail(LOGIN_MAX_ATTEMPTS)
      expect(handleSave('POST', '/_xk/auth/login', { values: { email: 'other@example.test', password: 'right' } }, 'en', 'json', start)!.status).toBe(200)
      expect(handleSave('POST', '/_xk/auth/register', { values: { name: 'A', email: 'user@example.test', password: 'p', password_confirmation: 'p' } }, 'en', 'json', start)!.status).not.toBe(429)
    })

    it('does not count validation failures as failed logins', () => {
      for (let i = 0; i < LOGIN_MAX_ATTEMPTS + 1; i += 1) {
        handleSave('POST', '/_xk/auth/login', { values: { email: 'user@example.test', password: '' } }, 'en', 'inertia', start)
      }
      expect(loginRetryAfter('user@example.test', start)).toBeUndefined()
    })
  })

  it('answers an Inertia GET with a missing or other asset version with 409 and X-Inertia-Location (D30)', () => {
    expect(assetVersionConflict('GET', '/auth/login', { 'x-inertia': 'true', 'x-inertia-version': 'dev' })).toBeUndefined()
    for (const headers of [{ 'x-inertia': 'true', 'x-inertia-version': 'old' }, { 'x-inertia': 'true' }]) {
      expect(assetVersionConflict('GET', '/auth/login?next=1', headers)).toEqual({ status: 409, headers: { 'X-Inertia-Location': '/auth/login?next=1' } })
    }
    // Never a location off this host, whatever the request line says.
    for (const url of ['//evil.example/x', '/\\evil.example', 'http://evil.example/']) {
      expect(assetVersionConflict('GET', url, { 'x-inertia': 'true' })?.headers).toEqual({ 'X-Inertia-Location': '/' })
    }
    // Only Inertia GET visits are checked.
    expect(assetVersionConflict('POST', '/_xk/auth/login', { 'x-inertia': 'true', 'x-inertia-version': 'old' })).toBeUndefined()
    expect(assetVersionConflict('GET', '/_xk/dashboard/x', { 'x-xitekit': '1' })).toBeUndefined()
    expect(assetVersionConflict('GET', '/auth/login', {})).toBeUndefined()
  })

  it('logs out with a 303 to the login page', () => {
    expect(handleLogout('POST')).toEqual({ status: 303, headers: { Location: '/auth/login' } })
    expect(handleLogout('GET')).toBeUndefined()
  })

  describe('over HTTP', () => {
    let server: Server
    let base: string

    beforeAll(async () => {
      const middleware = mockHostMiddleware(async () => '<html><body><div id="app"></div></body></html>')
      server = createServer((req, res) =>
        middleware(req, res, () => {
          res.statusCode = 404
          res.end()
        }),
      )
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
      base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    })

    afterAll(async () => {
      await new Promise((resolve) => server.close(resolve))
    })

    const inertia = { 'X-Inertia': 'true', 'X-Inertia-Version': 'dev', 'Content-Type': 'application/json' }

    type Answer = { status: number; headers: IncomingHttpHeaders; body: string }

    // node:http, not fetch: tests/setup.ts stubs fetch to keep tests offline.
    // It does not follow redirects, so each 303 is checked as sent.
    function send(method: string, path: string, headers: Record<string, string>, body?: unknown): Promise<Answer> {
      return new Promise((resolve, reject) => {
        const req = request(`${base}${path}`, { method, headers }, (res) => {
          let text = ''
          res.setEncoding('utf8')
          res.on('data', (chunk: string) => (text += chunk))
          res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: text }))
        })
        req.on('error', reject)
        req.end(body === undefined ? undefined : JSON.stringify(body))
      })
    }

    function cookiesOf(answer: Answer): string {
      return (answer.headers['set-cookie'] ?? []).map((cookie) => cookie.split(';')[0]).join('; ')
    }

    it('answers the D92 menu widget from memory and reorders it with an order call', async () => {
      const titles = () => (JSON.parse(handleWidget('GET', '/_xk/dashboard/admin.sales/widgets/menu-items')!.body!) as { data: { rows: { cells: { title: { v: string } } }[] } }).data.rows.map((row) => row.cells.title.v)
      expect(titles().slice(0, 3)).toEqual(['Home', 'Catalog', 'Contacts'])
      const moved = await send('POST', '/_xk/table/admin.sales.menu-items/reorder', { 'Content-Type': 'application/json', 'X-Xitekit': '1' }, { op: 'order', keys: [9, 7] })
      expect(moved.status).toBe(204)
      expect(titles().slice(0, 3)).toEqual(['Catalog', 'Home', 'Contacts'])
      await send('POST', '/_xk/table/admin.sales.menu-items/reorder', { 'Content-Type': 'application/json', 'X-Xitekit': '1' }, { op: 'order', keys: [7, 9] })
    })

    it('carries validation errors through a 303 into props.errors of the next GET', async () => {
      const post = await send('POST', '/_xk/auth/login', inertia, { values: { email: '', password: '' } })
      expect(post.status).toBe(303)
      expect(post.headers.location).toBe('/auth/login')
      const get = await send('GET', post.headers.location!, { ...inertia, Cookie: cookiesOf(post) })
      expect(get.headers['x-inertia']).toBe('true')
      const page = JSON.parse(get.body) as { url: string; props: { errors: unknown } }
      expect(page.url).toBe('/auth/login')
      expect(page.props.errors).toEqual({ email: 'Email is required.', password: 'Password is required.' })
      expect(get.headers['set-cookie']?.some((cookie) => cookie.startsWith(`${ERRORS_COOKIE}=;`))).toBe(true)
      // Read once: the next GET without the cookie has no errors.
      const again = await send('GET', '/auth/login', inertia)
      expect((JSON.parse(again.body) as { props: { errors: unknown } }).props.errors).toEqual({})
    })

    it('redirects a successful save with a toast in xk.notify', async () => {
      const post = await send('POST', '/_xk/auth/login', inertia, { values: { email: 'a@example.com', password: 'x' } })
      expect(post.status).toBe(303)
      expect(post.headers.location).toBe(AUTH_SUCCESS_PATH)
      const get = await send('GET', AUTH_SUCCESS_PATH, { ...inertia, Cookie: cookiesOf(post) })
      const page = JSON.parse(get.body) as { props: { xk: { notify: { message: string }[] } } }
      expect(page.props.xk.notify.map((toast) => toast.message)).toContain('Welcome back.')
    })

    it('throttles the login over HTTP: 303 + props.errors.email for Inertia, 429 + Retry-After for a JSON client (D26)', async () => {
      resetLoginThrottle()
      const wrong = { values: { email: 'http@example.test', password: MOCK_WRONG_PASSWORD } }
      for (let i = 0; i < LOGIN_MAX_ATTEMPTS; i += 1) {
        expect((await send('POST', '/_xk/auth/login', inertia, wrong)).status).toBe(303)
      }
      const post = await send('POST', '/_xk/auth/login', inertia, { values: { email: 'http@example.test', password: 'typed-secret' } })
      expect(post.status).toBe(303)
      expect(post.headers.location).toBe('/auth/login')
      expect(post.headers['retry-after']).toBeUndefined()
      const get = await send('GET', '/auth/login', { ...inertia, Cookie: cookiesOf(post) })
      const page = JSON.parse(get.body) as { props: { errors: Record<string, string> } }
      expect(Object.keys(page.props.errors)).toEqual(['email'])
      expect(page.props.errors.email).toMatch(/^Too many login attempts\. Please try again in \d+ seconds\.$/)
      expect(get.body).not.toContain('typed-secret')
      // A JSON client (X-Xitekit: 1, no X-Inertia) gets the 429.
      const plain = await send('POST', '/_xk/auth/login', { Accept: 'application/json', 'X-Xitekit': '1', 'Content-Type': 'application/json' }, { values: { email: 'http@example.test', password: 'typed-secret' } })
      expect(plain.status).toBe(429)
      expect(Number(plain.headers['retry-after'])).toBeGreaterThanOrEqual(1)
      expect(Number.isInteger(Number(plain.headers['retry-after']))).toBe(true)
      expect(plain.headers.location).toBeUndefined()
      expect(Object.keys(JSON.parse(plain.body) as object)).toEqual(['message'])
      expect(plain.body).not.toContain('typed-secret')
      resetLoginThrottle()
    })

    it('answers a JSON client of a save (no X-Inertia) with 422, not a 303 (D20, D22)', async () => {
      const plain = await send('POST', '/_xk/auth/login', { Accept: 'application/json', 'X-Xitekit': '1', 'Content-Type': 'application/json' }, { values: { email: '', password: '' } })
      expect(plain.status).toBe(422)
      expect(plain.headers.location).toBeUndefined()
    })

    it('answers a page GET with a stale asset version with 409 and X-Inertia-Location (D30)', async () => {
      const answer = await send('GET', '/auth/login', { ...inertia, 'X-Inertia-Version': 'stale' })
      expect(answer.status).toBe(409)
      expect(answer.headers['x-inertia-location']).toBe('/auth/login')
      expect(answer.body).toBe('')
    })

    it('answers a save with a malformed Referer with the 303 to the form page instead of hanging', async () => {
      const post = await send('POST', '/_xk/auth/login', { ...inertia, Referer: 'http://[' }, { values: { email: '', password: '' } })
      expect(post.status).toBe(303)
      expect(post.headers.location).toBe('/auth/login')
    })

    it('answers plain JSON when asked with X-Xk-Protocol or ?protocol=json', async () => {
      const header = await send('POST', '/_xk/auth/login', { ...inertia, 'X-Xk-Protocol': 'json' }, { values: { email: '', password: '' } })
      expect(header.status).toBe(422)
      expect(JSON.parse(header.body)).toEqual({ errors: { email: ['Email is required.'], password: ['Password is required.'] } })
      const query = await send('POST', '/_xk/auth/login?protocol=json', inertia, { values: { email: 'a@example.com', password: 'x' } })
      expect(query.status).toBe(200)
      expect(JSON.parse(query.body)).toMatchObject({ redirect: AUTH_SUCCESS_PATH })
    })

    const xitekit = { Accept: 'application/json', 'X-Xitekit': '1' }
    const WIDGET = '/_xk/dashboard/admin.sales/widgets/top-products'

    it('answers a lazy widget GET with X-Xitekit: 1 with the bare {table, data}', async () => {
      const answer = await send('GET', WIDGET, xitekit)
      expect(answer.status).toBe(200)
      expect(answer.headers['x-inertia']).toBeUndefined()
      const body = JSON.parse(answer.body) as { table: { id: string }; data: { rows: unknown[] } }
      expect(Object.keys(body)).toEqual(['table', 'data'])
      expect(body.table.id).toBe(readFixture<{ table: { id: string } }>('dashboard/defs/tableWidgetResponse/valid/recent-orders.json').table.id)
      expect(body.data.rows).toHaveLength(5)
    })

    it.each([
      ['no header', { Accept: 'application/json' }],
      ['X-Xitekit: 0', { Accept: 'application/json', 'X-Xitekit': '0' }],
    ])('answers 400 to a plain /_xk/ request with %s, before routing (D24)', async (_name, headers) => {
      for (const [method, path] of [['GET', WIDGET], ['GET', '/_xk/dashboard/admin.sales/widgets/nope'], ['POST', '/_xk/locale'], ['POST', '/_xk/auth/login']]) {
        const answer = await send(method!, path!, headers, method === 'POST' ? { locale: 'uk' } : undefined)
        expect(answer.status, `${method} ${path}`).toBe(400)
        expect(JSON.parse(answer.body)).toEqual({ message: 'Missing X-Xitekit header.' })
      }
    })

    it('answers 404 {message} to an unknown widget and 403 to the forbidden state widget', async () => {
      expect((await send('GET', '/_xk/dashboard/admin.sales/widgets/nope', xitekit)).status).toBe(404)
      const forbidden = await send('GET', '/_xk/mock/widgets/forbidden', xitekit)
      expect(forbidden.status).toBe(403)
      expect(JSON.parse(forbidden.body)).toEqual({ message: 'Forbidden.' })
    })

    it.each([
      `${WIDGET}/`,
      `${WIDGET}/..`,
      `${WIDGET}%2f..`,
      '/_xk/dashboard/admin.sales/widgets/%2e%2e/top-products',
      '/_xk/dashboard/admin.sales/widgets/TOP-PRODUCTS',
    ])('serves the widget fixture only at its exact URL, not at %j', async (path) => {
      const answer = await send('GET', path, xitekit)
      expect(answer.status).toBe(404)
      expect(answer.body).not.toContain('recent-orders')
    })

    it('answers the states widgets with their fixed statuses, an HTML 200 as text/html', async () => {
      for (const [path, state] of Object.entries(STATE_WIDGETS)) {
        const answer = await send('GET', path, xitekit)
        expect(answer.status, path).toBe(state.status)
        expect(answer.body).toBe(state.body)
      }
      expect((await send('GET', '/_xk/mock/widgets/malformed', xitekit)).headers['content-type']).toContain('text/html')
    })

    it('switches the locale over HTTP only with X-Xitekit: 1', async () => {
      const answer = await send('POST', '/_xk/locale', { ...xitekit, 'Content-Type': 'application/json' }, { locale: 'uk' })
      expect(answer.status).toBe(204)
    })

    it('serves a dashboard page over Inertia', async () => {
      const answer = await send('GET', '/dashboard/lazy-table', inertia)
      expect(answer.status).toBe(200)
      expect((JSON.parse(answer.body) as { props: { schema: unknown } }).props.schema).toEqual(readFixture('dashboard/valid/lazy-table.json'))
    })

    it('selection, reorder, reveal and bulk calls need X-Xitekit (D24) and answer plain JSON', async () => {
      const json = { 'Content-Type': 'application/json' }
      for (const path of ['/_xk/table/admin.items/selection', '/_xk/table/mock.reorder/reorder', '/_xk/table/admin.items/reveal', '/_xk/table/admin.items/actions/tag']) {
        expect((await send('POST', path, json, {})).status, path).toBe(400)
      }
      const selection = await send('POST', '/_xk/table/admin.items/selection', { ...json, 'X-Xitekit': '1' }, { op: 'add', keys: [4] })
      expect(selection.status).toBe(200)
      expect(JSON.parse(selection.body)).toMatchObject({ count: 1, showSelected: false })
      const reorder = await send('POST', '/_xk/table/mock.reorder/reorder', { ...json, 'X-Xitekit': '1' }, { op: 'down', key: 2 })
      expect(reorder.status).toBe(204)
      expect(reorder.body).toBe('')
      await send('POST', '/_xk/table/admin.items/selection', { ...json, 'X-Xitekit': '1' }, { op: 'clear' })
    })
  })
})
