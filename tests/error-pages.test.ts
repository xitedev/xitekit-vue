// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitErrorPage, createXitekit, type SharedProps } from '../src/index.ts'
import { errorKind, isGenericMessage, readErrorRetryAfter, readReference, readServerMessage } from '../src/components/errorStatus.ts'
import { listenForOffline } from '../src/offline.ts'
import { fixtureDir } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

// The designed HTTP error pages and the offline page (XIT-265).

const guest: SharedProps = { i18n: {}, locale: 'en', user: null, layout: { kind: 'guest', brand: { title: 'Example Admin', href: '/admin' } } } as SharedProps

let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
  vi.useRealTimers()
})

async function show(props: Record<string, unknown>, options: Parameters<typeof createXitekit>[0] = {}): Promise<Mounted> {
  // The mount helper names every page `Test`; the head listener titles the error page by its component name.
  mounted = await mount(XitekitErrorPage, { xk: guest, ...props }, createXitekit({ errorComponent: 'Test', ...options }))
  await flush()
  return mounted
}

const text = (selector: string) => document.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim()
const has = (selector: string) => document.querySelector(selector) !== null

describe('error kinds', () => {
  it.each([
    [0, 'offline'],
    [400, 'client'],
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not_found'],
    [405, 'method'],
    [409, 'conflict'],
    [419, 'expired'],
    [422, 'client'],
    [429, 'throttled'],
    [500, 'server'],
    [502, 'unavailable'],
    [503, 'maintenance'],
    [504, 'unavailable'],
    [599, 'server'],
  ])('%i is %s', (status, kind) => {
    expect(errorKind(status)).toBe(kind)
  })
})

