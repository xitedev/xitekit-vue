// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { router } from '@inertiajs/vue3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import MediaBlock from '../src/detail/MediaBlock.vue'
import { MEDIA_REFRESH_INTERVAL_MS, onMediaError, resetMediaRefresh } from '../src/mediaRefresh.ts'
import { XitekitPage, createXitekit, type Dashboard, type SharedProps } from '../src/index.ts'
import { appShared } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

// D134 item 1 / D171: an expired signed media URL is refreshed by reloading the payload that carries it.
let mounted: Mounted | undefined
const LAZY_URL = '/_xk/dashboard/test.dashboard/widgets/w'

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  resetMediaRefresh()
  vi.restoreAllMocks()
})

const Gallery = defineComponent({
  setup: () => () =>
    h(MediaBlock, {
      items: [
        { kind: 'image', url: '/media/1/photo.jpg?expires=1&signature=a', src: '/media/1/thumb.jpg?expires=1&signature=b', name: 'Front' },
        { kind: 'image', url: '/media/2/photo.jpg?expires=1&signature=c', src: '/media/2/thumb.jpg?expires=1&signature=d', name: 'Back' },
      ],
    }),
})

describe('media refresh after a refused file', () => {
  it('reloads the page once for a burst of failing images, and not again right after', async () => {
    const reload = vi.spyOn(router, 'reload').mockImplementation(() => {})
    mounted = await mount(Gallery, {}, undefined, '/items/12')
    const images = [...mounted.root.querySelectorAll('[data-xk="detail-media-image"] img')]
    expect(images).toHaveLength(2)
    for (const image of images) {
      image.dispatchEvent(new Event('error'))
    }
    await flush(2)
    expect(reload).toHaveBeenCalledTimes(1)
    images[0]!.dispatchEvent(new Event('error'))
    await flush(2)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('a loaded image asks for nothing', async () => {
    const reload = vi.spyOn(router, 'reload').mockImplementation(() => {})
    mounted = await mount(Gallery, {}, undefined, '/items/12')
    mounted.root.querySelector('[data-xk="detail-media-image"] img')!.dispatchEvent(new Event('load'))
    await flush(2)
    expect(reload).not.toHaveBeenCalled()
  })

  it('the same page reloads again only after the interval; another page has its own', () => {
    const reload = vi.spyOn(router, 'reload').mockImplementation(() => {})
    const queued: (() => void)[] = []
    vi.stubGlobal('queueMicrotask', (callback: () => void) => queued.push(callback))
    let now = 1_000_000
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    const fail = () => {
      onMediaError()
      queued.splice(0).forEach((callback) => callback())
    }
    try {
      window.history.replaceState(null, '', '/items/12?tab=photos')
      fail()
      expect(reload).toHaveBeenCalledTimes(1)
      // The reload brought the same, still failing file: no loop.
      now += MEDIA_REFRESH_INTERVAL_MS - 1
      fail()
      expect(reload).toHaveBeenCalledTimes(1)
      // A page left open: its refreshed URLs expire too.
      now += 1
      fail()
      expect(reload).toHaveBeenCalledTimes(2)

      window.history.replaceState(null, '', '/items/13')
      fail()
      expect(reload).toHaveBeenCalledTimes(3)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it.each([200, 500, 403])('a lazy table widget refetches its own rows instead of reloading the page; a %i keeps the rows', async (refetchStatus) => {
    const answer = {
      table: { $v: 1, kind: 'table', id: 'admin.dashboard.photos', endpoint: '/_xk/table/admin.dashboard.photos', columns: [{ name: 'logo', title: 'Logo', type: 'media', display: 'image', thumbnail: 'thumb' }] },
      data: { rows: [{ key: 1, cells: { logo: { media: [{ id: 5, url: '/media/5/logo.png?signature=a', thumbnail: '/media/5/thumb.png?signature=b' }] } } }], meta: { page: 1, perPage: 5, total: 1, lastPage: 1 } },
    }
    const calls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string) => {
        const url = String(input)
        if (!url.startsWith('/_xk/')) {
          return new Response('{}', { status: 404 })
        }
        calls.push(url)
        return calls.length > 1 && refetchStatus !== 200
          ? new Response(JSON.stringify({ message: 'no' }), { status: refetchStatus, headers: { 'Content-Type': 'application/json' } })
          : new Response(JSON.stringify(answer), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }),
    )
    const reload = vi.spyOn(router, 'reload').mockImplementation(() => {})
    try {
      const dashboard: Dashboard = { $v: 1, kind: 'dashboard', id: 'test.dashboard', widgets: [{ type: 'table', id: 'w', title: 'Photos', url: LAZY_URL } as never] }
      mounted = await mount(XitekitPage, { schema: dashboard, xk: appShared<SharedProps>(), errors: {} }, createXitekit(), '/admin')
      await flush(10)
      expect(calls).toHaveLength(1)
      const image = mounted.root.querySelector('[data-xk-widget="w"] [data-xk="cell-image"]')
      expect(image).not.toBeNull()
      image!.dispatchEvent(new Event('error'))
      await flush(10)
      expect(calls).toHaveLength(2)
      expect(calls[1]).toContain(LAZY_URL)
      expect(reload).not.toHaveBeenCalled()
      expect(mounted.root.querySelector('[data-xk-widget="w"] [data-xk="table-widget"]')?.getAttribute('data-xk-state')).toBe('ready')
      expect(mounted.root.querySelector('[data-xk-widget="w"] [data-xk="widget-alert"]')).toBeNull()
      mounted.root.querySelector('[data-xk-widget="w"] [data-xk="cell-image"]')!.dispatchEvent(new Event('error'))
      await flush(10)
      expect(calls).toHaveLength(2)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('every read-only media image reports a failed load; form file fields do not', () => {
    for (const file of ['src/detail/MediaBlock.vue', 'src/detail/DetailValue.vue', 'src/dashboard/TableCell.vue']) {
      const source = readFileSync(file, 'utf8')
      expect(source, file).toMatch(/<img[^>]*@error="onMediaError"/)
      expect(source, file).toContain('inject(MEDIA_REFRESH, reloadPageMedia)')
    }
    expect(readFileSync('src/form/fields/FileField.vue', 'utf8')).not.toContain('onMediaError')
  })
})

describe('a bare 401 from a /_xk/ call (D169)', () => {
  it('goes to the session-expiry handler, with no body and no content type', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string) => (String(input).startsWith('/_xk/') ? new Response(null, { status: 401 }) : new Response('{}', { status: 404 }))),
    )
    const onSessionExpired = vi.fn()
    try {
      const dashboard: Dashboard = { $v: 1, kind: 'dashboard', id: 'test.dashboard', widgets: [{ type: 'table', id: 'w', title: 'Photos', url: LAZY_URL } as never] }
      mounted = await mount(XitekitPage, { schema: dashboard, xk: appShared<SharedProps>(), errors: {} }, createXitekit({ onSessionExpired }), '/admin')
      await flush(10)
      expect(onSessionExpired).toHaveBeenCalledTimes(1)
      expect(onSessionExpired).toHaveBeenCalledWith(401)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
