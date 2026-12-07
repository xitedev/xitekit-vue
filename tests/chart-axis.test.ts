import { describe, expect, it } from 'vitest'
import { fitAxis, tickLabels, type AxisInput } from '../src/chart/axis'
import { chartView } from '../src/chart/model'
import { chartOption } from '../src/chart/options'
import type { ChartFormat } from '../src/chart/model'
import { fixtureDir } from './helpers/fixtures'

const RATES = [41.52, 41.87, 42.1, 41.95]

function axis(input: Partial<AxisInput> & Pick<AxisInput, 'values'>) {
  const fitted = fitAxis({ mode: 'auto', intervals: 5, ...input })
  if (fitted === undefined) throw new Error('no axis')
  return fitted
}

function labels(input: Partial<AxisInput> & Pick<AxisInput, 'values'>, format: ChartFormat = { style: 'number' }) {
  return tickLabels(axis(input), format, 'en')
}

function expectDistinct(list: string[]) {
  expect(new Set(list).size, list.join(' | ')).toBe(list.length)
  expect(list.length).toBeGreaterThanOrEqual(2)
}

describe('fitted value axis (D108)', () => {
  it('fits a rate line instead of starting at zero', () => {
    const fitted = axis({ values: RATES, decimals: 2 })
    expect(fitted.min).toBeGreaterThan(41)
    expect(fitted.min).toBeLessThanOrEqual(41.52)
    expect(fitted.max).toBeGreaterThanOrEqual(42.1)
    expect(fitted.max).toBeLessThan(43)
    expectDistinct(labels({ values: RATES, decimals: 2 }, { style: 'number', decimals: 2 }))
  })

  it('never runs to zero for its own sake, and keeps all-positive data at or above zero', () => {
    expect(axis({ values: [3, 100] }).min).toBeGreaterThanOrEqual(0)
    expect(axis({ values: [-100, -3] }).max).toBeLessThanOrEqual(0)
    const crossing = axis({ values: [-5, 40] })
    expect(crossing.min).toBeLessThan(-5)
    expect(crossing.max).toBeGreaterThan(40)
  })

  it('ends exactly at a sent bound and never clips data', () => {
    const band = axis({ values: RATES, min: 40, max: 45.5 })
    expect([band.min, band.max]).toEqual([40, 45.5])
    expect(band.ticks.every((tick) => tick >= 40 && tick <= 45.5)).toBe(true)
    const outside = axis({ values: [38, 47], min: 40, max: 45.5 })
    expect(outside.min).toBeLessThanOrEqual(38)
    expect(outside.max).toBeGreaterThanOrEqual(47)
    const onlyMax = axis({ values: RATES, max: 50 })
    expect(onlyMax.max).toBe(50)
    expect(onlyMax.min).toBeGreaterThan(30)
    expect(onlyMax.min).toBeLessThanOrEqual(41.52)
  })

  it('keeps zero with `zero`, and ends at its yMax', () => {
    const percent = axis({ values: [12, 64], mode: 'zero', max: 100 })
    expect([percent.min, percent.max]).toEqual([0, 100])
    const mixed = axis({ values: [-3, 8], mode: 'zero' })
    expect(mixed.min).toBeLessThan(-3)
    expect(mixed.max).toBeGreaterThan(8)
    expect(axis({ values: [-8, -3], mode: 'zero' }).max).toBe(0)
  })

  it('widens a flat line around its value, and 0 alone to 0–1', () => {
    const flat = axis({ values: [42, 42] })
    expect(flat.min).toBeLessThan(42)
    expect(flat.max).toBeGreaterThan(42)
    expect(flat.min).toBeGreaterThan(0)
    expect(axis({ values: [0] })).toMatchObject({ min: 0, max: 1 })
  })

  it('ties the tick step to `decimals`: 41 to 45 with no decimals never repeats a label', () => {
    const fitted = axis({ values: [41, 42.5, 45], decimals: 0 })
    expect(fitted.ticks.every(Number.isInteger)).toBe(true)
    expectDistinct(labels({ values: [41, 42.5, 45], decimals: 0 }, { style: 'number', decimals: 0 }))
  })

  it('picks the fewest digits that keep labels apart without decimals', () => {
    const list = labels({ values: [41.5, 42, 42.5] })
    expectDistinct(list)
    expect(list).toContain('42')
    expect(list.some((label) => label.endsWith('.5'))).toBe(true)
  })

  it('shows more digits on the axis alone when decimals cannot give two ticks', () => {
    const fitted = axis({ values: [41.5], min: 41.2, max: 41.8, decimals: 0 })
    expect([fitted.min, fitted.max]).toEqual([41.2, 41.8])
    expect(fitted.ticks.length).toBeGreaterThanOrEqual(2)
    expectDistinct(labels({ values: [41.5], min: 41.2, max: 41.8, decimals: 0 }, { style: 'number', decimals: 0 }))
  })

  it('never reads "$0" for cents: money ticks follow the currency digits', () => {
    const values = [0.001, 0.004, 0.01]
    const list = labels({ values, decimals: 2 }, { style: 'money', currency: 'USD' })
    expectDistinct(list)
    expect(list).not.toContain('$0')
  })

  it('uses compact notation only while it keeps ticks distinct', () => {
    expectDistinct(labels({ values: [100_000, 100_400] }))
    expect(labels({ values: [0, 2_000_000] })).toContain('2M')
  })

  it('never rounds a compact label to another value', () => {
    expect(tickLabels({ ticks: [0, 500_000, 1_000_000, 1_500_000], digits: 0 }, { style: 'money', currency: 'USD' }, 'en')).toEqual(['$0', '$500K', '$1M', '$1.5M'])
    expect(tickLabels({ ticks: [0, 12_500], digits: 0 }, { style: 'number' }, 'en')).toEqual(['0', '12.5K'])
  })

  it('draws bars without a margin past their data', () => {
    expect(axis({ values: [20, 100, 60], mode: 'zero', margin: false })).toMatchObject({ min: 0, max: 100 })
  })

  it('ends at a zero bound for all-zero data, and keeps tiny values on an open axis', () => {
    expect(axis({ values: [0], max: 0 })).toMatchObject({ min: -1, max: 0 })
    const tiny = axis({ values: [0, 1e-16] })
    expect(tiny.max).toBeGreaterThan(tiny.min)
    expect(fitAxis({ values: [1, 2], max: Infinity, mode: 'auto', intervals: 5 })).toBeUndefined()
  })
})

