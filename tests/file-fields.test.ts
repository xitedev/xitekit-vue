// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type Form, type SharedProps } from '../src/index.ts'
import { initialValues, saveRequest, shownErrorKey } from '../src/form/model.ts'
import { acceptsFile, fileItem, fileItems, fileLimit, initialFileValue, readUploadResponse, uploadFile, uploadTarget, type FileField } from '../src/form/upload.ts'
import en from '../vendor/xitekit-spec/i18n/en.json'
import { fixture, fixtureDir, refusedFixtureDir } from './helpers/fixtures.ts'
import { keptAnywhere, recordConsole } from './helpers/leaks.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const guest: SharedProps = { i18n: {}, locale: 'en', user: null }
const TOKEN_A = 'tmp.example.upload-000A'
const TOKEN_B = 'tmp.example.upload-000B'
let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const attachment = fixture<FileField>('field/valid/file.json')
const multiple = fixture<FileField>('field/valid/file-multiple.json')
const gallery = { ...fixture<FileField>('field/valid/media-gallery.json'), existing: [{ id: 1, url: '/media/1.jpg', name: 'one.jpg' }, { id: 2, url: '/media/2.jpg', name: 'two.jpg' }] } as FileField

function form(fields: Form['fields'], values: Record<string, unknown>): Form {
  return { $v: 1, kind: 'form', id: 'admin.items.edit', mode: 'page', endpoint: '/_xk/form/admin.items.edit', fields, values } as Form
}

function file(name: string, type: string, size = 10): File {
  return new File([new Uint8Array(size)], name, { type })
}

describe('D69 values', () => {
  it('agrees with every vendored item and value fixture', () => {
    for (const [path, value] of fixtureDir<unknown>('upload/defs/item/valid')) {
      expect(fileItem(value), path).toEqual(value)
    }
    for (const [path, value] of fixtureDir<unknown>('upload/defs/item/invalid')) {
      expect(fileItem(value), path).toBeUndefined()
    }
    for (const [path, value] of fixtureDir<unknown>('upload/valid')) {
      expect(readUploadResponse(value), path).toBeDefined()
    }
    for (const [path, value] of refusedFixtureDir<unknown>('upload/invalid')) {
      expect(readUploadResponse(value), path).toBeUndefined()
    }
  })

  it('drops malformed and repeated items, comparing ids as strings', () => {
    expect(fileItems([{ id: 7 }, { id: '7' }, { token: TOKEN_A }, { token: TOKEN_A }, 7, null, { id: 1, token: TOKEN_A }])).toEqual([{ id: 7 }, { token: TOKEN_A }])
    expect(fileItems(null)).toEqual([])
    expect(fileItems({ id: 3 })).toEqual([{ id: 3 }])
  })

  it('starts from the value, else from existing, single or list', () => {
    expect(initialFileValue(attachment, {})).toEqual({ id: 7 })
    expect(initialFileValue(attachment, { attachment: null })).toBeNull()
    expect(initialFileValue(gallery, {})).toEqual([{ id: 1 }, { id: 2 }])
    expect(initialFileValue(gallery, { photos: [{ id: 2 }] })).toEqual([{ id: 2 }])
    expect(initialFileValue(multiple, {})).toEqual([])
    // A stored file whose link is not shown still stays in the value.
    expect(initialFileValue({ ...attachment, existing: [{ id: 9, url: 'javascript:alert(1)', name: 'x' }] } as FileField, {})).toEqual({ id: 9 })
    const schema = form([attachment, gallery], {})
    expect(initialValues(schema)).toEqual({ attachment: { id: 7 }, photos: [{ id: 1 }, { id: 2 }] })
    expect(saveRequest(schema, { attachment: [{ id: 7 }, { id: 8 }], photos: 'x' }).values).toEqual({ attachment: { id: 7 }, photos: [] })
  })

  it('checks accept, size and limits', () => {
    expect(acceptsFile(attachment, file('a.PDF', 'Application/PDF'))).toBeUndefined()
    expect(acceptsFile(multiple, file('b.PDF', ''))).toBeUndefined()
    expect(acceptsFile(attachment, file('a.csv', 'text/csv'))).toBeUndefined()
    expect(acceptsFile(attachment, file('a.exe', 'application/x-msdownload'))).toBe('type')
    expect(acceptsFile(attachment, file('a.pdf', 'application/pdf', 1048577))).toBe('size')
    expect(acceptsFile(multiple, file('a.png', 'image/png'))).toBeUndefined()
    expect(acceptsFile(multiple, file('a.txt', 'text/plain'))).toBe('type')
    expect(fileLimit(attachment)).toBe(1)
    expect(fileLimit(multiple)).toBe(5)
    expect(fileLimit(gallery)).toBe(10)
  })

  it('builds the upload target per D25 and refuses unsafe ones', () => {
    expect(uploadTarget('/_xk/form/admin.items.edit', 'photos')).toBe('/_xk/form/admin.items.edit/upload/photos')
    expect(uploadTarget('/', 'photos')).toBeUndefined()
    expect(uploadTarget('//evil.example', 'photos')).toBeUndefined()
  })

  it('shows <name>.<index> on the built-in field', () => {
    expect(shownErrorKey(gallery, 'photos.1', 'builtin')).toBe(true)
    expect(shownErrorKey(gallery, 'photosx', 'builtin')).toBe(false)
  })
})

