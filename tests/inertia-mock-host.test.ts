import { readdirSync } from 'node:fs'
import { createServer, request, type IncomingHttpHeaders, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  ERRORS_COOKIE,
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
    expect(lazyWidgetUrls()).toEqual(['/_xk/dashboard/admin.sales/widgets/top-products'])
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

  it('requires X-Xitekit: 1 on plain requests under /_xk/, not on Inertia visits (D24)', () => {
    expect(missingXitekitHeader({})).toBe(true)
    expect(missingXitekitHeader({ 'x-xitekit': '0' })).toBe(true)
    expect(missingXitekitHeader({ 'x-xitekit': 'true' })).toBe(true)
    expect(missingXitekitHeader({ 'x-xitekit': '1' })).toBe(false)
    expect(missingXitekitHeader({ 'x-inertia': 'true' })).toBe(false)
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
  })
})
