// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { XitekitPage, chartView, detailBody, readChartData, type Detail, type SharedProps } from '../src/index.ts'
import { flowLayout, flowList, flowRanks, flowView, type FlowView } from '../src/detail/flow.ts'
import { sumFigures } from '../src/chart/model.ts'
import { waterfallSteps } from '../src/chart/options.ts'
import { fixture, fixtureDir } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

interface PageFixture {
  url: string
  props: { schema: Detail; xk: SharedProps; errors: Record<string, string> }
}

const blocksPage = fixture<PageFixture>('page/valid/detail-blocks.json')
const FLOW = fixture<Detail>('detail/valid/blocks-flow.json')
const flowBlock = () => (FLOW as unknown as { blocks: Record<string, unknown>[] }).blocks.find((block) => block.type === 'flow')!

let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function render(schema: Detail): Promise<Mounted> {
  mounted = await mount(XitekitPage, { ...blocksPage.props, schema }, undefined, blocksPage.url)
  await flush(10)
  return mounted
}

function graph(nodes: string[], edges: [string, string][]): FlowView {
  return {
    title: 'g',
    direction: 'right',
    height: 'md',
    lanes: [],
    nodes: nodes.map((id) => ({ id, title: id, badges: [], values: [], state: 'normal' })),
    edges: edges.map(([from, to]) => ({ from, to, state: 'normal' })),
  }
}

describe('flow block model (D228)', () => {
  it('reads the spec fixture with a flow and a waterfall block', () => {
    const body = detailBody(FLOW)!
    const flow = body.blocks!.find((block) => block.type === 'flow')
    expect(flow?.type === 'flow' && flow.flow.nodes.map((node) => node.id)).toEqual(['market', 'rule-brand', 'rule-floor', 'price'])
    expect(flow?.type === 'flow' && flow.flow.nodes[0]!.drawer?.rows).toHaveLength(2)
    expect(body.blocks!.find((block) => block.id === 'steps')?.type).toBe('widget')
  })

  it.each(fixtureDir('detail/invalid').filter(([path]) => path.includes('/flow-')))('does not draw the flow block of %s', (_path, page) => {
    const body = detailBody(page as unknown as Detail)
    expect(body?.blocks?.some((block) => block.type === 'flow') ?? false).toBe(false)
  })

  it('refuses a node with a lane when no lanes are sent, and an unsafe href', () => {
    const block = structuredClone(flowBlock())
    delete block.lanes
    expect(flowView(block)).toBeUndefined()
    const unsafe = structuredClone(flowBlock()) as { nodes: Record<string, unknown>[] }
    unsafe.nodes[2]!.href = 'javascript:alert(1)'
    expect(flowView(unsafe as Record<string, unknown>)).toBeUndefined()
  })

  it('ranks by the longest path and lays cycles out', () => {
    const ranks = flowRanks(graph(['a', 'b', 'c', 'd'], [['a', 'b'], ['b', 'c'], ['a', 'c'], ['c', 'a'], ['d', 'c']]))
    expect(Object.fromEntries(ranks)).toEqual({ a: 0, b: 1, c: 2, d: 0 })
  })

  it('places nodes without overlap in both directions', () => {
    for (const direction of ['right', 'down'] as const) {
      const view = { ...flowView(flowBlock())!, direction }
      const layout = flowLayout(view)
      expect(layout.nodes).toHaveLength(4)
      for (const a of layout.nodes) {
        expect(a.x + a.width).toBeLessThanOrEqual(layout.width)
        expect(a.y + a.height).toBeLessThanOrEqual(layout.height)
        for (const b of layout.nodes) {
          if (a !== b) {
            const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y
            expect(apart, `${a.node.id} / ${b.node.id} ${direction}`).toBe(true)
          }
        }
      }
      expect(layout.edges.map((edge) => edge.path.startsWith('M '))).toEqual([true, true, true])
    }
  })

  it('lists nodes as sent, grouped by lane, with outgoing edges', () => {
    const groups = flowList(flowView(flowBlock())!)
    expect(groups.map((group) => group.title)).toEqual(['Inputs', 'Rules', 'Result'])
    expect(groups[0]!.nodes[0]!.out).toEqual([{ edge: { from: 'market', to: 'rule-brand', label: 'median', state: 'normal' }, target: 'Brand coefficient' }])
  })
})

