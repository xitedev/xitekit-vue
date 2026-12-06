// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type Form, type SharedProps } from '../src/index.ts'
import { displayNumber, exactNumberText, localeNumberText, typedFractionDigits } from '../src/form/numberInput.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const guest: SharedProps = { i18n: {}, locale: 'en', user: null }

let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
})

function form(): Form {
  return {
    $v: 1,
    kind: 'form',
    id: 'admin.items.edit',
    mode: 'page',
    endpoint: '/_xk/form/admin.items.edit',
    fields: [{ type: 'text', name: 'price', label: 'Price', inputType: 'number', min: '0.01', step: '0.01' }],
    values: { price: '1.5' },
  } as unknown as Form
}

async function typeAndSave(text: string): Promise<unknown> {
  const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
  mounted = await mount(XitekitPage, { schema: form(), xk: guest, errors: {} }, createXitekit())
  await flush()
  const input = mounted.root.querySelector<HTMLInputElement>('[data-xk-field="price"] input')!
  input.value = text
  input.dispatchEvent(new Event('input'))
  await flush()
  mounted.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await flush()
  const call = visit.mock.calls.at(-1) as [string, { data: { values: Record<string, unknown> } }]
  return call[1].data.values.price
}

describe('number inputs (D68)', () => {
  it('is a Nuxt UI number input with a decimal keyboard and steppers, showing the value it got', async () => {
    mounted = await mount(XitekitPage, { schema: form(), xk: guest, errors: {} }, createXitekit())
    await flush()
    const input = mounted.root.querySelector<HTMLInputElement>('[data-xk-field="price"] input')!
    expect(input.type).toBe('text')
    expect(input.getAttribute('role')).toBe('spinbutton')
    expect(input.getAttribute('inputmode')).toBe('decimal')
    expect(input.value).toBe('1.5')
    expect(mounted.root.querySelectorAll('[data-xk-field="price"] button').length).toBe(2)
  })

  it('keeps every typed digit when the input is left, then shows a long value as text', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    mounted = await mount(XitekitPage, { schema: form(), xk: guest, errors: {} }, createXitekit())
    await flush()
    const input = mounted.root.querySelector<HTMLInputElement>('[data-xk-field="price"] input')!
    input.focus()
    input.value = '9007199254740993'
    input.dispatchEvent(new Event('input'))
    await flush()
    // Still the number input while focused: never swapped under the user's fingers.
    expect(mounted.root.querySelector('[data-xk-field="price"] input')).toBe(input)
    input.blur()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await flush()
    // The float input could only show ...992: the exact text input takes over.
    const shown = mounted.root.querySelector<HTMLInputElement>('[data-xk-field="price"] input')!
    expect(shown.getAttribute('role')).toBeNull()
    expect(shown.value).toBe('9007199254740993')
    mounted.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    const call = visit.mock.calls.at(-1) as [string, { data: { values: Record<string, unknown> } }]
    expect(call[1].data.values.price).toBe('9007199254740993')
  })

  it.each([
    ['3.75', '3.75'],
    ['1.50', '1.5'],
    ['42', 42],
    ['9007199254740993', '9007199254740993'],
    ['', null],
  ])('sends %j as %j', async (text, sent) => {
    expect(await typeAndSave(text)).toEqual(sent)
  })
})

describe('number input bridge', () => {
  it('shows a float only when it spells the wire value back', () => {
    expect(displayNumber('1.50')).toBe(1.5)
    expect(displayNumber(42)).toBe(42)
    expect(displayNumber(null)).toBeNull()
    expect(displayNumber('')).toBeNull()
    expect(displayNumber('9007199254740993')).toBeUndefined()
    expect(displayNumber('0.12345678901234567')).toBeUndefined()
    expect(displayNumber('12abc')).toBeUndefined()
  })

  it('reads text typed in the locale exactly', () => {
    expect(localeNumberText('1,249.50', 'en')).toBe('1249.5')
    expect(localeNumberText('1\u00A0249,5', 'uk')).toBe('1249.5')
    expect(localeNumberText('1.5', 'uk')).toBeUndefined()
    expect(localeNumberText('\u22125', 'en')).toBe('-5')
    expect(localeNumberText('5e3', 'en')).toBeUndefined()
  })

  it('sends the typed digits when they mean the settled float, else the float', () => {
    expect(exactNumberText(9007199254740992, '9007199254740993', 'en')).toBe('9007199254740993')
    expect(exactNumberText(1.6, '1.5', 'en')).toBe('1.6')
    expect(exactNumberText(0.3, '0.30', 'en')).toBe('0.3')
    expect(exactNumberText(null, '', 'en')).toBeNull()
    expect(typedFractionDigits('1\u00A0249,505', 'uk')).toBe(3)
  })
})
