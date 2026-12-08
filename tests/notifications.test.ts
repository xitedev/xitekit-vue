// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { useToast } from '@nuxt/ui/composables/useToast'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, inboxTarget, readInboxPage, readNotification, type Dashboard, type SharedProps } from '../src/index.ts'
import { forgetActor } from '../src/layouts/actor.ts'
import { fixture, refusedFixtureDir } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const full = fixture<SharedProps>('shared-props/valid/full.json')
const inbox = fixture<Record<string, unknown>>('notifications/valid/page.json')
const dashboard = { $v: 1, kind: 'dashboard', id: 'admin.home', title: 'Home', widgets: [] } as unknown as Dashboard

let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  useToast().clear()
})

interface Call {
  url: string
  init: RequestInit
}

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })
}

function stubFetch(handler: (call: Call) => Response): Call[] {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const call = { url: String(url), init }
      if (!call.url.startsWith('/_xk/')) {
        return new Response('{}', { status: 404 })
      }
      calls.push(call)
      return handler(call)
    }),
  )
  return calls
}

async function render(shared: SharedProps = full, options: Parameters<typeof createXitekit>[0] = {}): Promise<Mounted> {
  mounted = await mount(XitekitPage, { schema: dashboard, xk: shared, errors: {} }, createXitekit(options), '/admin')
  await flush(10)
  return mounted
}

function bell(): HTMLButtonElement {
  return mounted!.root.querySelector<HTMLButtonElement>('[data-xk="notifications-bell"]')!
}

async function openPanel(): Promise<HTMLElement> {
  bell().click()
  await flush(10)
  return document.body.querySelector<HTMLElement>('[data-xk="notifications-panel"]')!
}

describe('inbox protocol (§8.9)', () => {
  it('reads the spec page and leaves out notifications that break the schema', () => {
    expect(readInboxPage(inbox)).toEqual({
      items: [{ id: '9f1c', title: 'Export ready', message: 'Your export finished.', href: '/admin/exports/3', read: false, createdAt: '2026-12-04T11:58:00Z' }],
      unreadCount: 1,
      hasMore: false,
    })
    for (const [path, page] of refusedFixtureDir<{ items: unknown[] }>('notifications/invalid')) {
      const read = readInboxPage(page)
      if (path.includes('/url-')) {
        // A link the renderer refuses is dropped; the notification stays, without a link (D21).
        expect(read?.items.every((item) => item.href === undefined), path).toBe(true)
      } else {
        expect(read === undefined || read.items.length < page.items.length, path).toBe(true)
      }
    }
    expect(readInboxPage({ items: [], unreadCount: -1 })).toBeUndefined()
    expect(readInboxPage({ items: [], unreadCount: 0, extra: true })).toBeDefined()
  })

  it('drops a link that is not a localHref but keeps the notification', () => {
    expect(readNotification({ id: 'a', title: 'T', read: true, createdAt: '2026-12-04T11:58:00Z', url: 'https://evil.example/' })).toEqual({
      id: 'a',
      title: 'T',
      read: true,
      createdAt: '2026-12-04T11:58:00Z',
    })
  })

  it('builds exactly base?page=N, base/{id}/read and base/read-all', () => {
    expect(inboxTarget('/_xk/notifications', { page: 2 })).toBe('/_xk/notifications?page=2')
    expect(inboxTarget('/_xk/notifications', { read: 'a b' })).toBeUndefined()
    expect(inboxTarget('/_xk/notifications', { read: '9f1c' })).toBe('/_xk/notifications/9f1c/read')
    expect(inboxTarget('/_xk/notifications', { read: '../x' })).toBeUndefined()
    expect(inboxTarget('/_xk/notifications', 'read-all')).toBe('/_xk/notifications/read-all')
    expect(inboxTarget('//evil', 'read-all')).toBeUndefined()
  })
})

