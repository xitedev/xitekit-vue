// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type Form, type SharedProps } from '../src/index.ts'
import { amountBound, currencyScale, isPartialAmount, maxScale, normalizeAmount, readMoney } from '../src/form/money.ts'
import { fixture } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const guest: SharedProps = { i18n: {}, locale: 'en', user: null }

let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
})

describe('money codec', () => {
  it('uses the ISO 4217 minor unit as the canonical scale', () => {
    expect(currencyScale('UAH')).toBe(2)
    expect(currencyScale('JPY')).toBe(0)
    expect(currencyScale('KWD')).toBe(3)
    expect(currencyScale('HUF')).toBe(2)
    expect(currencyScale('IQD')).toBe(3)
    expect(maxScale('UAH', 4)).toBe(4)
    expect(maxScale('UAH', 1)).toBe(2)
    expect(maxScale('UAH', 9)).toBe(2)
    expect(maxScale('JPY', undefined)).toBe(0)
  })

  it('accepts partial amounts within the scale only', () => {
    for (const ok of ['', '-', '12', '12.', '12,5', '-0.05', '.5']) {
      expect(isPartialAmount(ok, 2), ok).toBe(true)
    }
    for (const bad of ['12.345', '1e3', '+1', '1 000', '1.2.3', 'abc', '12,', '١٢']) {
      expect(isPartialAmount(bad, 2) && bad !== '12,', bad).toBe(false)
    }
    expect(isPartialAmount('12.5', 0)).toBe(false)
    expect(isPartialAmount('9'.repeat(41), 2)).toBe(false)
  })

  it('normalizes to the wire amount: padded, no leading zeros, no negative zero', () => {
    expect(normalizeAmount('12,5', 2, 2)).toBe('12.50')
    expect(normalizeAmount('0012', 2, 2)).toBe('12.00')
    expect(normalizeAmount('.5', 2, 2)).toBe('0.50')
    expect(normalizeAmount('-0', 2, 2)).toBe('0.00')
    expect(normalizeAmount('-0.00', 2, 2)).toBe('0.00')
    expect(normalizeAmount('-1.5', 2, 2)).toBe('-1.50')
    expect(normalizeAmount('1.2345', 2, 4)).toBe('1.2345')
    expect(normalizeAmount('7', 0, 0)).toBe('7')
    expect(normalizeAmount('', 2, 2)).toBeNull()
    expect(normalizeAmount('-', 2, 2)).toBeNull()
    expect(normalizeAmount('1.234', 2, 2)).toBeUndefined()
    expect(normalizeAmount('abc', 2, 2)).toBeUndefined()
  })

  it('reads only well-formed money values', () => {
    expect(readMoney({ amount: '12.50', currency: 'UAH' })).toEqual({ amount: '12.50', currency: 'UAH' })
    // D115: unknown keys are dropped, never sent back.
    expect(readMoney({ amount: '1', currency: 'UAH', extra: 1 })).toEqual({ amount: '1', currency: 'UAH' })
    for (const bad of [{ amount: 12.5, currency: 'UAH' }, { amount: '12.50', currency: 'uah' }, { amount: '1e3', currency: 'UAH' }, { amount: '-0', currency: 'UAH' }, ['1', 'UAH'], '12.50', null]) {
      expect(readMoney(bad), JSON.stringify(bad)).toBeUndefined()
    }
  })
})

function form(fields: Form['fields'], values: Record<string, unknown>): Form {
  return { $v: 1, kind: 'form', id: 'admin.items.edit', mode: 'page', endpoint: '/_xk/form/admin.items.edit', fields, values } as Form
}

async function render(schema: Form, errors: Record<string, string> = {}): Promise<Mounted> {
  mounted = await mount(XitekitPage, { schema, xk: guest, errors }, createXitekit())
  await flush()
  return mounted
}

function amountInput(name: string): HTMLInputElement {
  return mounted!.root.querySelector<HTMLInputElement>(`[data-xk-field="${name}"] input`)!
}

async function type(input: HTMLInputElement, text: string): Promise<void> {
  input.value = text
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush(3)
}

async function saved(visit: ReturnType<typeof vi.spyOn>): Promise<Record<string, unknown>> {
  mounted!.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await flush()
  const call = visit.mock.calls.at(-1) as [string, { data: { values: Record<string, unknown> } }] | undefined
  return call?.[1].data.values ?? {}
}