describe('error pages', () => {
  it('shows the code, a title, a description, the brand and the home link of the brand', async () => {
    const page = await show({ status: 404 })
    expect(page.errors).toEqual([])
    expect(text('[data-xk="error-code"]')).toBe('404')
    expect(text('h1')).toBe('Error 404: Page not found')
    expect(page.root.querySelectorAll('main').length).toBe(1)
    expect(page.root.querySelectorAll('h1').length).toBe(1)
    expect(text('[data-xk="brand"]')).toContain('Example Admin')
    expect(document.querySelector('[data-xk="error-home"]')?.getAttribute('href')).toBe('/admin')
    expect(has('[data-xk="error-retry"]')).toBe(false)
  })

  it('speaks the page locale', async () => {
    await show({ status: 403, xk: { ...guest, locale: 'uk' } })
    expect(text('h1')).toContain('У вас немає доступу')
    expect(text('[data-xk="error-home"]')).toBe('На головну')
  })

  it('shows a client error message, cleaned, but never a server error message', async () => {
    await show({ status: 404, message: 'The order\u0000 was‮ archived.' })
    expect(text('[data-xk="error-message"]')).toBe('The order was archived.')
    mounted!.unmount()
    await show({ status: 500, message: 'SQLSTATE[42P01] relation "orders" does not exist at /srv/app' })
    expect(has('[data-xk="error-message"]')).toBe(false)
    expect(document.body.textContent).not.toContain('SQLSTATE')
    expect([...readServerMessage('x'.repeat(301))!].length).toBe(300)
  })

  it('never renders other server props', async () => {
    await show({ status: 500, trace: 'at handler (/srv/app/main.rs:12)', exception: 'PanicInfo' })
    expect(document.body.textContent).not.toContain('/srv/app')
    expect(document.body.innerHTML).not.toContain('PanicInfo')
  })

  it('shows a support reference with a copy button, and nothing that is not a plain reference', async () => {
    const write = vi.fn(async () => undefined)
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: write } })
    await show({ status: 500, reference: 'req-01JF3A7Q' })
    expect(text('[data-xk="error-reference"]')).toContain('Reference: req-01JF3A7Q')
    document.querySelector<HTMLButtonElement>('[data-xk="error-reference"] button')!.click()
    await flush()
    expect(write).toHaveBeenCalledWith('req-01JF3A7Q')
    for (const bad of ['two words', '<b>x</b>', 'a'.repeat(65), '-leading', 42]) {
      expect(readReference(bad), String(bad)).toBeUndefined()
    }
    vi.unstubAllGlobals()
  })

  it('counts Retry-After down before "Try again", then reloads', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
    const reload = vi.spyOn(router, 'reload').mockImplementation(() => undefined)
    await show({ status: 429, retryAfter: 3, message: 'Too many attempts.' })
    const retry = () => document.querySelector<HTMLButtonElement>('[data-xk="error-retry"]')!
    expect(retry().textContent).toContain('Try again in 3 s')
    expect(retry().getAttribute('aria-disabled')).toBe('true')
    retry().click()
    expect(reload).not.toHaveBeenCalled()
    vi.advanceTimersByTime(3000)
    await flush()
    expect(retry().textContent).toContain('Try again')
    expect(retry().textContent).not.toContain(' s')
    retry().click()
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('offers sign-in on 401 (to the configured page) and on 419, with no back or home on 419', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await show({ status: 401 }, { errorPages: { loginUrl: '/login' } })
    document.querySelector<HTMLButtonElement>('[data-xk="error-sign-in"]')!.click()
    expect(visit).toHaveBeenCalledWith('/login')
    mounted!.unmount()
    await show({ status: 419 })
    expect(text('[data-xk="error-sign-in"]')).toBe('Sign in again')
    expect(has('[data-xk="error-home"]')).toBe(false)
    expect(has('[data-xk="error-back"]')).toBe(false)
  })

  it('sends 419 to the configured login page too', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await show({ status: 419 }, { errorPages: { loginUrl: '/login' } })
    document.querySelector<HTMLButtonElement>('[data-xk="error-sign-in"]')!.click()
    expect(visit).toHaveBeenCalledWith('/login')
  })

  it('retries the offline page by visiting its URL again, in place', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await show({ status: 0 })
    document.querySelector<HTMLButtonElement>('[data-xk="error-retry"]')!.click()
    expect(visit).toHaveBeenCalledWith(`${window.location.pathname}${window.location.search}`, { replace: true })
  })

  it('is never indexed, with or without a head', async () => {
    await show({ status: 404 })
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow')
    expect(document.title).toBe('Not found')
    mounted!.unmount()
    await show({ status: 404, xk: { ...guest, head: { title: 'Orders', appName: 'Acme', robots: 'index' } } })
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow')
  })

  it('announces the end of the wait to screen readers', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
    await show({ status: 429, retryAfter: 1 })
    expect(text('[data-xk="error-live"]') ?? '').toBe('')
    vi.advanceTimersByTime(1000)
    await flush()
    expect(text('[data-xk="error-live"]')).toBe('Try again')
    expect(document.querySelectorAll('main').length).toBe(1)
    expect(document.querySelectorAll('h1').length).toBe(1)
  })

  it('drops a login URL that is not a same-origin path', () => {
    expect(createXitekit({ errorPages: { loginUrl: 'https://evil.example/login' } }).options.errorPages.loginUrl).toBeUndefined()
    expect(createXitekit({ errorPages: { loginUrl: '//evil.example' } }).options.errorPages.loginUrl).toBeUndefined()
  })

  it('shows maintenance with a retry, and an offline page without a code', async () => {
    await show({ status: 503, retryAfter: 120 })
    expect(text('h1')).toContain('Down for maintenance')
    expect(text('[data-xk="error-retry"]')).toContain('Try again in 120 s')
    mounted!.unmount()
    await show({ status: 0 })
    expect(has('[data-xk="error-code"]')).toBe(false)
    expect(text('h1')).toBe('You are offline')
    expect(has('[data-xk="error-retry"]')).toBe(true)
  })

  it('reads an unusable status as 500', async () => {
    await show({ status: 'teapot' })
    expect(text('[data-xk="error-code"]')).toBe('500')
  })
})

