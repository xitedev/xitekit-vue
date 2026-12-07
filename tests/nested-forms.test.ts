// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, type Form, type SharedProps } from '../src/index.ts'
import { formProblem, saveRequest } from '../src/form/model.ts'
import { readBulkCommand } from '../src/table/protocol.ts'
import { fixture, fixtureDir } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

// D121 groups, D122 repeaters, D123 wizard steps.

const xk: SharedProps = { i18n: {}, locale: 'en', user: { id: 1, name: 'Test User' } } as SharedProps

let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
})

const orders = (): Form => fixture<Form>('form/valid/group-repeater.json')
const wizard = (): Form => fixture<Form>('form/valid/wizard.json')

async function show(schema: Form, errors: Record<string, string> = {}): Promise<Mounted> {
  mounted = await mount(XitekitPage, { schema, xk, errors })
  await flush()
  return mounted
}

function input(name: string): HTMLInputElement {
  const found = document.querySelector<HTMLInputElement>(`[data-xk-field="${name}"] input`)
  expect(found, name).not.toBeNull()
  return found!
}

async function type(name: string, text: string): Promise<void> {
  const element = input(name)
  element.value = text
  element.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}

async function click(selector: string): Promise<void> {
  const button = document.querySelector<HTMLButtonElement>(selector)
  expect(button, selector).not.toBeNull()
  button!.click()
  await flush()
}

function rows(): number {
  return document.querySelectorAll('[data-xk="repeater-row"]').length
}

describe('form rule checks (D121–D123)', () => {
  it.each(fixtureDir<Form>('form/valid'))('accepts %s', (_path, schema) => {
    expect(formProblem(schema, () => true)).toBeUndefined()
  })

  it('refuses a group or repeater among bulk command fields', () => {
    const base = fixture<Record<string, unknown>>('command/valid/bulk.json')
    expect(readBulkCommand(base)).toBeDefined()
    expect(readBulkCommand({ ...base, fields: [{ type: 'repeater', name: 'lines', fields: [{ type: 'text', name: 'sku' }] }] })).toBeUndefined()
    expect(readBulkCommand({ ...base, fields: [{ type: 'group', name: 'address', fields: [{ type: 'text', name: 'city' }] }] })).toBeUndefined()
  })

  it('refuses a translatable child, a child named like an Object member, and non-number bounds', () => {
    const base = orders()
    const withChild = (child: Record<string, unknown>) => ({ ...base, fields: [{ type: 'group', name: 'g', fields: [child] }] }) as unknown as Form
    expect(formProblem(withChild({ type: 'text', name: 'title', translatable: ['en', 'uk'] }), () => true)).toBe('nested-fields')
    expect(formProblem(withChild({ type: 'text', name: 'constructor' }), () => true)).toBe('nested-fields')
    expect(formProblem({ ...base, fields: [{ type: 'repeater', name: 'r', min: '1', fields: [{ type: 'text', name: 'a' }] }] } as unknown as Form, () => true)).toBe('nested-fields')
  })

  it('normalises row values like top-level ones and leaves withheld children out', () => {
    const schema = {
      ...orders(),
      fields: [{ type: 'group', name: 'g', fields: [{ type: 'tags', name: 'tags' }, { type: 'text', name: 'note', readonly: true }, { type: 'text', name: 'city' }] }],
    } as unknown as Form
    expect(saveRequest(schema, { g: { note: 'x', city: 'Kyiv' } }).values).toEqual({ g: { tags: [], city: 'Kyiv' } })
  })

  it('sends a group as an object and a repeater as a list, without unknown keys', () => {
    const body = saveRequest(orders(), {
      customer: 'Ada',
      address: { street: 'Main 1', city: 'Kyiv', extra: 'x' },
      lines: [{ sku: 'A-1', qty: '2', price: null, extra: 'x' }],
    })
    expect(body.values).toEqual({
      customer: 'Ada',
      address: { street: 'Main 1', city: 'Kyiv' },
      lines: [{ sku: 'A-1', qty: '2', price: null }],
    })
  })
})