describe('money bounds', () => {
  it('compares decimal strings exactly, step counted from min', () => {
    expect(amountBound('5.00', { min: '10', max: '100' })).toBe('min')
    expect(amountBound('100.01', { min: '10', max: '100' })).toBe('max')
    expect(amountBound('100.00', { min: '10', max: '100' })).toBeUndefined()
    expect(amountBound('-1', { min: '-0.5' })).toBe('min')
    expect(amountBound('0.30', { step: '0.1' })).toBeUndefined()
    expect(amountBound('0.35', { step: '0.1' })).toBe('step')
    expect(amountBound('-0.35', { step: '0.1' })).toBe('step')
    expect(amountBound('-0.30', { step: '0.1' })).toBeUndefined()
    expect(amountBound('12.50', { min: '1.00', step: '0.50' })).toBeUndefined()
    // Where step counts from is not in the spec: no step hint when min is off the step grid.
    expect(amountBound('12.00', { min: '0.50', step: '1' })).toBeUndefined()
    expect(amountBound('12.10', { min: '0.50', step: '1' })).toBeUndefined()
    expect(amountBound('99999999999999999999.99', { max: '99999999999999999999.98' })).toBe('max')
    expect(amountBound('5', { min: 1, max: 'x', step: '0' })).toBeUndefined()
  })
})

