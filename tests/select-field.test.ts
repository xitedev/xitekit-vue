// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, defaultRegistry, type Form, type SharedProps } from '../src/index.ts'
import { selectItems, selectKey, selectKeys, selectOptions, selectValue, selectValues } from '../src/form/select.ts'
import { fixture } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const guest: SharedProps = { i18n: {}, locale: 'en', user: null }

let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
})

const OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 1, label: 'One' },
  { value: '1', label: 'One (text)' },
  { value: true, label: 'Yes' },
  { value: 'gone', label: 'Gone', disabled: true, description: 'No longer offered' },
]

describe('select value codec', () => {
  it('keys options by position, so 1, "1" and true stay distinct', () => {
    expect(selectItems(OPTIONS).map((item) => item.value)).toEqual(['0', '1', '2', '3', '4'])
    expect(selectKey(OPTIONS, 1)).toBe('1')
    expect(selectKey(OPTIONS, '1')).toBe('2')
    expect(selectKey(OPTIONS, true)).toBe('3')
    expect(selectKey(OPTIONS, 'true')).toBeUndefined()
    expect(selectKey(OPTIONS, null)).toBeUndefined()
  })

  it('gives back the option value with its JSON type', () => {
    expect(selectValue(OPTIONS, '1')).toBe(1)
    expect(selectValue(OPTIONS, '2')).toBe('1')
    expect(selectValue(OPTIONS, '3')).toBe(true)
    for (const key of [undefined, null, '', '5', '-1', '01', '1e0', 1, ' 1', '__proto__', 'constructor']) {
      expect(selectValue(OPTIONS, key), String(key)).toBeNull()
    }
  })

  it('reads and writes lists in option order', () => {
    expect(selectKeys(OPTIONS, [true, 'draft', 'unknown'])).toEqual(['0', '3'])
    expect(selectKeys(OPTIONS, 'draft')).toEqual([])
    expect(selectValues(OPTIONS, ['3', '0', '9', 'x'])).toEqual(['draft', true])
    expect(selectValues(OPTIONS, undefined)).toEqual([])
  })

  it('keeps well-formed options only', () => {
    expect(selectOptions([{ value: 'a', label: 'A' }, { value: 1.5, label: 'x' }, { value: 'b' }, { label: 'c' }, null, 'x', { value: 2 ** 53, label: 'big' }])).toEqual([
      { value: 'a', label: 'A' },
    ])
    expect(selectOptions('x')).toEqual([])
    expect(selectItems([OPTIONS[4]!])).toEqual([{ value: '0', label: 'Gone', description: 'No longer offered', disabled: true }])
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

function trigger(name: string): HTMLElement {
  return mounted!.root.querySelector<HTMLElement>(`[data-xk-field="${name}"] button`)!
}

async function open(name: string): Promise<HTMLElement[]> {
  trigger(name).click()
  await flush(10)
  return [...document.body.querySelectorAll<HTMLElement>('[role="option"]')]
}

async function pick(name: string, label: string): Promise<void> {
  const option = (await open(name)).find((element) => element.textContent?.includes(label))
  expect(option, label).toBeDefined()
  option!.click()
  await flush(10)
}

async function saved(visit: ReturnType<typeof vi.spyOn>): Promise<Record<string, unknown>> {
  mounted!.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await flush()
  const call = visit.mock.calls.at(-1) as [string, { data: { values: Record<string, unknown> } }] | undefined
  return call?.[1].data.values ?? {}
}

describe('select field', () => {
  it('is registered by default', () => {
    expect(Object.keys(defaultRegistry.fields)).toContain('select')
  })

  it('renders the spec field fixture with its value and placeholder', async () => {
    const field = fixture<Form['fields'][number]>('field/valid/select.json')
    const page = await render(form([field], { status: 'published' }))
    expect(page.errors).toEqual([])
    expect(page.root.querySelector('[data-xk="unsupported-field"]')).toBeNull()
    expect(trigger('status').textContent).toContain('Published')
    const page2 = await render(form([field], {}))
    expect(page2.root.querySelector('[data-xk-field="status"]')?.textContent).toContain('Select…')
  })

  it('sends the chosen option with its JSON type (string, integer, boolean)', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ type: 'select', name: 'tier', label: 'Tier', options: OPTIONS }], { tier: 'draft' }))
    await pick('tier', 'One (text)')
    expect(await saved(visit)).toEqual({ tier: '1' })
    await pick('tier', 'One')
    expect(await saved(visit)).toEqual({ tier: 1 })
    await pick('tier', 'Yes')
    expect(await saved(visit)).toEqual({ tier: true })
  })

  it('shows a disabled option that cannot be picked, and escaped labels', async () => {
    await render(form([{ type: 'select', name: 'tier', label: 'Tier', options: [...OPTIONS, { value: 'x', label: '<img src=x onerror=alert(1)>' }] }], {}))
    const options = await open('tier')
    const gone = options.find((element) => element.textContent?.includes('Gone'))!
    expect(gone.getAttribute('data-disabled')).not.toBeNull()
    expect(document.body.textContent).toContain('<img src=x onerror=alert(1)>')
    expect(document.body.querySelector('[role="listbox"] img')).toBeNull()
  })

  it('multiple: sends a list in option order', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ type: 'select', name: 'tags', label: 'Tags', multiple: true, options: OPTIONS }], { tags: [true] }))
    await pick('tags', 'Draft')
    expect(await saved(visit)).toEqual({ tags: ['draft', true] })
  })

  it('nullable: the clear button sends null (single) or [] (multiple)', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(
      form(
        [
          { type: 'select', name: 'tier', label: 'Tier', nullable: true, options: OPTIONS },
          { type: 'select', name: 'tags', label: 'Tags', nullable: true, multiple: true, options: OPTIONS },
          { type: 'select', name: 'fixed', label: 'Fixed', options: OPTIONS },
        ],
        { tier: 1, tags: ['draft'], fixed: 'draft' },
      ),
    )
    const clear = (name: string) => mounted!.root.querySelector<HTMLButtonElement>(`[data-xk-field="${name}"] [data-xk="select-clear"]`)
    expect(clear('fixed')).toBeNull()
    // A real button with an accessible name (keyboard reachable).
    expect(clear('tier')?.tagName).toBe('BUTTON')
    expect(clear('tier')?.getAttribute('aria-label')).toBe('Clear')
    clear('tier')!.click()
    clear('tags')!.click()
    await flush(10)
    expect(clear('tier')).toBeNull()
    expect(await saved(visit)).toEqual({ tier: null, tags: [], fixed: 'draft' })
  })

  it('searchable: shows a search box in the menu', async () => {
    await render(form([{ type: 'select', name: 'tier', label: 'Tier', searchable: true, options: OPTIONS }], {}))
    await open('tier')
    expect(document.body.querySelector('[role="listbox"]')?.closest('[role="dialog"], [data-slot="content"]')?.querySelector('input')).not.toBeNull()
  })

  it('disabled and readonly fields cannot be opened and are not sent when readonly', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(
      form(
        [
          { type: 'select', name: 'a', label: 'A', disabled: true, options: OPTIONS },
          { type: 'select', name: 'b', label: 'B', readonly: true, options: OPTIONS },
          { type: 'select', name: 'c', label: 'C', required: true, options: OPTIONS },
        ],
        { a: 'draft', b: 'draft', c: 'draft' },
      ),
    )
    expect((trigger('a') as HTMLButtonElement).disabled).toBe(true)
    expect((trigger('b') as HTMLButtonElement).disabled).toBe(true)
    expect((trigger('c') as HTMLButtonElement).disabled).toBe(false)
    expect(await saved(visit)).not.toHaveProperty('b')
  })

  it('shows its error under the field', async () => {
    const page = await render(form([{ type: 'select', name: 'tier', label: 'Tier', options: OPTIONS }], {}), { tier: 'Pick a tier.' })
    expect(page.root.querySelector('[data-xk-field="tier"]')?.textContent).toContain('Pick a tier.')
    expect(page.root.querySelector('[data-xk="form-alert"]')?.textContent ?? '').not.toContain('Pick a tier.')
  })

  it('a masked select shows its mask as readonly text and is never sent', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(
      form([{ type: 'select', name: 'tier', label: 'Tier', masked: true, readonly: true, mask: { kind: 'phone', keep: 2 }, options: OPTIONS, attrs: { title: 'raw' } }], {
        tier: '•••• 42',
      }),
    )
    const input = mounted!.root.querySelector<HTMLInputElement>('[data-xk-field="tier"] input')!
    expect(input.value).toBe('•••• 42')
    expect(input.readOnly).toBe(true)
    expect(mounted!.root.querySelector('[data-xk-field="tier"] [title]')).toBeNull()
    expect(await saved(visit)).not.toHaveProperty('tier')
  })

  it('binds allowed attrs on the trigger only (D63)', async () => {
    await render(form([fixture<Form['fields'][number]>('field/valid/select-attrs.json')], {}))
    const button = trigger('status')
    expect(button.getAttribute('aria-description')).toBe('Only published posts are visible')
    expect(button.getAttribute('data-test')).toBe('status')
    expect(button.getAttribute('title')).toBe('Publication status')
    const options = await open('status')
    expect(options.length).toBeGreaterThan(0)
    expect(document.body.querySelectorAll('[data-test="status"]')).toHaveLength(1)
  })

  it('ignores attrs D63 does not allow, and keeps its own combobox state (D63)', async () => {
    await render(form([fixture<Form['fields'][number]>('field/valid/select-attrs-ignored.json')], {}))
    const button = trigger('status')
    expect(button.hasAttribute('aria-describedby')).toBe(false)
    expect(button.getAttribute('aria-expanded')).toBe('false')
    expect(button.getAttribute('role')).toBe(null)
    expect(button.getAttribute('tabindex')).toBe('0')
    expect(button.hasAttribute('inputmode')).toBe(false)
    expect(mounted!.root.querySelector('[data-xk-field="status"]')?.getAttribute('data-xk-field')).toBe('status')
    expect(mounted!.root.querySelectorAll('[data-xk-field]')).toHaveLength(1)
  })

  it('keeps the trigger state and hooks the renderer sets over server data-* attrs (D63)', async () => {
    await render(form([{ type: 'select', name: 'tier', label: 'Tier', options: [{ value: 'a', label: 'A' }], attrs: { 'data-state': 'open', 'data-disabled': 'x', 'data-xk': 'select-clear', 'data-test': 'tier' } }], {}))
    const button = trigger('tier')
    expect(button.getAttribute('data-state')).toBe('closed')
    expect(button.hasAttribute('data-disabled')).toBe(false)
    expect(button.hasAttribute('data-xk')).toBe(false)
    expect(button.getAttribute('data-test')).toBe('tier')
  })

  it('shows "no options" for an empty option list', async () => {
    await render(form([{ type: 'select', name: 'tier', label: 'Tier', options: [] }], {}))
    await open('tier')
    expect(document.body.textContent).toContain('No options')
  })
})