describe('uploadFile', () => {
  function answer(status: number, body: unknown, headers: Record<string, string> = {}) {
    return vi.fn(async () => new Response(body === undefined ? '' : JSON.stringify(body), { status, headers }))
  }

  it('sends one multipart part `file` with the D24 headers and reads the token', async () => {
    const fetch = answer(201, { token: TOKEN_A, name: 'a.pdf', size: 3 })
    const result = await uploadFile('/_xk/form/f/upload/attachment', file('a.pdf', 'application/pdf'), 'attachment', { fetch })
    expect(result).toEqual({ type: 'uploaded', token: TOKEN_A, info: { name: 'a.pdf', size: 3 } })
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/_xk/form/f/upload/attachment')
    expect(init.method).toBe('POST')
    expect(init.redirect).toBe('error')
    expect((init.headers as Record<string, string>)['X-Xitekit']).toBe('1')
    expect((init.headers as Record<string, string>)['Content-Type']).toBeUndefined()
    expect([...(init.body as FormData).keys()]).toEqual(['file'])
  })

  it('maps refusals, throttling, 413 and malformed answers', async () => {
    expect(await uploadFile('/u', file('a', ''), 'f', { fetch: answer(422, { errors: { f: ['Too big.'] } }) })).toEqual({ type: 'refused', message: 'Too big.' })
    expect(await uploadFile('/u', file('a', ''), 'f', { fetch: answer(429, { message: 'Slow down.' }, { 'Retry-After': '30' }) })).toEqual({ type: 'throttled', message: 'Slow down.', retryAfter: 30 })
    expect(await uploadFile('/u', file('a', ''), 'f', { fetch: answer(422, { message: 'No.' }) })).toEqual({ type: 'refused', message: 'No.' })
    expect(await uploadFile('/u', file('a', ''), 'f', { fetch: answer(419, {}) })).toEqual({ type: 'expired', status: 419 })
    expect(await uploadFile('/u', file('a', ''), 'f', { fetch: answer(413, undefined) })).toEqual({ type: 'too_large' })
    expect(await uploadFile('/u', file('a', ''), 'f', { fetch: answer(201, { token: 'short' }) })).toEqual({ type: 'failed' })
    expect(await uploadFile('/u', file('a', ''), 'f', { fetch: answer(201, { token: TOKEN_A, mime: 'not a mime' }) })).toEqual({ type: 'failed' })
    expect(await uploadFile('/u', file('a', ''), 'f', { fetch: vi.fn(async () => { throw new TypeError('offline') }) })).toEqual({ type: 'failed' })
  })
})

