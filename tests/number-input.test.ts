// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type Form, type SharedProps } from '../src/index.ts'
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
  it('is a text input with a decimal keyboard, showing the decimal string it got', async () => {
    mounted = await mount(XitekitPage, { schema: form(), xk: guest, errors: {} }, createXitekit())
    await flush()
    const input = mounted.root.querySelector<HTMLInputElement>('[data-xk-field="price"] input')!
    expect(input.type).toBe('text')
    expect(input.getAttribute('inputmode')).toBe('decimal')
    expect(input.getAttribute('step')).toBe('0.01')
    expect(input.value).toBe('1.5')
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
