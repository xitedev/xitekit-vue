import { describe, expect, it } from 'vitest'
import {
  bulkCommands,
  bulkTarget,
  isRevealable,
  moveRow,
  readBulkCommand,
  readRevealResponse,
  readRunProgress,
  readRunStarted,
  readSelection,
  reorderRequest,
  reorderTarget,
  revealTarget,
  runTarget,
  selectionRequest,
  selectionTarget,
} from '../src/table/protocol.ts'
import type { Table } from '../src/index.ts'

const ENDPOINT = '/_xk/table/admin.items'
const HOSTILE_ENDPOINTS = ['https://evil.example/x', '//evil.example', '/a/../b', '/a//b', '/a/', '/', 'javascript:alert(1)', '/a b', '/a%2fb', '/a\\b', '', 42, null]

describe('computed targets (D25)', () => {
  it('appends the fixed suffixes as they are', () => {
    expect(selectionTarget(ENDPOINT)).toBe(`${ENDPOINT}/selection`)
    expect(revealTarget(ENDPOINT)).toBe(`${ENDPOINT}/reveal`)
    expect(reorderTarget(ENDPOINT)).toBe(`${ENDPOINT}/reorder`)
    expect(bulkTarget(ENDPOINT, 'publish-all_2')).toBe(`${ENDPOINT}/actions/publish-all_2`)
    expect(runTarget(ENDPOINT, 'Ab-9_z')).toBe(`${ENDPOINT}/actions/runs/Ab-9_z`)
  })

  it.each(HOSTILE_ENDPOINTS)('builds nothing from the endpoint %j', (endpoint) => {
    expect(selectionTarget(endpoint)).toBeUndefined()
    expect(revealTarget(endpoint)).toBeUndefined()
    expect(reorderTarget(endpoint)).toBeUndefined()
    expect(bulkTarget(endpoint, 'publish')).toBeUndefined()
    expect(runTarget(endpoint, 'r1')).toBeUndefined()
  })

  it.each(['../x', 'a/b', '', 'Publish', '1a', 'a b', 'x'.repeat(65), 7])('refuses the command key %j', (key) => {
    expect(bulkTarget(ENDPOINT, key)).toBeUndefined()
  })

  it.each(['../x', 'a/b', '', 'a.b', '%2e', 'x'.repeat(65), 7, null])('refuses the run id %j', (runId) => {
    expect(runTarget(ENDPOINT, runId)).toBeUndefined()
  })
})

describe('selection answers and requests', () => {
  it('reads the server state, with or without a locked state', () => {
    expect(readSelection({ count: 3, showSelected: false })).toEqual({ count: 3, showSelected: false })
    expect(readSelection({ count: 0, showSelected: true, state: { token: 'abcdefghijklmnop', expiresAt: '2026-12-05T10:00:00Z' } })).toEqual({
      count: 0,
      showSelected: true,
      state: { token: 'abcdefghijklmnop', expiresAt: '2026-12-05T10:00:00Z' },
    })
  })

  it.each([
    null,
    [],
    { count: 1 },
    { count: -1, showSelected: false },
    { count: 1.5, showSelected: false },
    { count: '1', showSelected: false },
    { count: 1, showSelected: 'yes' },
    { count: 1, showSelected: false, keys: [1] },
    { count: 1, showSelected: false, state: { token: 'short' } },
    { count: 1, showSelected: false, state: { token: 'has spaces in it!!' } },
    { count: 1, showSelected: false, state: { token: 'abcdefghijklmnop', extra: 1 } },
  ])('refuses %j', (value) => {
    expect(readSelection(value)).toBeUndefined()
  })

  it('builds requests with spec keys only', () => {
    expect(selectionRequest('add', [1, 'a'])).toEqual({ op: 'add', keys: [1, 'a'] })
    expect(selectionRequest('all')).toEqual({ op: 'all' })
    expect(selectionRequest('clear', [1])).toEqual({ op: 'clear' })
    expect(selectionRequest('add', [])).toBeUndefined()
    expect(selectionRequest('remove', ['a/b'])).toBeUndefined()
    expect(selectionRequest('add', [1, 2 ** 53])).toBeUndefined()
    expect(selectionRequest('add', Array.from({ length: 1001 }, (_, index) => index + 1))).toBeUndefined()
  })
})