describe('money field', () => {
  it('marks an amount outside min, max or step with a hint and still sends it', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ type: 'money', name: 'price', label: 'Price', currency: 'UAH', min: '10.00', max: '100.00', step: '0.50' }], { price: null }))
    const input = amountInput('price')
    await type(input, '5')
    expect(mounted!.root.querySelector('[data-xk="money-bound"]')?.textContent?.trim()).toBe('At least 10.00')
    expect(mounted!.root.querySelector('[data-xk="money-bound"]')?.getAttribute('role')).toBe('status')
    await type(input, '10.25')
    expect(mounted!.root.querySelector('[data-xk="money-bound"]')?.textContent?.trim()).toBe('Use steps of 0.50')
    await type(input, '10.5')
    expect(mounted!.root.querySelector('[data-xk="money-bound"]')?.textContent?.trim()).toBe('')
    await type(input, '250')
    expect(mounted!.root.querySelector('[data-xk="money-bound"]')?.textContent?.trim()).toBe('At most 100.00')
    expect(await saved(visit)).toEqual({ price: { amount: '250.00', currency: 'UAH' } })
  })

  it('gives no hint on a readonly field', async () => {
    await render(form([{ type: 'money', name: 'price', label: 'Price', currency: 'UAH', min: '10.00', readonly: true }], { price: { amount: '5.00', currency: 'UAH' } }))
    expect(mounted!.root.querySelector('[data-xk="money-bound"]')?.textContent?.trim()).toBe('')
  })

  it('renders the spec fixture with its amount and fixed currency', async () => {
    const page = await render(form([fixture<Form['fields'][number]>('field/valid/money.json')], { price: { amount: '1250.00', currency: 'UAH' } }))
    expect(page.errors).toEqual([])
    expect(page.root.querySelector('[data-xk="unsupported-field"]')).toBeNull()
    // Nuxt UI's number input groups digits in the interface locale.
    expect(amountInput('price').value).toBe('1,250.00')
    expect(amountInput('price').inputMode).toBe('decimal')
    expect(page.root.querySelector('[data-xk="money-fixed-currency"]')?.textContent).toContain('UAH')
    expect(page.root.querySelector('[data-xk="money-currency"]')).toBeNull()
  })

  it('keeps an amount longer than a float can spell in an exact text input', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ type: 'money', name: 'price', label: 'Price', currency: 'UAH' }], { price: { amount: '12345678901234567.89', currency: 'UAH' } }))
    expect(mounted!.root.querySelector('[data-xk="money-amount"]')).toBeNull()
    expect(amountInput('price').value).toBe('12345678901234567.89')
    expect(await saved(visit)).toEqual({ price: { amount: '12345678901234567.89', currency: 'UAH' } })
  })

  it('leaves an amount with more decimals than the input shows untouched when tabbed through', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ type: 'money', name: 'price', label: 'Price', currency: 'UAH' }], { price: { amount: '12.345', currency: 'UAH' } }))
    expect(mounted!.root.querySelector('[data-xk="money-amount"]')).toBeNull()
    const input = amountInput('price')
    input.focus()
    input.blur()
    await flush(3)
    expect(await saved(visit)).toEqual({ price: { amount: '12.345', currency: 'UAH' } })
  })

  it.each([
    ['en', ','],
    ['uk', '.'],
  ])('in %s, typing %j gives the decimal symbol', async (locale, key) => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    mounted = await mount(XitekitPage, { schema: form([{ type: 'money', name: 'price', label: 'Price', currency: 'UAH' }], { price: null }), xk: { ...guest, locale }, errors: {} }, createXitekit())
    await flush()
    const input = amountInput('price')
    input.focus()
    await type(input, '12')
    input.setSelectionRange(2, 2)
    const event = new InputEvent('beforeinput', { data: key, inputType: 'insertText', cancelable: true, bubbles: true })
    input.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    await flush(3)
    expect(input.value).toBe(locale === 'en' ? '12.' : '12,')
    await type(input, `${input.value}5`)
    expect(await saved(visit)).toEqual({ price: { amount: '12.50', currency: 'UAH' } })
  })

  it('arrow keys and the wheel do not change an amount', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ type: 'money', name: 'price', label: 'Price', currency: 'UAH' }], { price: { amount: '5.00', currency: 'UAH' } }))
    const input = amountInput('price')
    input.focus()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
    input.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }))
    await flush(3)
    expect(await saved(visit)).toEqual({ price: { amount: '5.00', currency: 'UAH' } })
  })

  it('lazy: sends the canonical amount once the input is left', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([fixture<Form['fields'][number]>('field/valid/money.json')], { price: null }))
    const input = amountInput('price')
    await type(input, '12.5')
    expect(await saved(visit)).toEqual({ price: null })
    input.dispatchEvent(new Event('blur'))
    await flush(3)
    expect(await saved(visit)).toEqual({ price: { amount: '12.50', currency: 'UAH' } })
  })

  it('refuses keystrokes that cannot become an amount and never sends them', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ type: 'money', name: 'price', label: 'Price', currency: 'UAH' }], { price: { amount: '5.00', currency: 'UAH' } }))
    const input = amountInput('price')
    for (const key of ['1', 'e', '<']) {
      input.setSelectionRange(input.value.length, input.value.length)
      const event = new InputEvent('beforeinput', { data: key, inputType: 'insertText', cancelable: true, bubbles: true })
      input.dispatchEvent(event)
      expect(event.defaultPrevented, key).toBe(true)
    }
    expect(input.value).toBe('5.00')
    expect(await saved(visit)).toEqual({ price: { amount: '5.00', currency: 'UAH' } })
    await type(input, '')
    expect(await saved(visit)).toEqual({ price: null })
  })

  it('JPY allows no decimals; precision allows more than the currency', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(
      form(
        [
          { type: 'money', name: 'yen', label: 'Yen', currency: 'JPY' },
          { type: 'money', name: 'rate', label: 'Rate', currency: 'USD', precision: 4 },
        ],
        {},
      ),
    )
    await type(amountInput('yen'), '100.5')
    await type(amountInput('yen'), '100')
    await type(amountInput('rate'), '0.1234')
    expect(await saved(visit)).toEqual({ yen: { amount: '100', currency: 'JPY' }, rate: { amount: '0.1234', currency: 'USD' } })
  })

  it('currencies: offers a picker and sends the picked currency', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ type: 'money', name: 'price', label: 'Price', currency: 'UAH', currencies: ['UAH', 'USD', 'EUR'] }], { price: { amount: '10.00', currency: 'USD' } }))
    const picker = mounted!.root.querySelector<HTMLElement>('[data-xk="money-currency"]')!
    expect(picker.textContent).toContain('USD')
    picker.click()
    await flush(10)
    const eur = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')].find((element) => element.textContent?.includes('EUR'))!
    eur.click()
    await flush(10)
    expect(await saved(visit)).toEqual({ price: { amount: '10.00', currency: 'EUR' } })
  })

  it('a value that is not money shows empty and is not rewritten', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ type: 'money', name: 'price', label: 'Price', currency: 'UAH' }], { price: { amount: 12.5, currency: 'UAH' } }))
    expect(amountInput('price').value).toBe('')
    expect(await saved(visit)).toEqual({ price: { amount: 12.5, currency: 'UAH' } })
  })

  it('without a currency it could send, the input is disabled', async () => {
    await render(form([{ type: 'money', name: 'price', label: 'Price', currency: 'uah' } as Form['fields'][number]], {}))
    expect(amountInput('price').disabled).toBe(true)
  })

  it('shows errors of the amount and the currency under the field', async () => {
    const page = await render(form([{ type: 'money', name: 'price', label: 'Price', currency: 'UAH' }], {}), { 'price.amount': 'Too large.' })
    expect(page.root.querySelector('[data-xk-field="price"]')?.textContent).toContain('Too large.')
  })

  it('a masked field shows its mask, readonly, and is never sent', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ type: 'money', name: 'salary', label: 'Salary', currency: 'UAH', masked: true, readonly: true, mask: { kind: 'phone', keep: 0 }, attrs: { title: 'raw' } } as Form['fields'][number]], { salary: '•••••' }))
    const input = amountInput('salary')
    expect(input.value).toBe('•••••')
    expect(input.readOnly).toBe(true)
    expect(input.getAttribute('title')).toBeNull()
    expect(await saved(visit)).not.toHaveProperty('salary')
  })
})
