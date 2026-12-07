import { describe, expect, it } from 'vitest'
import type { Column, Field, Form, Table } from '../src/spec.ts'
import { HISTORY_RESERVED_IDS, isTableSchema, uniqueCellNames, widgetView } from '../src/dashboard/model.ts'
import { inputAutocomplete } from '../src/form/model.ts'
import { isSuggestion, nextTags } from '../src/form/stringList.ts'
import { reorderRequest } from '../src/table/protocol.ts'
import { fixture } from './helpers/fixtures.ts'

// Renderer side of the 0.7.0-alpha.0 breaking batch (D112).
describe('D112', () => {
  it('item 2: table createForm / editForm are never read (the fixtures are tables like any other)', () => {
    // The renderer never had code for them; the removed keys change nothing it shows.
    expect(isTableSchema(fixture('table/valid/full.json'))).toBe(true)
    expect(JSON.stringify(fixture('table/valid/full.json'))).not.toMatch(/createForm|editForm/)
  })

  it('item 5: the two-factor challenge gets its tokens when the server leaves them out', () => {
    const code = { type: 'text', name: 'code' } as Field
    const recovery = { type: 'text', name: 'recovery_code' } as Field
    expect(inputAutocomplete(code, 'auth.twofactor')).toBe('one-time-code')
    expect(inputAutocomplete(recovery, 'auth.twofactor')).toBe('off')
    expect(inputAutocomplete(code, 'auth.login')).toBeUndefined()
    // A server token is kept (the invalid fixture is the server's error to fix).
    const form = fixture<Form>('auth/invalid/twofactor-recovery-code-autocomplete.json')
    expect(inputAutocomplete(form.fields[1]!, form.preset)).toBe('one-time-code')
  })

  it('item 4: current_password always gets current-password', () => {
    for (const name of ['current-password-without-autocomplete', 'current-password-autocomplete-off']) {
      const form = fixture<Form>(`form/invalid/${name}.json`)
      const field = form.fields.find((item) => item.name === 'current_password')!
      expect(inputAutocomplete(field, form.preset)).toBe('current-password')
    }
  })

  it('item 6: an order request names each row once by String(key)', () => {
    expect(reorderRequest('order', [1, '1'])).toBeUndefined()
    expect(reorderRequest('order', [1, 2])).toEqual({ op: 'order', keys: [1, 2] })
  })

  it('item 8: a history widget with a page-query id is invalid; without history the id is fine', () => {
    for (const id of HISTORY_RESERVED_IDS) {
      const page = fixture<{ widgets: unknown[] }>(`dashboard/invalid/history-id-${id}.json`)
      expect(page.widgets.map((widget) => widgetView(widget)).some((view) => view.type === 'table' && view.source === 'invalid')).toBe(true)
    }
    const valid = fixture<{ widgets: unknown[] }>('dashboard/valid/table-id-filter-without-history.json')
    expect(valid.widgets.map((widget) => widgetView(widget)).every((view) => view.type === 'table' && view.source === 'lazy')).toBe(true)
  })

  it('item 9: repeated cell names make the table invalid, stack children included', () => {
    expect(isTableSchema(fixture('table/invalid/duplicate-column-name.json'))).toBe(false)
    expect(isTableSchema(fixture('table/invalid/stack-child-name-duplicate.json'))).toBe(false)
    const stack = { type: 'stack', name: 'who', columns: [{ type: 'text', name: 'name' }, { type: 'text', name: 'email' }] } as unknown as Column
    expect(uniqueCellNames([stack, { type: 'text', name: 'who' } as Column])).toBe(true)
    expect(uniqueCellNames([stack, { type: 'text', name: 'email' } as Column])).toBe(false)
    expect(isTableSchema(fixture<Table>('table/valid/full.json'))).toBe(true)
  })

  it('item 10: only non-empty suggestions of at most 255 characters are offered', () => {
    expect(isSuggestion('a')).toBe(true)
    expect(isSuggestion('')).toBe(false)
    expect(isSuggestion('x'.repeat(255))).toBe(true)
    expect(isSuggestion('x'.repeat(256))).toBe(false)
    expect(isSuggestion('🙂'.repeat(255))).toBe(true)
    const field = fixture<Field>('field/invalid/tags-suggestions-too-long.json')
    // With allowCreate false only suggestions pass; a too-long one never does.
    const strict = { ...field, suggestions: [...(field as { suggestions: string[] }).suggestions, 'ok'], allowCreate: false } as Extract<Field, { type: 'tags' }>
    expect(nextTags(strict, [], ['x'.repeat(256), 'ok'])).toEqual(['ok'])
  })
})
