/**
 * A dashboard with every chart kind (D78, XIT-167) and one live chart whose
 * answers change on every request. Playground only, not a spec fixture.
 */
type JsonObject = Record<string, unknown>

export const CHARTS_PATH = '/mock/charts'
export const LIVE_CHART_URL = '/_xk/mock/charts/live-requests'

function days(count: number, end = Date.UTC(2026, 11, 6)): string[] {
  return Array.from({ length: count }, (_, index) => new Date(end - (count - 1 - index) * 86_400_000).toISOString().slice(0, 10))
}

function wave(count: number, base: number, swing: number, phase = 0, digits = 0): (number | string)[] {
  return Array.from({ length: count }, (_, index) => {
    const value = base + swing * Math.sin(index / 3 + phase) + (swing / 3) * Math.cos(index / 1.7 + phase)
    return digits === 0 ? Math.round(value) : canonical(value, digits)
  })
}

function canonical(value: number, digits: number): number | string {
  const text = value.toFixed(digits).replace(/0+$/, '').replace(/\.$/, '')
  return text.includes('.') ? text : Number(text)
}

export function chartsDashboard(): JsonObject {
  const month = days(30)
  return {
    $v: 1,
    kind: 'dashboard',
    id: 'mock.charts',
    title: 'Charts',
    description: 'The ten chart kinds of D78, embedded, plus one live chart that refreshes every 15 seconds.',
    grid: { cols: 12 },
    widgets: [
      { type: 'stat', id: 'revenue-total', label: 'Revenue, 30 days', value: { amount: '48210.40', currency: 'USD' }, delta: { direction: 'up', tone: 'success', unit: 'percent', value: '12.4' } },
      { type: 'stat', id: 'orders-total', label: 'Orders', value: 1284 },
      { type: 'stat', id: 'conversion', label: 'Conversion, %', value: '3.8', delta: { direction: 'down', tone: 'danger', unit: 'percent', value: '0.3' } },
      { type: 'stat', id: 'aov', label: 'Average order', value: { amount: '37.55', currency: 'USD' } },
      {
        type: 'chart',
        id: 'revenue',
        title: 'Revenue',
        description: 'Daily revenue against the same days last year.',
        chart: 'line',
        span: 8,
        xType: 'date',
        yLabel: 'USD',
        valueFormat: { style: 'money', currency: 'USD' },
        data: {
          labels: month,
          series: [
            { key: 'this_year', label: 'This year', values: wave(30, 1600, 380, 0, 2) },
            { key: 'last_year', label: 'Last year', values: wave(30, 1350, 260, 1.4, 2).map((value, index) => (index === 11 ? null : value)) },
          ],
        },
      },
      {
        type: 'chart',
        id: 'by-status',
        title: 'Orders by status',
        chart: 'donut',
        span: 4,
        data: {
          labels: ['Delivered', 'Shipped', 'Processing', 'Cancelled', 'Returned'],
          series: [{ key: 'orders', label: 'Orders', values: [812, 241, 139, 58, 34] }],
        },
      },
      {
        type: 'chart',
        id: 'traffic',
        title: 'Traffic by channel',
        chart: 'area',
        stacked: true,
        span: 6,
        xType: 'date',
        xUnit: 'week',
        data: {
          labels: ['2026-10-12', '2026-10-19', '2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30'],
          series: [
            { key: 'search', label: 'Search', values: [4200, 4480, 4310, 4890, 5120, 5040, 5560, 5810] },
            { key: 'direct', label: 'Direct', values: [2100, 2240, 2180, 2350, 2410, 2380, 2520, 2600] },
            { key: 'social', label: 'Social', values: [900, 1150, 1020, 1340, 1610, 1480, 1720, 1950] },
          ],
        },
      },
      {
        type: 'chart',
        id: 'monthly',
        title: 'Orders per month',
        chart: 'bar',
        span: 6,
        xType: 'date',
        xUnit: 'month',
        data: {
          labels: ['2026-06-01', '2026-07-01', '2026-08-01', '2026-09-01', '2026-10-01', '2026-11-01'],
          series: [
            { key: 'online', label: 'Online', values: [820, 910, 870, 1040, 1180, 1290] },
            { key: 'store', label: 'In store', values: [410, 380, 450, 430, 470, 520] },
          ],
        },
      },
      {
        type: 'chart',
        id: 'categories',
        title: 'Top categories',
        chart: 'bar_horizontal',
        span: 4,
        valueFormat: { style: 'money', currency: 'USD' },
        data: {
          labels: ['Brakes', 'Filters', 'Electrical', 'Suspension', 'Lighting'],
          series: [{ key: 'revenue', label: 'Revenue', color: 'info', values: ['14820.5', 9640, '8210.75', 6120, '3980.2'] }],
        },
      },
      {
        type: 'chart',
        id: 'checkout',
        title: 'Checkout funnel',
        chart: 'funnel',
        span: 4,
        data: {
          labels: ['Visited', 'Added to cart', 'Checkout', 'Paid'],
          series: [{ key: 'sessions', label: 'Sessions', values: [33800, 6120, 2210, 1284] }],
        },
      },
      {
        type: 'chart',
        id: 'sla',
        title: 'Orders shipped on time',
        chart: 'gauge',
        span: 4,
        valueFormat: { style: 'percent', decimals: 1 },
        data: { value: '94.6', min: 0, max: 100 },
      },
      {
        type: 'chart',
        id: 'suppliers',
        title: 'Supplier scores',
        chart: 'radar',
        span: 4,
        data: {
          labels: ['Price', 'Speed', 'Quality', 'Stock', 'Support', 'Returns'],
          series: [
            { key: 'north', label: 'North Parts', values: [8, 6, 9, 7, 8, 6] },
            { key: 'east', label: 'East Supply', values: [6, 9, 7, 8, 6, 8] },
          ],
        },
      },
      {
        type: 'chart',
        id: 'price-demand',
        title: 'Price and demand',
        chart: 'scatter',
        span: 4,
        xLabel: 'Price, USD',
        yLabel: 'Units sold',
        data: {
          series: [
            { key: 'brakes', label: 'Brakes', points: [[18, 140], [24, 120], [31, 96], [42, 70], [55, 52], [63, 41], [71, 30]].map(([x, y]) => ({ x, y })) },
            { key: 'filters', label: 'Filters', points: [[6, 260], [9, 230], [12, 180], [15, 150], [19, 110], [24, 80]].map(([x, y]) => ({ x, y })) },
          ],
        },
      },
      {
        type: 'chart',
        id: 'sources',
        title: 'Revenue by source',
        chart: 'pie',
        span: 4,
        valueFormat: { style: 'money', currency: 'USD' },
        data: {
          labels: ['Website', 'Marketplace', 'Phone', 'Store'],
          series: [{ key: 'revenue', label: 'Revenue', values: ['24105.2', '13120.6', 6210, '4774.6'] }],
        },
      },
      {
        type: 'chart',
        id: 'usd-rate',
        title: 'USD/UAH rate (fitted axis)',
        description: 'D108: the axis fits the data instead of starting at zero.',
        chart: 'line',
        span: 4,
        height: 'sm',
        xType: 'date',
        valueFormat: { decimals: 2 },
        data: { labels: month, series: [{ key: 'usd', label: 'USD/UAH', values: wave(30, 42.3, 1.6, 0.5, 2) }] },
      },
      {
        type: 'chart',
        id: 'usd-band',
        title: 'USD/UAH rate (40 to 45.5)',
        description: 'D108: yMin and yMax are the exact axis ends.',
        chart: 'line',
        span: 4,
        height: 'sm',
        xType: 'date',
        yMin: 40,
        yMax: '45.5',
        valueFormat: { decimals: 2 },
        data: { labels: month, series: [{ key: 'usd', label: 'USD/UAH', values: wave(30, 42.3, 1.6, 0.5, 2) }] },
      },
      {
        type: 'chart',
        id: 'unit-price',
        title: 'Price per unit, USD',
        description: 'D108: money ticks follow the currency digits and never repeat.',
        chart: 'line',
        span: 4,
        height: 'sm',
        xType: 'date',
        valueFormat: { style: 'money', currency: 'USD' },
        data: { labels: month, series: [{ key: 'unit', label: 'Unit price', values: wave(30, 0.0055, 0.004, 1, 4) }] },
      },
      { type: 'chart', id: 'live-requests', title: 'Requests per minute (live)', chart: 'line', span: 12, height: 'sm', xType: 'datetime', url: LIVE_CHART_URL, refreshMs: 15_000 },
      {
        type: 'chart',
        id: 'nothing-yet',
        title: 'Returns this week',
        chart: 'bar',
        span: 12,
        height: 'sm',
        data: { labels: ['Mon', 'Tue', 'Wed'], series: [{ key: 'returns', label: 'Returns', values: [null, null, null] }] },
      },
    ],
  }
}

/** The live chart: the last 30 minutes, a new point each minute, values that move with the clock. */
export function liveChartAnswer(now = Date.now()): JsonObject {
  const minute = 60_000
  const end = Math.floor(now / minute) * minute
  const labels = Array.from({ length: 30 }, (_, index) => new Date(end - (29 - index) * minute).toISOString().replace('.000Z', 'Z'))
  const series = (key: string, label: string, base: number, swing: number) => ({
    key,
    label,
    values: labels.map((iso) => Math.round(base + swing * Math.sin(Date.parse(iso) / 420_000) + swing * 0.4 * Math.sin(Date.parse(iso) / 97_000 + key.length))),
  })
  return { labels, series: [series('api', 'API', 320, 80), series('web', 'Web', 190, 50)] }
}