describe('group and repeater fields', () => {
  it('renders children under dotted names and starts a repeater at its minimum', async () => {
    const view = await show(orders())
    expect(view.errors).toEqual([])
    expect(document.querySelector('fieldset[data-xk-field="address"] legend')?.textContent).toContain('Address')
    input('address.street')
    input('address.city')
    expect(rows()).toBe(1)
    input('lines.0.sku')
    expect(document.querySelector<HTMLButtonElement>('[data-xk="repeater-remove"]')?.disabled).toBe(true)
  })

  it('adds, moves and removes rows, announcing each change', async () => {
    await show(orders())
    await type('lines.0.sku', 'A-1')
    await click('[data-xk="repeater-add"]')
    expect(rows()).toBe(2)
    expect(document.querySelector('[data-xk="repeater-status"]')?.textContent).toContain('Item 2 added')
    await type('lines.1.sku', 'B-2')
    const up = document.querySelectorAll<HTMLButtonElement>('[data-xk="repeater-move-up"]')[1]
    up.click()
    await flush()
    expect(input('lines.0.sku').value).toBe('B-2')
    expect(input('lines.1.sku').value).toBe('A-1')
    expect(document.querySelector('[data-xk="repeater-status"]')?.textContent).toContain('Item moved to position 1 of 2')
    document.querySelectorAll<HTMLButtonElement>('[data-xk="repeater-remove"]')[0].click()
    await flush()
    expect(rows()).toBe(1)
    expect(input('lines.0.sku').value).toBe('A-1')
    expect(document.querySelector('[data-xk="repeater-status"]')?.textContent).toContain('Item 1 removed')
  })

  it('shows server errors at dotted paths on the child input', async () => {
    await show(orders(), { 'lines.0.sku': 'The SKU is unknown.', 'address.street': 'Required.' })
    expect(document.querySelector('[data-xk-field="lines.0.sku"]')?.textContent).toContain('The SKU is unknown.')
    expect(document.querySelector('[data-xk-field="address.street"]')?.textContent).toContain('Required.')
  })

  it('lists a nested error no child input shows under the container', async () => {
    await show(orders(), { 'lines.0': 'Row is invalid.', 'lines.7.sku': 'Gone row.' })
    const own = document.querySelector('[data-xk-field="lines"] > [data-xk="field-error"]')
    expect(own?.textContent).toContain('Row is invalid.')
    expect(own?.textContent).toContain('Gone row.')
  })

  it('keeps focus on the moved row and on a usable control after a removal', async () => {
    await show(orders())
    await click('[data-xk="repeater-add"]')
    document.querySelectorAll<HTMLButtonElement>('[data-xk="repeater-move-down"]')[0].click()
    await flush()
    const rowsNow = document.querySelectorAll('[data-xk="repeater-row"]')
    expect(rowsNow[1].contains(document.activeElement)).toBe(true)
    expect((document.activeElement as HTMLElement).getAttribute('data-xk')).toBe('repeater-move-up')
    document.querySelectorAll<HTMLButtonElement>('[data-xk="repeater-remove"]')[1].click()
    await flush()
    expect(document.activeElement?.tagName).not.toBe('BODY')
    expect((document.activeElement as HTMLButtonElement).disabled).not.toBe(true)
  })

  it('saves the nested values', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await show({ ...orders(), values: {} })
    await type('customer', 'Ada')
    await type('address.street', 'Main 1')
    await type('lines.0.sku', 'A-1')
    document.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flush()
    const options = visit.mock.calls.at(-1)?.[1] as { data: { values: Record<string, unknown> } }
    expect(options.data.values.address).toEqual({ street: 'Main 1' })
    expect(options.data.values.lines).toEqual([{ sku: 'A-1' }])
  })
})