describe('notifications bell', () => {
  it('is shown only with layout.showNotifications: true', async () => {
    stubFetch(() => json(200, inbox))
    await render({ ...full, layout: { ...full.layout!, showNotifications: false } })
    expect(mounted!.root.querySelector('[data-xk="notifications-bell"]')).toBeNull()
  })

  it('loads page 1 on mount and shows the unread count', async () => {
    const calls = stubFetch(() => json(200, inbox))
    await render()
    expect(calls.map((call) => call.url)).toEqual(['/_xk/notifications?page=1'])
    expect((calls[0]!.init.headers as Record<string, string>)['X-Xitekit']).toBe('1')
    expect(bell().getAttribute('data-xk-unread')).toBe('1')
    expect(bell().getAttribute('aria-label')).toContain('1')
  })

  it('lists the notifications; a click marks it read and visits its link', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const calls = stubFetch((call) => (call.init.method === 'POST' ? new Response(null, { status: 204 }) : json(200, inbox)))
    await render()
    const panel = await openPanel()
    const item = panel.querySelector<HTMLButtonElement>('[data-xk-notification="9f1c"]')!
    expect(item.textContent).toContain('Export ready')
    expect(item.getAttribute('data-xk-read')).toBe('false')
    item.click()
    await flush(10)
    expect(calls.filter((call) => call.init.method === 'POST').map((call) => call.url)).toEqual(['/_xk/notifications/9f1c/read'])
    expect(visit).toHaveBeenCalledWith('/admin/exports/3')
    expect(bell().getAttribute('data-xk-unread')).toBe('0')
  })

  it('marks all as read', async () => {
    const calls = stubFetch((call) => (call.init.method === 'POST' ? new Response(null, { status: 204 }) : json(200, inbox)))
    await render()
    const panel = await openPanel()
    panel.querySelector<HTMLButtonElement>('[data-xk="notifications-read-all"]')!.click()
    await flush(10)
    expect(calls.filter((call) => call.init.method === 'POST').map((call) => call.url)).toEqual(['/_xk/notifications/read-all'])
    expect(bell().getAttribute('data-xk-unread')).toBe('0')
    expect(document.body.querySelector('[data-xk-notification="9f1c"]')?.getAttribute('data-xk-read')).toBe('true')
  })

  it('keeps the count after a failed read mark and says so', async () => {
    stubFetch((call) => (call.init.method === 'POST' ? json(500, { message: 'No' }) : json(200, { ...inbox, items: [{ ...(inbox.items as object[])[0], url: null }] })))
    await render()
    const panel = await openPanel()
    panel.querySelector<HTMLButtonElement>('[data-xk-notification="9f1c"]')!.click()
    await flush(10)
    expect(bell().getAttribute('data-xk-unread')).toBe('1')
    expect(useToast().toasts.value.length).toBeGreaterThan(0)
  })

  it('shows the empty state', async () => {
    stubFetch(() => json(200, { items: [], unreadCount: 0 }))
    await render()
    const panel = await openPanel()
    expect(panel.querySelector('[data-xk="notifications-empty"]')?.textContent).toContain('No notifications')
  })

  it('loads more pages with hasMore', async () => {
    const calls = stubFetch((call) =>
      call.url.endsWith('page=2')
        ? json(200, { items: [{ id: 'old', title: 'Older', read: true, createdAt: '2026-12-01T10:00:00Z' }], unreadCount: 1, hasMore: false })
        : json(200, { ...inbox, hasMore: true }),
    )
    await render()
    const panel = await openPanel()
    panel.querySelector<HTMLButtonElement>('[data-xk="notifications-more"]')!.click()
    await flush(10)
    expect(calls.map((call) => call.url)).toContain('/_xk/notifications?page=2')
    expect(document.body.querySelectorAll('[data-xk-notification]')).toHaveLength(2)
  })

  it('polls every pollMs and waits for Retry-After after a 429', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
    try {
      let answer = (): Response => json(200, inbox)
      const calls = stubFetch(() => answer())
      await render({ ...full, notifications: { pollMs: 1000 } })
      expect(calls).toHaveLength(1)
      answer = () => json(429, { message: 'Slow down.' }, { 'Retry-After': '5' })
      vi.advanceTimersByTime(1000)
      await flush(10)
      expect(calls).toHaveLength(2)
      vi.advanceTimersByTime(1000)
      await flush(10)
      expect(calls).toHaveLength(2)
      answer = () => json(200, inbox)
      vi.advanceTimersByTime(5000)
      await flush(10)
      expect(calls.length).toBeGreaterThanOrEqual(3)
    } finally {
      vi.useRealTimers()
    }
  })

  it('stops polling once the session expired: the old cookie is not sent again', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
    try {
      let answer = (): Response => json(200, inbox)
      const calls = stubFetch(() => answer())
      const onSessionExpired = vi.fn()
      await render({ ...full, notifications: { pollMs: 1000 } }, { onSessionExpired })
      answer = () => json(401, {})
      vi.advanceTimersByTime(1000)
      await flush(10)
      expect(calls).toHaveLength(2)
      vi.advanceTimersByTime(5000)
      await flush(10)
      expect(calls).toHaveLength(2)
      expect(onSessionExpired).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('notifications realtime (D82)', () => {
  function withChannel(channel: unknown): SharedProps {
    return { ...full, notifications: { ...(full.notifications as object), channel } } as SharedProps
  }

  it('refetches page 1 on xk.notifications.changed, at most once a second, and leaves on unmount', async () => {
    const calls = stubFetch(() => json(200, inbox))
    const listeners: ((payload: unknown) => void)[] = []
    const subscribed: string[] = []
    const left = vi.fn()
    const realtime = {
      subscribe: (channel: string, event: string, listener: (payload: unknown) => void) => {
        subscribed.push(`${channel} ${event}`)
        listeners.push(listener)
        return left
      },
    }
    await render(withChannel('private-xk.notifications.1'), { realtime })
    expect(subscribed).toEqual(['xk.notifications.1 xk.notifications.changed'])
    const before = calls.length
    listeners[0]!({})
    await flush(10)
    expect(calls.length).toBe(before + 1)
    expect(calls.at(-1)!.url).toBe('/_xk/notifications?page=1')
    listeners[0]!({})
    listeners[0]!({})
    listeners[0]!({})
    await flush(10)
    expect(calls.length).toBe(before + 1)
    await new Promise((resolve) => setTimeout(resolve, 1050))
    await flush(10)
    expect(calls.length).toBe(before + 2)
    mounted!.unmount()
    mounted = undefined
    expect(left).toHaveBeenCalledTimes(1)
  })

  it('leaves the old channel on another user, a sign-out or an actor change, and never subscribes to a run channel (D82, D137)', async () => {
    stubFetch(() => json(200, inbox))
    const subscribed: string[] = []
    const left: string[] = []
    const realtime = {
      subscribe: (channel: string) => {
        subscribed.push(channel)
        return () => left.push(channel)
      },
    }
    await render(withChannel('private-xk.notifications.1'), { realtime })
    expect(subscribed).toEqual(['xk.notifications.1'])
    const other = { ...withChannel('private-xk.notifications.99'), user: { ...(full.user as object), id: 99 } }
    router.replace({ props: (props: Record<string, unknown>) => ({ ...props, xk: other }) } as never)
    await flush(10)
    expect(left).toEqual(['xk.notifications.1'])
    expect(subscribed).toEqual(['xk.notifications.1', 'xk.notifications.99'])
    forgetActor()
    expect(left).toEqual(['xk.notifications.1', 'xk.notifications.99'])
    router.replace({ props: (props: Record<string, unknown>) => ({ ...props, xk: { ...withChannel('private-xk.run.0f8a2c'), user: { ...(full.user as object), id: 7 } } }) } as never)
    await flush(10)
    expect(subscribed).toEqual(['xk.notifications.1', 'xk.notifications.99'])
    router.replace({ props: (props: Record<string, unknown>) => ({ ...props, xk: { ...withChannel('private-xk.notifications.8'), user: { ...(full.user as object), id: 8 } } }) } as never)
    await flush(10)
    expect(subscribed).toEqual(['xk.notifications.1', 'xk.notifications.99', 'xk.notifications.8'])
    // Signed out: the live channel is left and nothing new is joined.
    router.replace({ props: (props: Record<string, unknown>) => ({ ...props, xk: { ...withChannel('private-xk.notifications.8'), user: null } }) } as never)
    await flush(10)
    expect(left).toEqual(['xk.notifications.1', 'xk.notifications.99', 'xk.notifications.8'])
    expect(subscribed).toEqual(['xk.notifications.1', 'xk.notifications.99', 'xk.notifications.8'])
  })

  it.each(['private-xk.run.42', 'private-encrypted-xk.notifications.1', 'private-encrypted-xk.run.7'])(
    'never subscribes to %s and keeps polling (D137 amendment)',
    async (channel) => {
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
      try {
        const calls = stubFetch(() => json(200, inbox))
        const subscribe = vi.fn(() => () => undefined)
        await render({ ...full, notifications: { pollMs: 1000, channel } } as SharedProps, { realtime: { subscribe } })
        expect(calls).toHaveLength(1)
        vi.advanceTimersByTime(1000)
        await flush(10)
        expect(calls).toHaveLength(2)
        expect(subscribe).not.toHaveBeenCalled()
      } finally {
        vi.useRealTimers()
      }
    },
  )

  it('subscribes to nothing without a client or with a channel name lacking private-', async () => {
    stubFetch(() => json(200, inbox))
    const subscribe = vi.fn<(channel: string, event: string, listener: (payload: unknown) => void) => () => void>(() => () => undefined)
    await render(withChannel('xk.notifications.1'), { realtime: { subscribe } })
    expect(subscribe).not.toHaveBeenCalled()
  })
})
