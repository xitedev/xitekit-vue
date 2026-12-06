import { describe, expect, it } from 'vitest'
import { pageQuery, readWidgetQuery, writePageUrl, writeWidgetQuery } from '../src/dashboard/history.ts'
import type { TableWidgetFeatures } from '../src/index.ts'
import { fixture } from './helpers/fixtures.ts'

interface Vector {
  op: 'read' | 'write'
  note: string
  input: { page: [string, string][]; widget: string; features: TableWidgetFeatures; state?: [string, string][] }
  expected: [string, string][]
}

const vectors = fixture<{ vectors: Vector[] }>('widget-query/namespace/case.json').vectors

describe('D72 widget query vectors', () => {
  it.each(vectors.map((vector) => [vector.note, vector] as const))('%s', (_note, vector) => {
    const { page, widget, features, state } = vector.input
    const actual = vector.op === 'read' ? readWidgetQuery(page, widget, features) : writeWidgetQuery(page, widget, features, state ?? [])
    expect(actual).toEqual(vector.expected)
  })
})

describe('page URL writes', () => {
  const on = { history: true, pagination: true, filters: true, search: true } satisfies TableWidgetFeatures

  it('keeps other keys as received and appends the widget keys', () => {
    expect(writePageUrl('/admin/customers/7?tab=a+b&orders%5Bpage%5D=3&refunds[page]=2#x', 'orders', on, [['filter[q]', 'a b&c'], ['page', '2']])).toBe(
      '/admin/customers/7?tab=a+b&refunds[page]=2&orders[filter][q]=a%20b%26c&orders[page]=2#x',
    )
    expect(writePageUrl('/a?orders[page]=2', 'orders', on, [])).toBe('/a')
  })

  it('refuses a page URL over 2048 characters', () => {
    expect(writePageUrl('/a', 'orders', on, [['search', 'x'.repeat(2048)]])).toBeUndefined()
  })

  it('reads a decoded query', () => {
    expect(pageQuery('/a?orders%5Bsearch%5D=a+b&x=1#h')).toEqual([
      ['orders[search]', 'a b'],
      ['x', '1'],
    ])
  })
})