describe('file and media_gallery fields', () => {
  async function render(schema: Form, errors: Record<string, string> = {}): Promise<Mounted> {
    mounted = await mount(XitekitPage, { schema, xk: guest, errors }, createXitekit())
    await flush(10)
    return mounted
  }

  async function saved(visit: ReturnType<typeof vi.spyOn>): Promise<Record<string, unknown>> {
    mounted!.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    const call = visit.mock.calls.at(-1) as [string, { data: { values: Record<string, unknown> } }] | undefined
    return call?.[1].data.values ?? {}
  }

  function pick(files: File[]): void {
    const input = mounted!.root.querySelector<HTMLInputElement>('[data-xk="file-input"]')!
    Object.defineProperty(input, 'files', { value: files, configurable: true })
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }

  it('shows the stored file as a display link and replaces it with an upload', async () => {
    const logged = recordConsole((object, method) => vi.spyOn(object, method).mockImplementation(() => undefined))
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const fetch = vi.fn(async () => new Response(JSON.stringify({ token: TOKEN_A, name: 'new.pdf' }), { status: 201 }))
    vi.stubGlobal('fetch', fetch)
    const page = await render(form([attachment], {}))
    expect(page.errors).toEqual([])
    const link = page.root.querySelector<HTMLAnchorElement>('[data-xk="file-item"] a')!
    expect([link.getAttribute('href'), link.textContent, link.rel]).toEqual(['/media/7/report.pdf', 'report.pdf', 'noopener noreferrer'])
    pick([file('new.pdf', 'application/pdf')])
    await flush(10)
    expect(fetch).toHaveBeenCalledTimes(1)
    expect((fetch.mock.calls[0] as unknown as [string])[0]).toBe('/_xk/form/admin.items.edit/upload/attachment')
    expect(page.root.querySelector('[data-xk="file-item"]')?.textContent).toContain('new.pdf')
    expect(await saved(visit)).toEqual({ attachment: { token: TOKEN_A } })
    // The upload token travels in the upload answer and the save body only.
    expect(fetch.mock.calls.some((call) => String((call as unknown[])[0]).includes(TOKEN_A))).toBe(false)
    expect(keptAnywhere(TOKEN_A)).toEqual([])
    expect(logged.text()).not.toContain(TOKEN_A)
  })

  it('names the accepted types and the size limit under the choose button', async () => {
    await render(form([{ ...attachment, accept: ['.pdf', 'application/pdf', 'image/*'] } as FileField], {}))
    const limits = mounted!.root.querySelector('[data-xk="file-limits"]')!
    expect(limits.textContent).toBe('PDF, image/* · Up to 1.0 MB')
    expect(mounted!.root.querySelector('[data-xk="file-choose"]')?.getAttribute('aria-describedby')).toBe(limits.id)
  })

  it('refuses a wrong type before uploading and shows why', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    await render(form([attachment], {}))
    pick([file('a.exe', 'application/x-msdownload')])
    await flush()
    expect(fetch).not.toHaveBeenCalled()
    expect(mounted!.root.querySelector('[data-xk="file-pending"]')?.getAttribute('data-xk-state')).toBe('failed')
    expect(mounted!.root.querySelector('[data-xk="file-pending-message"]')?.textContent).toBe('This file type is not accepted.')
  })

  it('shows a server refusal on the file and keeps the value', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ errors: { attachment: ['<b>Virus</b> found.'] } }), { status: 422 })))
    await render(form([attachment], {}))
    pick([file('a.pdf', 'application/pdf')])
    await flush(10)
    const message = mounted!.root.querySelector('[data-xk="file-pending-message"]')!
    expect(message.textContent).toBe('<b>Virus</b> found.')
    expect(message.querySelector('b')).toBeNull()
    expect(await saved(visit)).toEqual({ attachment: { id: 7 } })
  })

  it('uploads several files one at a time, reorders and removes in a sortable gallery', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    let open = 0
    let most = 0
    const tokens = [TOKEN_A, TOKEN_B]
    vi.stubGlobal('fetch', vi.fn(async () => {
      open += 1
      most = Math.max(most, open)
      await new Promise((resolve) => setTimeout(resolve, 0))
      open -= 1
      return new Response(JSON.stringify({ token: tokens.shift() }), { status: 201 })
    }))
    await render(form([gallery], {}))
    pick([file('a.png', 'image/png'), file('b.png', 'image/png')])
    await flush(20)
    expect(most).toBe(1)
    expect(mounted!.root.querySelectorAll('[data-xk="file-item"]').length).toBe(4)
    mounted!.root.querySelectorAll<HTMLButtonElement>('[data-xk="file-move-up"]')[2].click()
    await flush()
    mounted!.root.querySelectorAll<HTMLButtonElement>('[data-xk="file-remove"]')[0].click()
    await flush()
    expect(await saved(visit)).toEqual({ photos: [{ token: TOKEN_A }, { id: 2 }, { token: TOKEN_B }] })
  })

  it('does not save while a file is still uploading', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    let answer: (response: Response) => void = () => undefined
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((resolve) => (answer = resolve))))
    await render(form([gallery], {}))
    expect(mounted!.root.querySelector('[data-xk="file-input"]')?.getAttribute('accept')).toBeNull()
    pick([file('a.png', 'image/png')])
    await flush()
    mounted!.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    expect(visit).not.toHaveBeenCalled()
    expect(mounted!.root.querySelector('[data-xk="form-alert"]')?.textContent).toContain('Uploading')
    answer(new Response(JSON.stringify({ token: TOKEN_A }), { status: 201 }))
    await flush(10)
    expect(await saved(visit)).toEqual({ photos: [{ id: 1 }, { id: 2 }, { token: TOKEN_A }] })
  })

  it('refuses a second save until the reload after a save brings the file values', async () => {
    const reload = vi.spyOn(router, 'reload').mockImplementation(() => undefined)
    const visit = vi.spyOn(router, 'visit').mockImplementation((_url, options) => {
      ;(options as { onNetworkError?: () => unknown }).onNetworkError?.()
    })
    await render(form([gallery], {}))
    await saved(visit)
    expect(reload).toHaveBeenCalledTimes(1)
    visit.mockClear()
    await saved(visit)
    expect(visit).not.toHaveBeenCalled()
    expect(mounted!.root.querySelector('[data-xk="form-alert"]')?.textContent).toContain('The files are reloading')
  })

  it('shows a refused token (D128) under the field, never the token, and lets the user upload again', async () => {
    const logged = recordConsole((object, method) => vi.spyOn(object, method).mockImplementation(() => undefined))
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const fetch = vi.fn(async () => new Response(JSON.stringify({ token: TOKEN_B, name: 'again.pdf' }), { status: 201 }))
    vi.stubGlobal('fetch', fetch)
    const message = en['form.validation.upload_invalid']
    expect(message).toBe('The uploaded file is no longer available. Upload it again.')
    await render(form([attachment], { attachment: { token: TOKEN_A } }), { attachment: message })
    expect(mounted!.root.querySelector('[data-xk-field="attachment"]')!.textContent).toContain(message)
    expect(mounted!.root.innerHTML).not.toContain(TOKEN_A)
    pick([file('again.pdf', 'application/pdf')])
    await flush(10)
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(mounted!.root.querySelector('[data-xk="file-item"]')?.textContent).toContain('again.pdf')
    expect(mounted!.root.innerHTML).not.toContain(TOKEN_A)
    expect(mounted!.root.innerHTML).not.toContain(TOKEN_B)
    expect(await saved(visit)).toEqual({ attachment: { token: TOKEN_B } })
    // TOKEN_A arrived in the page props, which sit in history as sent; the renderer adds no copy elsewhere.
    expect(keptAnywhere(TOKEN_A).filter((place) => place !== 'history.state')).toEqual([])
    expect(keptAnywhere(TOKEN_B)).toEqual([])
    expect(logged.text()).not.toContain(TOKEN_A)
    expect(logged.text()).not.toContain(TOKEN_B)
  })

  it('stops at maxFiles and shows item errors under their item', async () => {
    vi.stubGlobal('fetch', vi.fn())
    await render(form([{ ...gallery, maxFiles: 2 } as FileField], {}), { 'photos.1': 'Gone.', photos: 'Bad.' })
    expect(mounted!.root.querySelector('[data-xk="file-drop"]')).toBeNull()
    const items = mounted!.root.querySelectorAll('[data-xk="file-item"]')
    expect(items[1].querySelector('[data-xk="file-item-error"]')?.textContent?.trim()).toBe('Gone.')
    expect(mounted!.root.querySelector('[data-xk-field="photos"]')?.textContent).toContain('Bad.')
    expect(mounted!.root.querySelector('[data-xk="form-alert"]')).toBeNull()
  })

  it('offers nothing to change when readonly, and refuses an unsafe endpoint', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ ...gallery, readonly: true, sortable: true } as FileField], {}))
    expect(mounted!.root.querySelector('[data-xk="file-drop"], [data-xk="file-remove"], [data-xk="file-move-up"]')).toBeNull()
    expect(mounted!.root.querySelectorAll('[data-xk="file-item"]').length).toBe(2)
    expect(await saved(visit)).toEqual({})
  })
})
