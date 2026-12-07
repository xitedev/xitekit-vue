// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, defaultRegistry, type Form, type SharedProps } from '../src/index.ts'
import { fixture } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const guest: SharedProps = { i18n: {}, locale: 'en', user: null }

let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
})

function form(fields: Form['fields'], values: Record<string, unknown>): Form {
  return { $v: 1, kind: 'form', id: 'admin.items.edit', mode: 'page', endpoint: '/_xk/form/admin.items.edit', fields, values } as Form
}

const PHONE = fixture<Form['fields'][number]>('field/valid/phone.json')

async function render(schema: Form, errors: Record<string, string> = {}): Promise<Mounted> {
  mounted = await mount(XitekitPage, { schema, xk: guest, errors }, createXitekit())
  await flush()
  return mounted
}

function input(name = 'phone'): HTMLInputElement {
  return mounted!.root.querySelector<HTMLInputElement>(`[data-xk-field="${name}"] input[type="tel"], [data-xk-field="${name}"] input[data-xk-masked]`)!
}

async function type(text: string, name = 'phone'): Promise<void> {
  const element = input(name)
  element.value = text
  element.dispatchEvent(new Event('input', { bubbles: true }))
  await flush(3)
}

async function leave(name = 'phone'): Promise<void> {
  input(name).dispatchEvent(new Event('blur'))
  input(name).dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
  await flush(3)
}

async function saved(visit: ReturnType<typeof vi.spyOn>): Promise<Record<string, unknown>> {
  mounted!.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await flush()
  const call = visit.mock.calls.at(-1) as [string, { data: { values: Record<string, unknown> } }] | undefined
  return call?.[1].data.values ?? {}
}