describe('wizard (D123)', () => {
  it('shows one step at a time with its progress', async () => {
    await show(wizard())
    expect(document.querySelector('[data-xk="wizard-progress"]')?.textContent).toContain('Step 1 of 2')
    input('customer')
    expect(document.querySelector('[data-xk-field="lines"]')).toBeNull()
    expect(document.querySelector('[data-xk="wizard-next"]')).not.toBeNull()
    expect(document.querySelector('[data-xk="submit"]')).toBeNull()
    expect(document.querySelector('[data-xk="wizard-back"]')).toBeNull()
  })

  it('checks the step before moving on, then saves once from the last step', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await show(wizard())
    await click('[data-xk="wizard-next"]')
    expect(document.querySelector('[data-xk-field="lines"]')).toBeNull()
    expect(input('customer').validity.valueMissing).toBe(true)
    await type('customer', 'Ada')
    await type('address.street', 'Main 1')
    await click('[data-xk="wizard-next"]')
    expect(visit).not.toHaveBeenCalled()
    expect(document.querySelector('[data-xk="wizard-progress"]')?.textContent).toContain('Step 2 of 2')
    input('lines.0.sku')
    expect(document.querySelector('[data-xk="submit"]')).not.toBeNull()
    await click('[data-xk="wizard-back"]')
    expect(input('customer').value).toBe('Ada')
    await click('[data-xk="wizard-next"]')
    await type('lines.0.sku', 'A-1')
    await click('[data-xk="submit"]')
    expect(visit).toHaveBeenCalledTimes(1)
    const options = visit.mock.calls[0][1] as { data: { values: Record<string, unknown> } }
    expect(options.data.values).toMatchObject({ customer: 'Ada', address: { street: 'Main 1' }, lines: [{ sku: 'A-1' }] })
  })

  it('runs the client rules (D84) of the step before moving on', async () => {
    const schema = { ...wizard(), rulesClient: { customer: ['min:3'] } } as Form
    await show(schema)
    await type('customer', 'Al')
    await type('address.street', 'Main 1')
    await click('[data-xk="wizard-next"]')
    expect(document.querySelector('[data-xk-field="lines"]')).toBeNull()
    expect(input('customer').getAttribute('aria-invalid')).toBe('true')
  })

  it('opens the first step with an error', async () => {
    await show(wizard(), { 'lines.0.sku': 'Unknown.' })
    expect(document.querySelector('[data-xk="wizard-progress"]')?.textContent).toContain('Step 2 of 2')
    expect(document.querySelector('[data-xk-field="lines.0.sku"]')?.textContent).toContain('Unknown.')
  })

  it('after a refused save opens the first step with an error, even if the current one has one', async () => {
    vi.spyOn(router, 'visit').mockImplementation(((_url: string, options: { onError?: (bag: Record<string, string>) => void }) => {
      options.onError?.({ customer: 'Taken.', 'lines.0.sku': 'Unknown.' })
    }) as never)
    await show(wizard())
    await type('customer', 'Ada')
    await type('address.street', 'Main 1')
    await click('[data-xk="wizard-next"]')
    await type('lines.0.sku', 'A-1')
    await click('[data-xk="submit"]')
    await flush()
    expect(document.querySelector('[data-xk="wizard-progress"]')?.textContent).toContain('Step 1 of 2')
    expect(document.querySelector('[data-xk-field="customer"]')?.textContent).toContain('Taken.')
    expect(document.activeElement).toBe(input('customer'))
  })

  it('does not move while the user types, even with errors on another step', async () => {
    await show(wizard(), { customer: 'Required.', 'lines.0.sku': 'Unknown.' })
    expect(document.querySelector('[data-xk="wizard-progress"]')?.textContent).toContain('Step 1 of 2')
    await type('customer', 'Ada')
    expect(document.querySelector('[data-xk="wizard-progress"]')?.textContent).toContain('Step 1 of 2')
  })

  it('lets a read-only wizard step through every step without a save button', async () => {
    await show({ ...wizard(), can: { save: false } } as Form)
    await click('[data-xk="wizard-next"]')
    expect(document.querySelector('[data-xk="wizard-progress"]')?.textContent).toContain('Step 2 of 2')
    expect(document.querySelector('[data-xk="submit"]')).toBeNull()
    expect(document.querySelector('[data-xk-field="lines"]')).not.toBeNull()
  })

  it('skips a step without a visible input', async () => {
    const schema = wizard()
    schema.fields = schema.fields.map((field) => (field.name === 'lines' ? { ...field, visible: false } : field)) as Form['fields']
    await show(schema)
    expect(document.querySelector('[data-xk="wizard-progress"]')?.textContent).toContain('Step 1 of 1')
    expect(document.querySelector('[data-xk="wizard-next"]')).toBeNull()
    expect(document.querySelector('[data-xk="submit"]')).not.toBeNull()
  })

  it('refuses steps that break the rules', async () => {
    const schema = wizard()
    ;(schema as { steps: unknown }).steps = [schema.steps![0]]
    const view = await show(schema)
    expect(view.root.querySelector('[data-xk="form-invalid"]')?.getAttribute('data-xk-reason')).toBe('steps')
    expect(document.querySelector('input')).toBeNull()
  })
})
