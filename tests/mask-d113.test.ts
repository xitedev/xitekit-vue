// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { XitekitPage, cellView, createXitekit, type Column, type Form, type SharedProps } from '../src/index.ts'
import { fixture, fixtureDir } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

// D113: the server applies `phone`, `full` and `partial` masks; the renderer
// shows the masked string as it arrives and derives nothing from it. The
// vectors' outputs are exactly what a server sends, so each one must render
// verbatim in a cell and in a form field, and no raw input may appear.

type Mask = NonNullable<Column['mask']>
type Vector = { input: { mask: Mask; value: unknown }; expected: string | null; note?: string }

const VECTORS = fixture<{ vectors: Vector[] }>('mask/apply/case.json').vectors
const MASKS = fixtureDir<Mask>('common/defs/mask/valid').map(([, mask]) => mask)
const guest: SharedProps = { i18n: {}, locale: 'en', user: null }
const labels = { yes: 'Yes', no: 'No' }

let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

function rawStrings(value: unknown): string[] {
  if (typeof value === 'string') {
    return value.trim().length >= 4 ? [value.trim()] : []
  }
  if (value !== null && typeof value === 'object') {
    return Object.values(value).flatMap(rawStrings)
  }
  return []
}

function label(vector: Vector): string {
  return `${vector.input.mask.kind} ${JSON.stringify(vector.input.value)} -> ${JSON.stringify(vector.expected)}`
}

function maskedForm(mask: Mask, value: string | null): Form {
  return {
    $v: 1,
    kind: 'form',
    id: 'admin.accounts.edit',
    mode: 'page',
    endpoint: '/_xk/form/admin.accounts.edit',
    fields: [
      { type: 'text', name: 'iban', label: 'IBAN', masked: true, readonly: true, mask },
      // The phone field also gets `full` and `partial` masks: whatever the kind, the string shows as sent.
      { type: 'phone', name: 'phone', label: 'Phone', masked: true, readonly: true, mask },
    ],
    values: { iban: value, phone: value },
  } as Form
}

describe('D113 mask kinds', () => {
  it('vendors a valid schema fixture of each mask kind', () => {
    expect(MASKS.map((mask) => mask.kind).sort()).toEqual(['full', 'partial', 'phone'])
  })

  it.each(VECTORS.map((vector) => [label(vector), vector] as const))('shows the mask of %s verbatim in a cell, nothing else', (_, vector) => {
    const column = { type: 'text', name: 'iban', masked: true, mask: vector.input.mask } as Column
    // A server that breaks the contract and sends the raw value beside the mask still gets only the mask shown.
    const raw = rawStrings(vector.input.value)[0] ?? 'RAW-SECRET'
    const cell = { v: vector.expected, masked: true, text: raw, formatted: raw, href: `/r/${raw}`, tooltip: raw }
    const view = cellView(column, cell as never, 'en', labels)
    expect(view).toEqual({ text: vector.expected ?? '', badge: false, color: 'neutral', masked: true })
  })

  it.each(MASKS.map((mask) => [mask.kind, mask] as const))('renders %s masked form values as sent, null as empty', async (_, mask) => {
    const expected = VECTORS.filter((vector) => vector.input.mask.kind === mask.kind).map((vector) => vector.expected)
    for (const value of expected) {
      mounted?.unmount()
      mounted = await mount(XitekitPage, { schema: maskedForm(mask, value), xk: guest, errors: {} }, createXitekit())
      await flush()
      const text = mounted.root.querySelector<HTMLInputElement>('[data-xk-field="iban"] input')
      const phone = mounted.root.querySelector<HTMLInputElement>('[data-xk-field="phone"] input[data-xk-masked]')
      expect(text).not.toBeNull()
      expect(phone).not.toBeNull()
      if (!text || !phone) return
      expect([text.value, phone.value]).toEqual([value ?? '', value ?? ''])
      expect(text.readOnly).toBe(true)
      expect(phone.readOnly).toBe(true)
    }
  })

  // D113 item 1: a non-string value (boolean, list, number) gets the `full` mask, so every field type can carry one.
  const FIELDS = [
    { type: 'boolean', name: 'f_boolean', label: 'Boolean' },
    { type: 'boolean', name: 'f_boolean_box', label: 'Boolean box', variant: 'checkbox' },
    { type: 'checkbox', name: 'f_checkbox', label: 'Checkbox' },
    { type: 'checkbox', name: 'f_checkboxes', label: 'Checkboxes', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] },
    { type: 'radio', name: 'f_radio', label: 'Radio', options: [{ value: 1, label: 'One' }, { value: 2, label: 'Two' }] },
    { type: 'select', name: 'f_select', label: 'Select', options: [{ value: 42, label: 'Forty-two' }] },
    { type: 'tags', name: 'f_tags', label: 'Tags' },
    { type: 'text_list', name: 'f_text_list', label: 'Text list' },
    { type: 'money', name: 'f_money', label: 'Money', currency: 'UAH' },
    { type: 'textarea', name: 'f_textarea', label: 'Textarea' },
  ]

  function everyField(values: Record<string, unknown>): Form {
    return {
      $v: 1,
      kind: 'form',
      id: 'admin.accounts.edit',
      mode: 'page',
      endpoint: '/_xk/form/admin.accounts.edit',
      fields: FIELDS.map((field) => ({ ...field, masked: true, readonly: true, mask: { kind: 'full' } })),
      values,
    } as Form
  }

  async function shownMasks(values: Record<string, unknown>): Promise<Record<string, string | null>> {
    mounted?.unmount()
    mounted = await mount(XitekitPage, { schema: everyField(values), xk: guest, errors: {} }, createXitekit())
    await flush()
    const root = mounted.root
    const choices = root.querySelectorAll('[data-xk-field] :is([role="switch"], [role="checkbox"], [role="radio"], [role="combobox"])')
    expect(choices.length).toBe(0)
    return Object.fromEntries(
      FIELDS.map((field) => [field.name, root.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[data-xk-field="${field.name}"] input, [data-xk-field="${field.name}"] textarea`)?.value ?? null]),
    )
  }

  it('shows the full mask on every field type, read-only, never as a choice', async () => {
    const full = '••••••••'
    const shown = await shownMasks(Object.fromEntries(FIELDS.map((field) => [field.name, full])))
    expect(shown).toEqual(Object.fromEntries(FIELDS.map((field) => [field.name, full])))
  })

  it('shows a masked null as empty on every field type', async () => {
    const shown = await shownMasks(Object.fromEntries(FIELDS.map((field) => [field.name, null])))
    expect(shown).toEqual(Object.fromEntries(FIELDS.map((field) => [field.name, ''])))
  })

  it('shows nothing of a raw value a server sends on a masked field (fail closed)', async () => {
    const raw: Record<string, unknown> = {
      f_boolean: true,
      f_boolean_box: true,
      f_checkbox: true,
      f_checkboxes: ['a', 'b'],
      f_radio: 2,
      f_select: 42,
      f_tags: ['SECRET-TAG'],
      f_text_list: ['SECRET-LINE'],
      f_money: { amount: '1234.56', currency: 'UAH' },
      f_textarea: ['SECRET-NOTE'],
    }
    const shown = await shownMasks(raw)
    expect(shown).toEqual(Object.fromEntries(FIELDS.map((field) => [field.name, ''])))
    const html = mounted!.root.innerHTML
    for (const secret of ['SECRET-TAG', 'SECRET-LINE', 'SECRET-NOTE', '1234.56', 'Forty-two', '42']) {
      expect(html).not.toContain(secret)
    }
  })
})