describe('flow block rendering (D228)', () => {
  it('draws nodes with state labels, a link, a drawer that returns focus, and a list view', async () => {
    const root = (await render(FLOW)).root
    const block = root.querySelector('[data-xk="detail-flow"]')!
    expect(block.querySelectorAll('[data-xk="flow-node"]')).toHaveLength(4)
    expect(block.querySelector('[data-xk-node="rule-floor"]')?.tagName).toBe('A')
    expect(block.querySelector('[data-xk-node="rule-floor"]')?.getAttribute('href')).toBe('/rules/7')
    expect(block.querySelector('[data-xk-node="rule-brand"] [data-xk="flow-state"]')?.textContent).toContain('Changed')
    expect(block.querySelector('[data-xk-node="price"]')?.getAttribute('tabindex')).toBe('0')
    expect(block.querySelectorAll('[data-xk="flow-edge"]')).toHaveLength(3)
    // Node ids never stand alone as DOM ids.
    for (const id of ['market', 'rule-brand', 'rule-floor', 'price']) {
      expect(document.getElementById(id)).toBeNull()
    }

    const market = block.querySelector<HTMLButtonElement>('[data-xk-node="market"]')!
    expect(market.tagName).toBe('BUTTON')
    market.focus()
    market.click()
    await flush(10)
    const drawer = document.querySelector('[data-xk="flow-drawer"]')
    expect(drawer?.textContent).toContain('Offers used')
    expect(drawer?.textContent).toContain('Seller A')
    document.querySelector<HTMLButtonElement>('[data-xk="flow-drawer"] button[aria-label="Close"]')!.click()
    await flush(20)
    expect(document.querySelector('[data-xk="flow-drawer"]')).toBeNull()
    expect(document.activeElement).toBe(market)

    block.querySelector<HTMLButtonElement>('[data-xk="flow-toggle"]')!.click()
    await flush()
    const list = block.querySelector('[data-xk="flow-list"]')!
    expect(block.querySelector('[data-xk="flow-graph"]')).toBeNull()
    expect([...list.querySelectorAll('h3')].map((h) => h.textContent?.trim())).toEqual(['Inputs', 'Rules', 'Result'])
    expect(list.querySelector('[data-xk-node="rule-floor"] [data-xk="flow-list-edge"]')?.textContent).toContain('Recommended price')
    expect(list.querySelector('[data-xk-node="rule-floor"] [data-xk="flow-list-edge"]')?.textContent).toContain('Added')
  })

  it('closes the drawer on Escape, names edge states in text and dash, and keeps the list keyboard-reachable', async () => {
    const schema = structuredClone(FLOW) as unknown as { blocks: { type: string; edges?: { state?: string; label?: string }[] }[] }
    const flow = schema.blocks.find((block) => block.type === 'flow')!
    flow.edges![0]!.state = 'changed'
    flow.edges![1]!.state = 'removed'
    delete flow.edges![1]!.label
    const root = (await render(schema as unknown as Detail)).root
    const block = root.querySelector('[data-xk="detail-flow"]')!
    const edges = [...block.querySelectorAll('[data-xk="flow-edge"]')]
    expect(edges[0]!.querySelector('path')?.getAttribute('stroke-dasharray')).toBe('8 3 2 3')
    expect(edges[0]!.querySelector('text')?.textContent).toContain('(Changed)')
    expect(edges[1]!.querySelector('path')?.getAttribute('stroke-dasharray')).toBe('6 4')
    expect(edges[1]!.querySelector('text')?.textContent).toBe('Removed')
    // A link or button keeps its own content as its name; only the plain node is labelled.
    expect(block.querySelector('[data-xk-node="rule-floor"]')?.hasAttribute('aria-label')).toBe(false)
    expect(block.querySelector('[data-xk-node="market"]')?.hasAttribute('aria-label')).toBe(false)
    expect(block.querySelector('[data-xk-node="price"]')?.getAttribute('aria-label')).toBeTruthy()

    const market = block.querySelector<HTMLButtonElement>('[data-xk-node="market"]')!
    market.focus()
    market.click()
    await flush(10)
    const drawer = document.querySelector<HTMLElement>('[data-xk="flow-drawer"]')!
    expect(drawer.textContent).toContain('Seller A')
    drawer.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush(20)
    expect(document.querySelector('[data-xk="flow-drawer"]')).toBeNull()
    expect(document.activeElement).toBe(market)

    block.querySelector<HTMLButtonElement>('[data-xk="flow-toggle"]')!.click()
    await flush()
    const list = block.querySelector('[data-xk="flow-list"]')!
    expect(list.getAttribute('tabindex')).toBe('0')
    expect(list.getAttribute('role')).toBe('region')
    expect(list.getAttribute('aria-labelledby')).toBe('xk-flow-decision-title')
  })

  it('draws a flow without lanes, top to bottom', async () => {
    const schema = structuredClone(FLOW) as unknown as { blocks: { type: string; direction?: string; lanes?: unknown; nodes?: { lane?: string }[] }[] }
    const flow = schema.blocks.find((block) => block.type === 'flow')!
    flow.direction = 'down'
    delete flow.lanes
    for (const node of flow.nodes!) delete node.lane
    const root = (await render(schema as unknown as Detail)).root
    const block = root.querySelector('[data-xk="detail-flow"]')!
    expect(block.querySelectorAll('[data-xk="flow-lane"]')).toHaveLength(0)
    const top = (id: string) => Number.parseFloat(block.querySelector<HTMLElement>(`[data-xk-node="${id}"]`)!.style.top)
    expect(top('market')).toBeLessThan(top('price'))
  })

  it('renders server text as text, never markup', async () => {
    const schema = structuredClone(FLOW) as unknown as { blocks: { type: string; nodes?: { title: string; values?: { label: string; text: string }[] }[] }[] }
    const flow = schema.blocks.find((block) => block.type === 'flow')!
    flow.nodes![0]!.title = '<img src=x onerror=alert(1)>'
    flow.nodes![0]!.values![0]!.text = '<b>bold</b>'
    const root = (await render(schema as unknown as Detail)).root
    expect(root.querySelector('[data-xk="detail-flow"] img')).toBeNull()
    expect(root.querySelector('[data-xk="detail-flow"] b')).toBeNull()
    expect(root.querySelector('[data-xk-node="market"]')?.textContent).toContain('<img src=x onerror=alert(1)>')
  })
})

