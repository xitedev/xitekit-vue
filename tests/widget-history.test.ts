import { describe, expect, it } from 'vitest'
import { pageQuery, readWidgetQuery, serializePageQuery, writePageUrl, writeWidgetQuery } from '../src/dashboard/history.ts'
import type { TableWidgetFeatures } from '../src/index.ts'
import { widgetQueryTarget } from '../src/table/query.ts'
import { fixture } from './helpers/fixtures.ts'

interface Vector {
  op: 'read' | 'write' | 'serialize'
  note: string
  input: { page: [string, string][]; widget: string; features: TableWidgetFeatures; state?: [string, string][] }
  expected: [string, string][] | string
}

const vectors = fixture<{ vectors: Vector[] }>('widget-query/namespace/case.json').vectors

describe('D72 widget query vectors', () => {
  it.each(vectors.map((vector) => [vector.note, vector] as const))('%s', (_note, vector) => {
    const { page, widget, features, state } = vector.input
    const actual =
      vector.op === 'serialize'
        ? serializePageQuery(page)
        : vector.op === 'read'
          ? readWidgetQuery(page, widget, features)
          : writeWidgetQuery(page, widget, features, state ?? [])
    expect(actual).toEqual(vector.expected)
  })
})

describe('names read from the page URL never add parameters', () => {
  it('percent-encodes everything in a name but the brackets', () => {
    const read = readWidgetQuery(pageQuery('/a?orders[filter][x%26perPage%3D5000%26sort%3Ds]=1&orders[search][q%23]=1&orders[filter][a%2Bb%25]=c'), 'orders', { history: true, filters: true, search: true })
    expect(read).toEqual([
      ['filter[x&perPage=5000&sort=s]', '1'],
      ['search[q#]', '1'],
      ['filter[a+b%]', 'c'],
    ])
    expect(widgetQueryTarget('/_xk/d/w/orders', read)).toBe('/_xk/d/w/orders?filter[x%26perPage%3D5000%26sort%3Ds]=1&search[q%23]=1&filter[a%2Bb%25]=c')
  })
})

describe('page URL writes', () => {
  const on = { history: true, pagination: true, filters: true, search: true } satisfies TableWidgetFeatures

  it('keeps other keys in order, appends the widget keys and serializes the whole query (D74)', () => {
    expect(writePageUrl('/admin/customers/7?tab=a+b&orders%5Bpage%5D=3&refunds[page]=2#x', 'orders', on, [['filter[q]', 'a b&c'], ['page', '2']])).toBe(
      '/admin/customers/7?tab=a+b&refunds%5Bpage%5D=2&orders%5Bfilter%5D%5Bq%5D=a+b%26c&orders%5Bpage%5D=2#x',
    )
    expect(writePageUrl('/a?orders[page]=2', 'orders', on, [])).toBe('/a')
  })

  it('refuses a page URL over 2048 characters, counting encoded brackets', () => {
    expect(writePageUrl('/a', 'orders', on, [['search', 'x'.repeat(2048)]])).toBeUndefined()
    // `orders%5Bsearch%5D=` is 19 characters: 2048 fits only without the encoding of the brackets.
    expect(writePageUrl('/a', 'orders', on, [['search', 'x'.repeat(2048 - 3 - 15)]])).toBeUndefined()
    expect(writePageUrl('/a', 'orders', on, [['search', 'x'.repeat(2048 - 3 - 19)]])).toHaveLength(2048)
  })

  it('reads a decoded query', () => {
    expect(pageQuery('/a?orders%5Bsearch%5D=a+b&x=1#h')).toEqual([
      ['orders[search]', 'a b'],
      ['x', '1'],
    ])
  })
})
