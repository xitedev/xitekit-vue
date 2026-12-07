import { describe, expect, it } from 'vitest'
import { chartView, compareFigures, isEmptyChart, readChartData, showsLegend } from '../src/chart/model'
import { fixtureDir, refusedFixtureDir } from './helpers/fixtures'

const VALID = fixtureDir('dashboard/defs/chart/valid')
const INVALID = refusedFixtureDir('dashboard/defs/chart/invalid')

describe('chart widget model (D78)', () => {
  it('reads the spec fixture sets in full', () => {
    expect(VALID).toHaveLength(22)
    expect(INVALID).toHaveLength(51)
  })

  it.each(VALID)('accepts %s', (_, widget) => {
    expect(chartView(widget).source).not.toBe('invalid')
  })

  it.each(INVALID)('refuses %s', (_, widget) => {
    expect(chartView(widget).source).toBe('invalid')
  })

  it('checks lazy answers against the widget kind', () => {
    const [, series] = fixtureDir('dashboard/defs/chartWidgetResponse/valid').find(([path]) => path.endsWith('series.json'))!
    const [, gauge] = fixtureDir('dashboard/defs/chartWidgetResponse/valid').find(([path]) => path.endsWith('gauge.json'))!
    expect(readChartData(gauge, { kind: 'gauge', xType: 'category' })?.group).toBe('gauge')
    expect(readChartData(gauge, { kind: 'line', xType: 'category' })).toBeUndefined()
    expect(readChartData(series, { kind: 'gauge', xType: 'category' })).toBeUndefined()
    for (const [path, answer] of refusedFixtureDir('dashboard/defs/chartWidgetResponse/invalid')) {
      for (const kind of ['line', 'gauge', 'scatter', 'pie'] as const) {
        expect(readChartData(answer, { kind, xType: 'category' }), `${path} as ${kind}`).toBeUndefined()
      }
    }
  })

  it('compares long decimals exactly', () => {
    expect(compareFigures('9007199254740993.1', '9007199254740993.01')).toBe(1)
    expect(compareFigures('-0.5', 0)).toBe(-1)
    expect(compareFigures(-2, '-10.5')).toBe(1)
    expect(compareFigures('1.50', '1.5')).toBe(0)
  })

  it('treats a widget with only gaps or a zero total as empty', () => {
    const gaps = readChartData({ labels: ['a', 'b'], series: [{ key: 's', label: 'S', values: [null, null] }] }, { kind: 'line', xType: 'category' })!
    const zeros = readChartData({ labels: ['a', 'b'], series: [{ key: 's', label: 'S', values: [0, 0] }] }, { kind: 'pie', xType: 'category' })!
    expect(isEmptyChart(gaps, 'line')).toBe(true)
    expect(isEmptyChart(zeros, 'pie')).toBe(true)
    expect(isEmptyChart(zeros, 'bar')).toBe(false)
  })

  it('shows a legend for two series or a part-of-whole chart unless told otherwise', () => {
    const line = chartView(VALID.find(([path]) => path.endsWith('/line.json'))![1])
    const pie = chartView(VALID.find(([path]) => path.endsWith('/pie.json'))![1])
    if (line.source !== 'embedded' || pie.source !== 'embedded') throw new Error('fixtures changed')
    expect(showsLegend(pie.spec, pie.data)).toBe(true)
    expect(showsLegend({ ...pie.spec, legend: false }, pie.data)).toBe(false)
    expect(showsLegend(line.spec, line.data)).toBe(line.data.group === 'category' && line.data.series.length >= 2)
  })
})

describe('chart detail blocks (D77)', () => {
  it('leaves out an embedded chart block with no data, keeps a lazy one', async () => {
    const { detailBody } = await import('../src/detail/model')
    const { fixture } = await import('./helpers/fixtures')
    const page = fixture<{ schema: Record<string, unknown> }>('detail/valid/blocks.json') as unknown as Record<string, unknown>
    const schema = ('schema' in page ? page.schema : page) as { blocks: Record<string, unknown>[] }
    const ids = (blocks: Record<string, unknown>[]) => detailBody({ ...schema, blocks } as never)?.blocks?.map((block) => block.id)
    const revenue = schema.blocks.find((block) => block.id === 'revenue')!
    expect(ids(schema.blocks)).toContain('revenue')
    const empty = schema.blocks.map((block) => (block === revenue ? { ...revenue, data: { labels: [], series: [] } } : block))
    expect(ids(empty)).not.toContain('revenue')
    const lazy = schema.blocks.map((block) => {
      if (block !== revenue) return block
      const rest: Record<string, unknown> = { ...revenue, url: '/_xk/items/12/widgets/revenue' }
      delete rest.data
      return rest
    })
    expect(ids(lazy)).toContain('revenue')
  })
})
