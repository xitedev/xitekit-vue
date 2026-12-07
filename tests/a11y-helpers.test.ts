// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { XitekitPage, createXitekit, type Form, type SharedProps, type Table } from '../src/index.ts'
import FormBody from '../src/form/FormBody.vue'
import ThemeToggle from '../src/layouts/parts/ThemeToggle.vue'
import { appShared, fixture } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const guest: SharedProps = { i18n: {}, locale: 'en', user: null }
const app = appShared<SharedProps>()

let mounted: Mounted | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

function form(fields: Form['fields'], values: Record<string, unknown> = {}, extra: Partial<Form> = {}): Form {
  return { $v: 1, kind: 'form', id: 'admin.items.edit', mode: 'page', endpoint: '/_xk/form/admin.items.edit', fields, values, ...extra } as Form
}

async function render(schema: Form | Table, xk: SharedProps = guest, data?: unknown): Promise<Mounted> {
  mounted = await mount(XitekitPage, { schema, xk, errors: {}, ...(data === undefined ? {} : { data }) }, createXitekit())
  await flush()
  return mounted
}

const $ = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)

describe('skip link', () => {
  it.each([
    ['app', () => render(form([{ type: 'text', name: 'name', label: 'Name' }]), app)],
    ['guest', () => render(form([{ type: 'text', name: 'name', label: 'Name' }]))],
    ['auth', () => render(fixture<Form>('auth/valid/login.json'))],
  ])('is the first link of the %s layout and focuses the content start', async (_layout, show) => {
    await show()
    const link = $<HTMLAnchorElement>('[data-xk="skip-link"]')!
    expect(link.textContent).toBe('Skip to content')
    expect(document.querySelector('a, button')).toBe(link)
    link.click()
    // The page heading or the <main> (#xk-content), else the start mark of a page with neither.
    expect(document.activeElement?.matches('#xk-content, [data-xk="content-start"]')).toBe(true)
    expect(document.activeElement).not.toBe(document.body)
    // No hash in the URL: the click is handled in place.
    expect(window.location.hash).toBe('')
  })
})

describe('offline notice', () => {
  it('shows while the browser reports no network', async () => {
    await render(form([{ type: 'text', name: 'name', label: 'Name' }]))
    const region = $('[data-xk="offline"]')!
    expect(region.getAttribute('role')).toBe('status')
    expect(region.textContent?.trim()).toBe('')
    const online = Object.getOwnPropertyDescriptor(Navigator.prototype, 'onLine')
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false })
    try {
      window.dispatchEvent(new Event('offline'))
      await flush(2)
      expect(region.textContent?.trim()).toBe('You are offline')
    } finally {
      delete (navigator as { onLine?: boolean }).onLine
      if (online === undefined) {
        Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => true })
      }
    }
    window.dispatchEvent(new Event('online'))
    await flush(2)
    expect(region.textContent?.trim()).toBe('')
  })
})

describe('form helper strings', () => {
  it('says Hidden value to screen readers in a masked field label, and leaves Required to the input', async () => {
    await render(form([
      { type: 'text', name: 'name', label: 'Name', required: true },
      { type: 'text', name: 'token', label: 'Token', masked: true },
    ], { token: '••••' }))
    expect($('[data-xk-field="name"] [data-xk="field-spoken"]')).toBeNull()
    expect($<HTMLInputElement>('[data-xk-field="name"] input')?.required).toBe(true)
    expect($('[data-xk-field="token"] [data-xk="field-spoken"]')?.textContent).toBe(' (Hidden value)')
  })

  it('says Required in the label of a field without a native required control', async () => {
    await render(form([{ type: 'key_value', name: 'attrs', label: 'Attributes', required: true }], { attrs: {} }))
    expect($('[data-xk-field="attrs"] [data-xk="field-spoken"]')?.textContent).toBe(' (Required)')
  })

  it('counts the characters left in UTF-16 units like maxlength, textareas always and text inputs near the limit', async () => {
    await render(form(
      [
        { type: 'textarea', name: 'bio', label: 'Bio', maxLength: 10 },
        { type: 'text', name: 'code', label: 'Code', maxLength: 10 },
        { type: 'text', name: 'title', label: 'Title', maxLength: 100 },
      ],
      { bio: 'ab😀', code: 'ABCDEFGH', title: 'short' },
      // rulesClient is not read here (D84 validation is its own task): no counter from it.
      { rulesClient: { title: ['max:6'] } },
    ))
    expect($('[data-xk-field="bio"] [data-slot="hint"]')?.textContent?.trim()).toBe('Characters left: 6')
    // 2 left is within a fifth of 10.
    expect($('[data-xk-field="code"] [data-slot="hint"]')?.textContent?.trim()).toBe('Characters left: 2')
    expect($('[data-xk-field="code"] input')?.getAttribute('aria-describedby')).toContain('-hint')
    expect($('[data-xk-field="title"] [data-slot="hint"]')).toBeNull()
  })

  it('warns about Caps Lock while a password input has focus', async () => {
    await render(form([{ type: 'text', name: 'password', label: 'Password', inputType: 'password', confirmation: true }]))
    const [input, confirmation] = [...document.querySelectorAll<HTMLInputElement>('input[type="password"]')]
    const notices = () => [...document.querySelectorAll('[data-xk="caps-lock"]')].map((notice) => notice.textContent?.trim())
    expect(notices()).toEqual(['', ''])
    const key = (on: boolean) => Object.assign(new KeyboardEvent('keyup', { key: 'a', bubbles: true }), { getModifierState: (name: string) => on && name === 'CapsLock' })
    confirmation!.dispatchEvent(key(true))
    await flush(1)
    expect(notices()).toEqual(['', 'Caps Lock is on'])
    confirmation!.dispatchEvent(key(false))
    await flush(1)
    expect(notices()).toEqual(['', ''])
    input!.dispatchEvent(key(true))
    await flush(1)
    expect(notices()).toEqual(['Caps Lock is on', ''])
    input!.dispatchEvent(new FocusEvent('blur'))
    await flush(1)
    expect(notices()).toEqual(['', ''])
  })

  it('says Saving… while the form saves', async () => {
    const schema = form([{ type: 'text', name: 'name', label: 'Name' }])
    mounted = await mount(FormBody, { schema, values: {}, errors: {}, processing: true }, createXitekit())
    await flush()
    const status = $('[data-xk="form-saving"]')!
    expect(status.getAttribute('role')).toBe('status')
    expect(status.textContent).toBe('Saving…')
  })

  it('names the money amount and the phone number inputs', async () => {
    await render(form([
      { type: 'money', name: 'price', label: 'Price', currency: 'UAH' },
      { type: 'phone', name: 'phone', label: 'Phone' },
    ], { price: { amount: '12.50', currency: 'UAH' }, phone: null }))
    expect($('[data-xk-field="price"] [aria-label="Price: Amount"]')).not.toBeNull()
    expect($('[data-xk-field="phone"] input[aria-label="Phone: Phone number"]')).not.toBeNull()
  })
})

describe('theme toggle', () => {
  it('is a switch for the dark theme', async () => {
    mounted = await mount(ThemeToggle, {}, createXitekit())
    await flush()
    const toggle = $('[data-xk="theme-toggle"]')!
    expect(toggle.getAttribute('role')).toBe('switch')
    expect(toggle.getAttribute('aria-label')).toBe('Toggle theme: Dark')
  })
})