describe('chart options with a fitted axis', () => {
  const context = { locale: 'en', theme: { tokens: {}, text: '#000', muted: '#666', border: '#ccc', grid: '#eee', background: '#fff', hover: '#f5f5f5', decal: '#000', onColor: '#fff', font: 'sans-serif', palette: ['#00f'] }, still: true, narrow: false } as never
  const valid = fixtureDir('dashboard/defs/chart/valid')

  function yAxisOf(name: string) {
    const view = chartView(valid.find(([path]) => path.endsWith(`/${name}.json`))![1])
    if (view.source !== 'embedded') throw new Error(`${name} is not embedded`)
    return chartOption(view.spec, view.data, context).yAxis as { min: number; max: number; axisLabel: { customValues: number[]; formatter: (value: number) => string } }
  }

  it('draws the D108 fixtures on their own axes', () => {
    expect(yAxisOf('line-auto-scale').min).toBeGreaterThan(40)
    expect(yAxisOf('line-y-bounds')).toMatchObject({ min: 40, max: 45.5 })
    const zero = yAxisOf('line-zero-y-max')
    expect(zero.min).toBe(0)
    for (const name of ['line-auto-scale', 'line-y-bounds', 'line-y-max-only', 'line-zero-y-max', 'line-zero-mixed-signs', 'line-negative-y-min', 'scatter-y-zero', 'scatter-y-bounds']) {
      const { axisLabel } = yAxisOf(name)
      expectDistinct(axisLabel.customValues.map(axisLabel.formatter))
    }
  })

  it('keeps zero on bars', () => {
    const bar = chartView(valid.find(([path]) => path.endsWith('/bar-money.json'))![1])
    if (bar.source !== 'embedded') throw new Error('bar-money is not embedded')
    const option = chartOption(bar.spec, bar.data, context) as { xAxis: { min?: number }; yAxis: { min?: number } }
    const value = bar.spec.kind === 'bar_horizontal' ? option.xAxis : option.yAxis
    expect(value.min).toBe(0)
  })
})