describe('bulk commands', () => {
  const base = { key: 'publish', scope: 'bulk', kind: 'action', title: 'Publish' }

  it('reads a valid command', () => {
    expect(readBulkCommand({ ...base, icon: 'i-lucide-send', color: 'success', confirm: 'Sure?', fields: [{ type: 'text', name: 'note' }], backgroundOnly: true, realtime: true, size: 6, description: 'd <b>x</b>', class: ' px-2 ' })).toEqual({
      key: 'publish',
      title: 'Publish',
      icon: 'i-lucide-send',
      color: 'success',
      confirm: { message: 'Sure?', danger: false },
      fields: [{ type: 'text', name: 'note' }],
      description: 'd <b>x</b>',
      tooltip: 'd x',
      size: 6,
      className: 'px-2',
      background: true,
      realtime: true,
    })
  })

  it.each([
    ['row scope', { ...base, scope: 'row' }],
    ['a link', { ...base, kind: 'link', href: '/x' }],
    ['a modal', { ...base, kind: 'modal', modal: { form: 'a.b' } }],
    ['an href', { ...base, href: '/x' }],
    ['an unknown key', { ...base, method: 'x' }],
    ['an empty title', { ...base, title: ' ' }],
    ['a broken confirm', { ...base, confirm: { message: 1 } }],
    ['fields that are not a list', { ...base, fields: {} }],
    ['a field without a name', { ...base, fields: [{ type: 'text' }] }],
    ['duplicate field names', { ...base, fields: [{ type: 'text', name: 'a' }, { type: 'text', name: 'a' }] }],
    ['a bad class', { ...base, class: '"><x' }],
    ['a non-boolean backgroundOnly', { ...base, backgroundOnly: 'yes' }],
  ])('refuses %s', (_name, value) => {
    expect(readBulkCommand(value)).toBeUndefined()
  })

  it('keeps the first of a key and drops what `can` forbids', () => {
    const table = { actions: [base, { ...base, title: 'Second' }, { ...base, key: 'archive' }], can: { archive: false } } as unknown as Table
    expect(bulkCommands(table).map((command) => command.title)).toEqual(['Publish'])
  })
})

describe('run answers', () => {
  it('reads a handle and progress', () => {
    expect(readRunStarted({ runId: 'r-1' })).toEqual({ runId: 'r-1' })
    expect(readRunStarted({ runId: 'r-1', progress: { done: 1, total: 2, failed: 0, finished: false } })).toEqual({
      runId: 'r-1',
      progress: { done: 1, total: 2, failed: 0, finished: false },
    })
  })

  it.each([{}, { runId: '../x' }, { runId: 'r', extra: 1 }, { runId: 'r', progress: { done: 1 } }, null])('refuses the handle %j', (value) => {
    expect(readRunStarted(value)).toBeUndefined()
  })

  it.each([{ done: 1, total: 1, failed: 0 }, { done: -1, total: 1, failed: 0, finished: true }, { done: 1, total: 1, failed: 0, finished: 'yes' }])('refuses the progress %j', (value) => {
    expect(readRunProgress(value)).toBeUndefined()
  })
})

describe('reorder requests (D34)', () => {
  it('builds up, down and order', () => {
    expect(reorderRequest('up', [3])).toEqual({ op: 'up', key: 3 })
    expect(reorderRequest('order', ['b', 'a'])).toEqual({ op: 'order', keys: ['b', 'a'] })
    // A number and its string are different keys.
    expect(reorderRequest('order', [1, '1'])).toEqual({ op: 'order', keys: [1, '1'] })
  })

  it('refuses bad keys, one key for order, and duplicates', () => {
    expect(reorderRequest('down', ['a/b'])).toBeUndefined()
    expect(reorderRequest('order', [1])).toBeUndefined()
    expect(reorderRequest('order', [1, 2, 1])).toBeUndefined()
    expect(reorderRequest('up', [1, 2])).toBeUndefined()
    // D68: at most 500 keys.
    const keys = Array.from({ length: 501 }, (_, index) => index + 1)
    expect(reorderRequest('order', keys.slice(0, 500))).toEqual({ op: 'order', keys: keys.slice(0, 500) })
    expect(reorderRequest('order', keys)).toBeUndefined()
  })

  it('moves a copy', () => {
    const rows = ['a', 'b', 'c']
    expect(moveRow(rows, 0, 2)).toEqual(['b', 'c', 'a'])
    expect(moveRow(rows, 2, 9)).toEqual(['a', 'b', 'c'])
    expect(rows).toEqual(['a', 'b', 'c'])
  })
})

describe('reveal answers', () => {
  it.each([
    [{ value: 'x' }, 'x'],
    [{ value: 12 }, 12],
    [{ value: '12.5' }, '12.5'],
    [{ value: null }, null],
    [{ value: false }, false],
    [{ value: { amount: '-12.50', currency: 'UAH' } }, { amount: '-12.50', currency: 'UAH' }],
    [{ value: { number: '+380501234567', country: 'UA' } }, { number: '+380501234567', country: 'UA' }],
  ])('reads %j', (body, value) => {
    expect(readRevealResponse(body)).toEqual({ value })
  })

  it.each([
    {},
    { value: 'x', extra: 1 },
    { value: [1] },
    { value: Number.NaN },
    { value: 12.5 },
    { value: 2 ** 53 },
    { value: { amount: '1e5', currency: 'UAH' } },
    { value: { amount: '1', currency: 'uah' } },
    { value: { number: '+800123456789', country: 'UA' } },
    { value: { number: '+380501234567' } },
    { value: { html: '<b>x</b>' } },
    '{"value":"x"}',
    null,
  ])('refuses %j', (body) => {
    expect(readRevealResponse(body)).toBeUndefined()
  })

  it('only masked, revealable columns', () => {
    expect(isRevealable({ type: 'text', masked: true, revealable: true })).toBe(true)
    expect(isRevealable({ type: 'text', masked: false, revealable: true })).toBe(false)
    expect(isRevealable({ type: 'text', masked: true, revealable: 'yes' } as never)).toBe(false)
    expect(isRevealable({ type: 'text', masked: 1, revealable: true } as never)).toBe(true)
  })
})
