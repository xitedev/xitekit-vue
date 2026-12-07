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
      { type: 'phone', name: 'phone', label: 'Phone', masked: true, readonly: true, mask },
    ],
    values: { iban: value, phone: value },
  } as Form
}

describe('D113 mask kinds', () => {
  it('vendors the schema fixtures for every kind the renderer accepts', () => {
    expect(MASKS.map((mask) => mask.kind).sort()).toEqual(['full', 'partial', 'phone'])
  })

  it.each(VECTORS.map((vector) => [label(vector), vector] as const))('shows the mask of %s verbatim in a cell', (_, vector) => {
    const column = { type: 'text', name: 'iban', masked: true, mask: vector.input.mask } as Column
    const view = cellView(column, { v: vector.expected, masked: true } as never, 'en', labels)
    expect(view.masked).toBe(true)
    expect(view.text).toBe(vector.expected ?? '')
    for (const raw of rawStrings(vector.input.value)) {
      if (!(vector.expected ?? '').includes(raw)) {
        expect(view.text).not.toContain(raw)
      }
    }
  })

  it.each(MASKS.map((mask) => [mask.kind, mask] as const))('renders %s masked form values as sent, null as empty', async (_, mask) => {
    const expected = VECTORS.filter((vector) => vector.input.mask.kind === mask.kind).map((vector) => vector.expected)
    for (const value of expected) {
      mounted?.unmount()
      mounted = await mount(XitekitPage, { schema: maskedForm(mask, value), xk: guest, errors: {} }, createXitekit())
      await flush()
      const text = mounted.root.querySelector<HTMLInputElement>('[data-xk-field="iban"] input')!
      const phone = mounted.root.querySelector<HTMLInputElement>('[data-xk-field="phone"] input[data-xk-masked]')!
      expect([text.value, phone.value]).toEqual([value ?? '', value ?? ''])
      expect(text.readOnly).toBe(true)
    }
  })
})