describe('the offline page on a failed page visit', () => {
  function networkError(url: string): Error {
    return Object.assign(new Error('Network error'), { name: 'HttpNetworkError', code: 'ERR_NETWORK', url })
  }

  function fire(visit: Record<string, unknown>, error: Error = networkError(String(visit.url))): CustomEvent {
    document.dispatchEvent(new CustomEvent('inertia:start', { detail: { visit } }))
    const failed = new CustomEvent('inertia:networkError', { cancelable: true, detail: { error } })
    document.dispatchEvent(failed)
    return failed
  }

  it('shows it for a whole-page GET, at the URL asked for', () => {
    const push = vi.spyOn(router, 'push').mockImplementation(() => undefined)
    const stop = listenForOffline('XitekitError')
    const event = fire({ method: 'get', url: new URL('/orders?page=2', window.location.origin), only: [], except: [], prefetch: false })
    expect(event.defaultPrevented).toBe(true)
    const options = push.mock.calls[0]![0] as { component: string; url: string; props: (current: Record<string, unknown>) => Record<string, unknown> }
    expect(options.component).toBe('XitekitError')
    expect(options.url).toBe('/orders?page=2')
    // Only the brand and locale: never the page before's schema, head (its title) or toasts.
    expect(options.props({ xk: { locale: 'uk', head: { title: 'Order 71' }, notify: [{ text: 'Saved' }] }, schema: { secret: 1 } })).toEqual({ status: 0, xk: { locale: 'uk' } })
    expect(options).toMatchObject({ deferredProps: {} })
    stop()
  })

  it('answers only a request that got no answer, for the visit that made it', () => {
    const push = vi.spyOn(router, 'push').mockImplementation(() => undefined)
    const stop = listenForOffline('XitekitError')
    const url = new URL('/orders', window.location.origin)
    const visit = { method: 'get', url, only: [], except: [] }
    // An exception while handling an answer reaches the same event: not offline.
    expect(fire(visit, new TypeError('x is undefined')).defaultPrevented).toBe(false)
    // A failure of some other request (a fetch of its own) is not this visit's.
    expect(fire(visit, networkError(new URL('/elsewhere', window.location.origin).href)).defaultPrevented).toBe(false)
    expect(push).not.toHaveBeenCalled()
    stop()
  })

  it('leaves async visits, kept-state visits and a page being left alone', () => {
    const push = vi.spyOn(router, 'push').mockImplementation(() => undefined)
    const stop = listenForOffline('XitekitError')
    const url = new URL('/orders', window.location.origin)
    expect(fire({ method: 'get', url, async: true }).defaultPrevented).toBe(false)
    expect(fire({ method: 'get', url, preserveState: true }).defaultPrevented).toBe(false)
    window.dispatchEvent(new Event('pagehide'))
    expect(fire({ method: 'get', url }).defaultPrevented).toBe(false)
    window.dispatchEvent(new Event('pageshow'))
    expect(fire({ method: 'get', url }).defaultPrevented).toBe(true)
    expect(push).toHaveBeenCalledTimes(1)
    stop()
  })

  it('leaves saves, partial reloads and prefetches alone', () => {
    const push = vi.spyOn(router, 'push').mockImplementation(() => undefined)
    const stop = listenForOffline('XitekitError')
    const url = new URL('/orders', window.location.origin)
    expect(fire({ method: 'post', url, only: [], except: [] }).defaultPrevented).toBe(false)
    expect(fire({ method: 'get', url, only: ['data'], except: [] }).defaultPrevented).toBe(false)
    expect(fire({ method: 'get', url, only: [], except: [], prefetch: true }).defaultPrevented).toBe(false)
    expect(push).not.toHaveBeenCalled()
    stop()
  })
})