describe('phone field', () => {
  it('is registered by default', () => {
    expect(Object.keys(defaultRegistry.fields)).toContain('phone')
  })

  it('renders the spec fixture: the picker shows the calling code, the number goes without it', async () => {
    const page = await render(form([PHONE], { phone: fixture('phone/valid/ua.json') }))
    expect(page.errors).toEqual([])
    expect(page.root.querySelector('[data-xk="unsupported-field"]')).toBeNull()
    expect(input().value).toBe('50 123 4567')
    expect(input().type).toBe('tel')
    expect(page.root.querySelector('[data-xk="phone-valid"]')).not.toBeNull()
    const picker = page.root.querySelector<HTMLElement>('[data-xk="phone-country"]')!
    expect(picker.textContent).toContain('Ukraine (+380)')
  })

  it('typed back without the calling code, the shown number is the same number', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([PHONE], { phone: null }))
    await type('50 123 4567')
    expect(await saved(visit)).toEqual({ phone: { number: '+380501234567', country: 'UA' } })
  })

  it('a fixed region shows its calling code in the group and the number without it', async () => {
    await render(form([{ type: 'phone', name: 'phone', label: 'Phone', country: 'UA' } as Form['fields'][number]], { phone: { number: '+380501234567', country: 'UA' } }))
    expect(mounted!.root.querySelector('[data-xk="phone-prefix"]')?.textContent).toContain('+380')
    expect(input().value).toBe('50 123 4567')
  })

  it('a fixed region shows no prefix next to a number of another calling code', async () => {
    await render(form([{ type: 'phone', name: 'phone', label: 'Phone', country: 'UA' } as Form['fields'][number]], { phone: { number: '+12025550143', country: 'US' } }))
    expect(mounted!.root.querySelector('[data-xk="phone-prefix"]')).toBeNull()
    expect(input().value).toBe('+1 202 555 0143')
  })

  it('national input uses the default region; the value carries the region of the number', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([PHONE], { phone: null }))
    await type('050 123 4567')
    expect(await saved(visit)).toEqual({ phone: { number: '+380501234567', country: 'UA' } })
    await type('+1 202-555-0143')
    expect(await saved(visit)).toEqual({ phone: { number: '+12025550143', country: 'US' } })
  })

  it('the picked country is the default region for national input', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([PHONE], { phone: null }))
    mounted!.root.querySelector<HTMLElement>('[data-xk="phone-country"]')!.click()
    await flush(10)
    ;[...document.body.querySelectorAll<HTMLElement>('[role="option"]')].find((element) => element.textContent?.includes('United States'))!.click()
    await flush(10)
    await type('(202) 555-0143')
    expect(await saved(visit)).toEqual({ phone: { number: '+12025550143', country: 'US' } })
  })

  it('invalid and non-geographic numbers send null and say so once the input is left', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([PHONE], { phone: fixture('phone/valid/ua.json') }))
    for (const text of ['+380 50 123', '+800 1234 5678', 'not a phone']) {
      await type(text)
      expect(mounted!.root.querySelector('[data-xk="phone-invalid"]'), text).toBeNull()
      expect(await saved(visit), text).toEqual({ phone: null })
      await leave()
      expect(mounted!.root.querySelector('[data-xk="phone-invalid"]')?.textContent, text).toContain('Enter a valid phone number')
      expect(input().value, text).toBe(text)
    }
    await type('')
    expect(await saved(visit)).toEqual({ phone: null })
  })

  it('a stored value that is not a valid phone shows empty and is not rewritten', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([PHONE], { phone: fixture('phone/invalid/national.json') }))
    expect(input().value).toBe('')
    expect(await saved(visit)).toEqual({ phone: fixture('phone/invalid/national.json') })
  })

  it('without countries there is no picker; the field country is the default region', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ type: 'phone', name: 'tel', label: 'Tel', country: 'GB' }], {}))
    expect(mounted!.root.querySelector('[data-xk="phone-country"]')).toBeNull()
    await type('020 7946 0018', 'tel')
    expect(await saved(visit)).toEqual({ tel: { number: '+442079460018', country: 'GB' } })
  })

  it('shows server errors of the number under the field and binds only allowlisted attrs', async () => {
    const page = await render(form([{ ...PHONE, attrs: { onfocus: 'alert(1)' } } as Form['fields'][number]], {}), { 'phone.number': 'Already taken.' })
    expect(page.root.querySelector('[data-xk-field="phone"]')?.textContent).toContain('Already taken.')
    expect(input().getAttribute('onfocus')).toBeNull()
  })

  it('a masked field (spec fixture) shows its mask, readonly, and is never sent', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([fixture<Form['fields'][number]>('field/valid/phone-masked.json')], { phone: '•••• •• 4567' }))
    expect(input().value).toBe('•••• •• 4567')
    expect(input().readOnly).toBe(true)
    expect(await saved(visit)).not.toHaveProperty('phone')
  })
})

