import { beforeEach, describe, expect, it } from 'vitest'
import { REORDER_TABLE_PATH, buildPageObject, hostTables } from '../playground/vue-mock/inertia-mock-host.ts'
import { handleTableExtras, rawPhone, resetTableExtras } from '../playground/vue-mock/mock-bulk.ts'

const tables = hostTables()
const FULL = '/_xk/table/admin.items'
const REORDER = '/_xk/table/mock.reorder'

function call(method: string, path: string, body?: unknown): { status: number; body?: unknown } {
  const answer = handleTableExtras(tables, method, path, body)
  if (!answer) {
    throw new Error(`no route for ${method} ${path}`)
  }
  return answer
}

function pageData(url: string): { rows: { key: number; cells: Record<string, { v?: unknown }> }[]; meta: Record<string, unknown> } {
  return buildPageObject(url)!.props.data as never
}

beforeEach(() => {
  resetTableExtras()
})

describe('mock selection', () => {
  it('adds, removes, selects all, clears; meta.selection follows', () => {
    expect(call('POST', `${FULL}/selection`, { op: 'add', keys: [1, 2, 999] }).body).toMatchObject({ count: 2, showSelected: false })
    expect(call('POST', `${FULL}/selection`, { op: 'remove', keys: [2] }).body).toMatchObject({ count: 1 })
    expect(pageData('/table/full').meta.selection).toMatchObject({ count: 1, showSelected: false })
    expect(call('POST', `${FULL}/selection`, { op: 'all' }).body).toMatchObject({ count: 57 })
    expect(call('POST', `${FULL}/selection`, { op: 'remove', keys: [5] }).body).toMatchObject({ count: 56 })
    expect(call('POST', `${FULL}/selection`, { op: 'clear' }).body).toMatchObject({ count: 0 })
  })

  it('show selected narrows the rows', () => {
    call('POST', `${FULL}/selection`, { op: 'add', keys: [3, 7] })
    call('POST', `${FULL}/selection`, { op: 'toggleShowSelected' })
    const data = pageData('/table/full')
    expect(data.rows.map((row) => row.key).sort((a, b) => a - b)).toEqual([3, 7])
    expect(data.meta.selection).toMatchObject({ count: 2, showSelected: true })
  })

  it.each([{}, { op: 'add' }, { op: 'add', keys: [] }, { op: 'all', keys: [1] }, { op: 'drop' }, { op: 'add', keys: [{}] }, null])('refuses %j with 422', (body) => {
    expect(call('POST', `${FULL}/selection`, body).status).toBe(422)
  })
})

describe('mock bulk runs', () => {
  it('needs a selection, checks fields, and reports progress until finished', async () => {
    expect(call('POST', `${FULL}/actions/archive-selected`, { fields: {} }).status).toBe(422)
    call('POST', `${FULL}/selection`, { op: 'add', keys: [1, 13] })
    expect(call('POST', `${FULL}/actions/tag`, { fields: { label: '' } })).toMatchObject({ status: 422, body: { errors: { label: ['Label is required.'] } } })
    const started = call('POST', `${FULL}/actions/tag`, { fields: { label: 'Sale' }, background: false })
    expect(started.status).toBe(202)
    const runId = (started.body as { runId: string }).runId
    expect(runId).toMatch(/^[A-Za-z0-9_-]{1,64}$/)
    expect(call('GET', `${FULL}/actions/runs/${runId}`).body).toEqual({ done: 0, total: 2, failed: 0, finished: false })
    await new Promise((resolve) => setTimeout(resolve, 450))
    expect(call('GET', `${FULL}/actions/runs/${runId}`).body).toEqual({ done: 2, total: 2, failed: 1, finished: true })
    expect(call('GET', `${FULL}/actions/runs/unknown`).status).toBe(404)
    expect(call('POST', `${FULL}/actions/nope`, { fields: {} }).status).toBe(404)
  })
})

describe('mock reorder', () => {
  function names(): string[] {
    return pageData(REORDER_TABLE_PATH).rows.map((row) => String(row.cells.name?.v))
  }

  it('moves down, then reorders a set of keys', () => {
    const before = names()
    expect(call('POST', `${REORDER}/reorder`, { op: 'down', key: 1 }).status).toBe(204)
    expect(names().slice(0, 2)).toEqual([before[1], before[0]])
    expect(call('POST', `${REORDER}/reorder`, { op: 'order', keys: [3, 2, 1] }).status).toBe(204)
    expect(names().slice(0, 3)).toEqual([before[2], before[1], before[0]])
  })

  it('answers 404 for an unknown key, 403 for every 13th row, 422 for a bad body', () => {
    expect(call('POST', `${REORDER}/reorder`, { op: 'up', key: 999 }).status).toBe(404)
    expect(call('POST', `${REORDER}/reorder`, { op: 'up', key: 13 }).status).toBe(403)
    expect(call('POST', `${REORDER}/reorder`, { op: 'order', keys: [1] }).status).toBe(422)
    expect(call('POST', `${REORDER}/reorder`, { op: 'up', key: 1, extra: 1 }).status).toBe(422)
    expect(call('POST', `${FULL}/reorder`, { op: 'up', key: 1 }).status).toBe(404)
  })
})

describe('mock reveal', () => {
  it('reveals a synthetic phone for the revealable column only', () => {
    const answer = call('POST', `${FULL}/reveal`, { key: 2, column: 'phone' })
    expect(answer.status).toBe(200)
    const value = (answer.body as { value: { number: string; country: string } }).value
    expect(value.number).toMatch(/^\+[1-9][0-9]{6,14}$/)
    expect(value.number).toBe(rawPhone(tables.find((table) => table.path === '/table/full')!.items[1]!))
    expect(call('POST', `${FULL}/reveal`, { key: 2, column: 'name' }).status).toBe(404)
    expect(call('POST', `${FULL}/reveal`, { key: 999, column: 'phone' }).status).toBe(404)
    expect(call('POST', `${FULL}/reveal`, { key: 13, column: 'phone' }).status).toBe(403)
    expect(call('POST', `${FULL}/reveal`, { key: 2 }).status).toBe(422)
  })

  it('never puts the raw value in the page', () => {
    const page = JSON.stringify(buildPageObject('/table/full'))
    const item = tables.find((table) => table.path === '/table/full')!.items[1]!
    expect(page).not.toContain(rawPhone(item))
  })
})