describe('error page props (D127 fixtures)', () => {
  it('counts Retry-After down only on 429 and 503', () => {
    expect(readErrorRetryAfter(30, 429)).toBe(30)
    expect(readErrorRetryAfter(30, 503)).toBe(30)
    expect(readErrorRetryAfter(30, 500)).toBeUndefined()
    expect(readErrorRetryAfter(30, 502)).toBeUndefined()
    expect(readErrorRetryAfter(30, 404)).toBeUndefined()
  })

  const shown = () => ({
    status: text('[data-xk="error-code"]'),
    message: text('[data-xk="error-message"]'),
    reference: has('[data-xk="error-reference"]') ? text('[data-xk="error-reference"] span') : undefined,
    countdown: /in \d+ s/.test(text('[data-xk="error-retry"]') ?? ''),
  })

  it.each(fixtureDir('page/defs/errorProps/valid'))('shows %s as sent', async (_name, props) => {
    await show(props)
    const page = shown()
    expect(page.status).toBe(String(props.status))
    if (props.status === 429 || props.status === 503) {
      expect(text('[data-xk="error-retry"]')).toContain(`in ${String(props.retryAfter)} s`)
    }
    if (typeof props.reference === 'string') {
      expect(page.reference).toContain(props.reference)
    }
    // A 5xx or session message is never shown (D127: generic, but the page needs none).
    // with-shared-props.json sends "Not found.", a reason phrase (XIT-274).
    if (Number(props.status) >= 500 || props.status === 419 || props.message === 'Not found.') {
      expect(page.message).toBeUndefined()
    } else {
      expect(page.message).toBe(props.message)
    }
  })

  it.each(fixtureDir('page/defs/errorProps/invalid'))('fails safe on %s', async (_name, props) => {
    const page = await show(props)
    expect(page.errors).toEqual([])
    const status = shown().status
    // A status outside 400–599 reads as 500; nothing a broken prop carries reaches the page.
    expect(Number(status) >= 400 && Number(status) <= 599).toBe(true)
    if (typeof props.status !== 'number' || props.status < 400 || props.status > 599) {
      expect(status).toBe('500')
    }
    const page2 = shown()
    expect(page2.countdown).toBe(false)
    if (typeof props.reference === 'string') {
      expect(page2.reference).toBeUndefined()
      if (props.reference !== '') {
        expect(document.body.textContent).not.toContain(props.reference)
      }
    }
    // No value of a prop the spec does not name reaches the page.
    for (const [key, value] of Object.entries(props)) {
      if (!['status', 'message', 'retryAfter', 'reference', 'xk', 'errors'].includes(key) && typeof value === 'string') {
        expect(document.body.textContent).not.toContain(value)
      }
    }
  })

  it.each(fixtureDir('page/defs/errorPage/valid'))('renders the props of page %s', async (_name, envelope) => {
    const props = envelope.props as Record<string, unknown>
    await show(props)
    expect(shown().status).toBe(String(props.status))
    if (typeof props.reference === 'string') {
      expect(shown().reference).toContain(props.reference)
    }
    if (typeof props.retryAfter === 'number') {
      expect(text('[data-xk="error-retry"]')).toContain(`in ${props.retryAfter} s`)
    }
  })

  it.each([500, 502, 504])('offers Try again at once on %i, even with a retryAfter', async (status) => {
    await show({ status, message: 'Something went wrong.', retryAfter: 30 })
    const retry = document.querySelector('[data-xk="error-retry"]')!
    expect(retry.textContent).not.toMatch(/in \d+ s/)
    expect(retry.getAttribute('aria-disabled')).toBeNull()
  })

  it('shows the start of a long client message rather than dropping it', async () => {
    await show({ status: 422, message: 'x'.repeat(4000) })
    expect([...text('[data-xk="error-message"]')!].length).toBe(300)
    expect(text('[data-xk="error-message"]')).toMatch(/…$/)
  })

  it('hands sign-in to the session-expiry handling without a login page', async () => {
    const expired = vi.fn()
    await show({ status: 419, message: 'Session expired.' }, { onSessionExpired: expired })
    document.querySelector<HTMLButtonElement>('[data-xk="error-sign-in"]')!.click()
    expect(expired).toHaveBeenCalledWith(419)
  })
})

describe('generic server messages (XIT-274)', () => {
  it.each([
    [404, 'Not Found'],
    [404, 'not found.'],
    [404, '  NOT\u00a0 Found! '],
    [403, 'This action is unauthorized.'],
    [403, 'Not Found'],
    [429, 'Too Many Attempts.'],
    [405, 'Method Not Allowed'],
    [405, 'The POST method is not supported for this route. Supported methods: GET, HEAD.'],
    [404, 'No query results for model [App\\Models\\Order] 5'],
    [404, 'No route found for "GET /x"'],
    [409, 'Conflict'],
    [400, '.'],
  ])('%i: "%s" repeats the page or carries internals and is not shown', async (status, message) => {
    await show({ status, message })
    expect(has('[data-xk="error-message"]')).toBe(false)
  })

  it("hides a message that is the page's own title or description", async () => {
    await show({ status: 404, message: 'Page not found' })
    expect(has('[data-xk="error-message"]')).toBe(false)
    mounted!.unmount()
    await show({ status: 404, message: 'The page may have moved or no longer exists. Check the address or go back.' })
    expect(has('[data-xk="error-message"]')).toBe(false)
  })

  it('hides stock texts in Ukrainian too', async () => {
    await show({ status: 404, message: 'Не знайдено.', xk: { ...guest, locale: 'uk' } })
    expect(has('[data-xk="error-message"]')).toBe(false)
    expect(isGenericMessage('Сторінку не знайдено'.normalize('NFD'))).toBe(true)
  })

  it('still shows a message that says something new', async () => {
    await show({ status: 404, message: 'The order may have been archived.' })
    expect(text('[data-xk="error-message"]')).toBe('The order may have been archived.')
  })
})