describe('non-geographic numbers (D114)', () => {
  const NON_GEO = fixture<Form['fields'][number]>('field/valid/phone-non-geographic.json')
  const FIXED = { type: 'phone', name: 'phone', label: 'Phone', country: 'UA', nonGeographic: true } as Form['fields'][number]

  it('renders the spec form fixture: international form, no calling-code prefix', async () => {
    // The fixture is a modal form; render its fields and values as a page form.
    const schema = { ...fixture<Form>('form/valid/phone-non-geographic-value.json'), mode: 'page' } as Form
    const page = await render(schema)
    expect(page.errors).toEqual([])
    expect(input().value).toBe('+800 1234 5678')
    expect(page.root.querySelector('[data-xk="phone-valid"]')).not.toBeNull()
    expect(page.root.querySelector('[data-xk="phone-prefix"]')).toBeNull()
  })

  it('shows nothing of a country: null value on a field without the option, and does not rewrite it', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const schema = { ...fixture<Form>('form/invalid/phone-non-geographic-value-without-option.json'), mode: 'page' } as Form
    await render(schema)
    expect(input().value).toBe('')
    expect((await saved(visit)).phone).toEqual({ number: '+80012345678', country: null })
  })

  it('a fixed region shows no prefix next to a non-geographic number', async () => {
    await render(form([FIXED], { phone: { number: '+80012345678', country: null } }))
    expect(mounted!.root.querySelector('[data-xk="phone-prefix"]')).toBeNull()
    expect(input().value).toBe('+800 1234 5678')
  })

  it('typed non-geographic numbers send country: null; national input keeps its region', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([NON_GEO], { phone: null }))
    await type('00 800 1234 5678')
    expect(await saved(visit)).toEqual({ phone: { number: '+80012345678', country: null } })
    await leave()
    expect(input().value).toBe('+800 1234 5678')
    expect(mounted!.root.querySelector('[data-xk="phone-invalid"]')).toBeNull()
    await type('050 123 4567')
    expect(await saved(visit)).toEqual({ phone: { number: '+380501234567', country: 'UA' } })
    await type('+870 12345678')
    expect(await saved(visit)).toEqual({ phone: null })
  })

  it('only a strict true opts in', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ ...PHONE, nonGeographic: 'true' } as unknown as Form['fields'][number]], { phone: null }))
    await type('+800 1234 5678')
    expect(await saved(visit)).toEqual({ phone: null })
  })

  it('ignores the option on auth and profile forms (phone accounts need a region)', async () => {
    await render(fixture<Form>('auth/invalid/login-phone-non-geographic.json'))
    await type('+800 1234 5678')
    await leave()
    expect(mounted!.root.querySelector('[data-xk="phone-invalid"]')).not.toBeNull()
  })

  it('ignores the option on profile forms too, and shows no stored null-country value there', async () => {
    const schema = fixture<Form>('auth/invalid/profile-edit-phone-non-geographic.json')
    const field = schema.fields.find((item) => item.type === 'phone')!
    await render({ ...schema, values: { ...schema.values, [field.name]: { number: '+80012345678', country: null } } } as Form)
    expect(input(field.name).value).toBe('')
    await type('+800 1234 5678', field.name)
    await leave(field.name)
    expect(mounted!.root.querySelector('[data-xk="phone-invalid"]')).not.toBeNull()
  })

  it('with a picker: keeps the picked region, re-commits country: null, autocompletes tel', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([NON_GEO], { phone: { number: '+80012345678', country: null } }))
    expect(input().value).toBe('+800 1234 5678')
    expect(input().getAttribute('autocomplete')).toBe('tel')
    const group = mounted!.root.querySelector<HTMLElement>('[data-xk-phone="phone"]')!
    expect(group.dataset.xkRegion).toBe('UA')
    await leave()
    expect(group.dataset.xkRegion).toBe('UA')
    mounted!.root.querySelector<HTMLElement>('[data-xk="phone-country"]')!.click()
    await flush(10)
    ;[...document.body.querySelectorAll<HTMLElement>('[role="option"]')].find((element) => element.textContent?.includes('United States'))!.click()
    await flush(10)
    expect(await saved(visit)).toEqual({ phone: { number: '+80012345678', country: null } })
    await type('50 123 4567')
    expect(input().getAttribute('autocomplete')).toBe('tel-national')
  })

  it('stops showing a null-country value once the option is dropped (resolve patch)', async () => {
    const { defineComponent, h, shallowRef } = await import('vue')
    const PhoneField = (await import('../src/form/fields/PhoneField.vue')).default
    const field = shallowRef({ ...FIXED })
    const values = { phone: { number: '+80012345678', country: null } }
    const host = defineComponent({
      render: () => h(PhoneField as never, { field: field.value, values, label: 'Phone', errors: {}, form: form([field.value], values) }),
    })
    mounted = await mount(host)
    await flush()
    expect(input().value).toBe('+800 1234 5678')
    field.value = { ...FIXED, nonGeographic: false } as Form['fields'][number]
    await flush()
    expect(input().value).toBe('')
  })
})