describe('waterfall chart (D228)', () => {
  it('sums figures exactly', () => {
    expect(sumFigures([100, '12.5', '-8.25'])).toBe('104.25')
    expect(sumFigures(['0.1', '0.2'])).toBe('0.3')
    expect(sumFigures(['-0.25', '0.05'])).toBe('-0.2')
    expect(sumFigures(['0.5', '0.5'])).toBe('1')
    expect(sumFigures([5, '0.5', '-10'])).toBe('-4.5')
    expect(sumFigures(['0.25', '-0.25'])).toBe('0')
    expect(sumFigures([])).toBe('0')
  })

  it('reads lazy answers only as a waterfall, totals checked exactly', () => {
    const [, answer] = fixtureDir('dashboard/defs/chartWidgetResponse/valid').find(([path]) => path.endsWith('waterfall.json'))!
    expect(readChartData(answer, { kind: 'waterfall', xType: 'category' })).toMatchObject({ totals: [3, 5] })
    expect(readChartData(answer, { kind: 'bar', xType: 'category' })).toBeUndefined()
    for (const name of ['waterfall-wrong-total.json', 'waterfall-negative-total-index.json']) {
      const [, refused] = fixtureDir('dashboard/defs/chartWidgetResponse/invalid').find(([path]) => path.endsWith(name))!
      expect(readChartData(refused, { kind: 'waterfall', xType: 'category' }), name).toBeUndefined()
    }
  })

  it('steps across zero and ends on a negative total', () => {
    const data = readChartData(
      { labels: ['Start', 'Drop', 'Back', 'Net'], series: [{ key: 'price', label: 'Price', values: [5, '-12.5', 2, '-5.5'] }], totals: [3] },
      { kind: 'waterfall', xType: 'category' },
    )
    if (data?.group !== 'category') throw new Error('refused')
    expect(waterfallSteps(data).map((step) => [step.kind, step.start, step.end])).toEqual([
      ['increase', 0, 5],
      ['decrease', 5, -7.5],
      ['increase', -7.5, -5.5],
      ['total', 0, -5.5],
    ])
    expect(readChartData({ labels: ['A', 'B'], series: [{ key: 'price', label: 'Price', values: ['-1.5', '-1.5'] }], totals: [1] }, { kind: 'waterfall', xType: 'category' })).toBeDefined()
    expect(readChartData({ labels: ['A', 'B'], series: [{ key: 'price', label: 'Price', values: ['-1.5', '-1.49'] }], totals: [1] }, { kind: 'waterfall', xType: 'category' })).toBeUndefined()
  })

  it('steps from the previous end, totals from zero', () => {
    const [, widget] = fixtureDir('dashboard/defs/chart/valid').find(([path]) => path.endsWith('/waterfall.json'))!
    const view = chartView(widget)
    if (view.source !== 'embedded' || view.data.group !== 'category') throw new Error('fixture changed')
    const steps = waterfallSteps(view.data)
    expect(steps.map((step) => [step.kind, step.start, step.end])).toEqual([
      ['increase', 0, 100],
      ['increase', 100, 112.5],
      ['decrease', 112.5, 104.25],
      ['total', 0, 104.25],
      ['decrease', 104.25, 104],
      ['total', 0, 104],
    ])
  })

  it('offers the table with totals marked', async () => {
    const root = (await render(FLOW)).root
    root.querySelector<HTMLButtonElement>('[data-xk-block="steps"] button[aria-pressed]')!.click()
    await flush()
    const rows = [...root.querySelectorAll('[data-xk-block="steps"] [data-xk="chart-table"] tbody tr')].map((row) => row.textContent?.replace(/\s+/g, ' ').trim())
    expect(rows).toHaveLength(6)
    expect(rows[3]).toContain('Subtotal (Total)')
    expect(rows[1]).toContain('12.50')
  })
})
