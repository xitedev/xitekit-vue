import { badgeColor, isIconToken, type BadgeColor } from '../dashboard/cells'
import { isIdentifier } from '../dashboard/model'
import { safeLocalHref } from '../security/href'

/**
 * The `flow` detail block of D228 as the renderer reads it, and its layout.
 * The block is checked whole (the spec's `detailProblems` rules): a block
 * that breaks one is not drawn. Every text is plain text, rendered escaped.
 */

type JsonRecord = Record<string, unknown>

export type FlowState = 'normal' | 'changed' | 'added' | 'removed'
export type FlowDirection = 'right' | 'down'

export interface FlowValueView {
  label: string
  text: string
}

export interface FlowNodeView {
  id: string
  lane?: string
  title: string
  icon?: string
  badges: { text: string; color: BadgeColor }[]
  values: FlowValueView[]
  state: FlowState
  href?: string
  drawer?: { title?: string; rows: FlowValueView[] }
}

export interface FlowEdgeView {
  from: string
  to: string
  label?: string
  state: FlowState
}

export interface FlowView {
  title: string
  description?: string
  direction: FlowDirection
  height: 'sm' | 'md' | 'lg'
  lanes: { id: string; title: string }[]
  nodes: FlowNodeView[]
  edges: FlowEdgeView[]
}

const MAX_NODES = 200
const MAX_LANES = 20
const MAX_EDGES = 400
const MAX_BADGES = 4
const MAX_VALUES = 8
const MAX_DRAWER_ROWS = 50
const MAX_BLOCK_DRAWER_ROWS = 1000
const STATES: ReadonlySet<unknown> = new Set(['normal', 'changed', 'added', 'removed'])
const BLOCK_KEYS = new Set(['type', 'id', 'title', 'description', 'span', 'direction', 'height', 'lanes', 'nodes', 'edges'])
const NODE_KEYS = new Set(['id', 'lane', 'title', 'icon', 'badges', 'values', 'state', 'href', 'drawer'])
const EDGE_KEYS = new Set(['from', 'to', 'label', 'state'])
const COLOR = /^[a-z][a-z0-9-]*$/

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function text(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.length >= 1 && value.length <= max
}

function onlyKeys(value: JsonRecord, keys: ReadonlySet<string>): boolean {
  return Object.keys(value).every((key) => keys.has(key))
}

function readValue(value: unknown): FlowValueView | undefined {
  if (!isRecord(value) || !onlyKeys(value, new Set(['label', 'text'])) || !text(value.label, 80) || typeof value.text !== 'string' || value.text.length > 500) {
    return undefined
  }
  return { label: value.label, text: value.text }
}

function readValues(value: unknown, max: number, min = 0): FlowValueView[] | undefined {
  if (value === undefined && min === 0) {
    return []
  }
  if (!Array.isArray(value) || value.length < min || value.length > max) {
    return undefined
  }
  const out = value.map(readValue)
  return out.every((one) => one !== undefined) ? (out as FlowValueView[]) : undefined
}

function readBadge(value: unknown): FlowNodeView['badges'][number] | undefined {
  if (!isRecord(value) || !onlyKeys(value, new Set(['text', 'color'])) || !text(value.text, 32)) {
    return undefined
  }
  if (value.color !== undefined && (typeof value.color !== 'string' || value.color.length > 32 || !COLOR.test(value.color))) {
    return undefined
  }
  return { text: value.text, color: badgeColor(value.color) }
}

function readState(value: unknown): FlowState | undefined {
  return value === undefined ? 'normal' : STATES.has(value) ? (value as FlowState) : undefined
}

function readNode(value: unknown): FlowNodeView | undefined {
  if (!isRecord(value) || !onlyKeys(value, NODE_KEYS) || !isIdentifier(value.id) || !text(value.title, 120)) {
    return undefined
  }
  if (value.lane !== undefined && !isIdentifier(value.lane)) {
    return undefined
  }
  if (value.icon !== undefined && !isIconToken(value.icon)) {
    return undefined
  }
  const state = readState(value.state)
  const values = readValues(value.values, MAX_VALUES)
  if (state === undefined || values === undefined) {
    return undefined
  }
  if (value.badges !== undefined && (!Array.isArray(value.badges) || value.badges.length > MAX_BADGES)) {
    return undefined
  }
  const badges = ((value.badges ?? []) as unknown[]).map(readBadge)
  if (badges.some((badge) => badge === undefined)) {
    return undefined
  }
  if (value.href !== undefined && value.drawer !== undefined) {
    return undefined
  }
  let href: string | undefined
  if (value.href !== undefined) {
    href = safeLocalHref(value.href)
    if (href === undefined) {
      return undefined
    }
  }
  let drawer: FlowNodeView['drawer']
  if (value.drawer !== undefined) {
    const raw = value.drawer
    if (!isRecord(raw) || !onlyKeys(raw, new Set(['title', 'rows'])) || (raw.title !== undefined && !text(raw.title, 120))) {
      return undefined
    }
    const rows = readValues(raw.rows, MAX_DRAWER_ROWS, 1)
    if (rows === undefined) {
      return undefined
    }
    drawer = { ...(typeof raw.title === 'string' ? { title: raw.title } : {}), rows }
  }
  return {
    id: value.id,
    ...(typeof value.lane === 'string' ? { lane: value.lane } : {}),
    title: value.title,
    ...(typeof value.icon === 'string' ? { icon: value.icon } : {}),
    badges: badges as FlowNodeView['badges'],
    values,
    state,
    ...(href === undefined ? {} : { href }),
    ...(drawer === undefined ? {} : { drawer }),
  }
}

function readEdge(value: unknown): FlowEdgeView | undefined {
  if (!isRecord(value) || !onlyKeys(value, EDGE_KEYS) || !isIdentifier(value.from) || !isIdentifier(value.to)) {
    return undefined
  }
  if (value.label !== undefined && !text(value.label, 80)) {
    return undefined
  }
  const state = readState(value.state)
  if (state === undefined) {
    return undefined
  }
  return { from: value.from, to: value.to, ...(typeof value.label === 'string' ? { label: value.label } : {}), state }
}

/** A `flow` block as a view, or `undefined` when it breaks a rule of D228 (the block is then not drawn). */
export function flowView(block: JsonRecord): FlowView | undefined {
  if (!onlyKeys(block, BLOCK_KEYS) || !text(block.title, 4000)) {
    return undefined
  }
  // Lengths are checked in UTF-16 units: slightly stricter than the schema's code points on astral text.
  if (block.description !== undefined && (typeof block.description !== 'string' || block.description.length > 4000)) {
    return undefined
  }
  if (block.direction !== undefined && block.direction !== 'right' && block.direction !== 'down') {
    return undefined
  }
  if (block.height !== undefined && block.height !== 'sm' && block.height !== 'md' && block.height !== 'lg') {
    return undefined
  }
  if (!Array.isArray(block.nodes) || block.nodes.length < 1 || block.nodes.length > MAX_NODES) {
    return undefined
  }
  const lanes: FlowView['lanes'] = []
  if (block.lanes !== undefined) {
    if (!Array.isArray(block.lanes) || block.lanes.length < 1 || block.lanes.length > MAX_LANES) {
      return undefined
    }
    for (const lane of block.lanes) {
      if (!isRecord(lane) || !onlyKeys(lane, new Set(['id', 'title'])) || !isIdentifier(lane.id) || !text(lane.title, 80) || lanes.some((one) => one.id === lane.id)) {
        return undefined
      }
      lanes.push({ id: lane.id, title: lane.title })
    }
  }
  const nodes: FlowNodeView[] = []
  let drawerRows = 0
  for (const raw of block.nodes) {
    const node = readNode(raw)
    if (node === undefined || nodes.some((one) => one.id === node.id)) {
      return undefined
    }
    // Once lanes are sent every node names one of them; without lanes no node names one.
    if (lanes.length > 0 ? !lanes.some((lane) => lane.id === node.lane) : node.lane !== undefined) {
      return undefined
    }
    drawerRows += node.drawer?.rows.length ?? 0
    nodes.push(node)
  }
  if (drawerRows > MAX_BLOCK_DRAWER_ROWS) {
    return undefined
  }
  const edges: FlowEdgeView[] = []
  if (block.edges !== undefined) {
    if (!Array.isArray(block.edges) || block.edges.length > MAX_EDGES) {
      return undefined
    }
    const ids = new Set(nodes.map((node) => node.id))
    const pairs = new Set<string>()
    for (const raw of block.edges) {
      const edge = readEdge(raw)
      // Identifiers hold no space, so a space joins a pair unambiguously.
      const pair = edge === undefined ? '' : `${edge.from} ${edge.to}`
      if (edge === undefined || edge.from === edge.to || !ids.has(edge.from) || !ids.has(edge.to) || pairs.has(pair)) {
        return undefined
      }
      pairs.add(pair)
      edges.push(edge)
    }
  }
  return {
    title: block.title,
    ...(typeof block.description === 'string' && block.description !== '' ? { description: block.description } : {}),
    direction: block.direction === 'down' ? 'down' : 'right',
    height: (block.height ?? 'md') as FlowView['height'],
    lanes,
    nodes,
    edges,
  }
}

// ---- Layout -------------------------------------------------------------------

export const NODE_WIDTH = 220
const GAP_MAIN = 72
const GAP_CROSS = 20
const LANE_HEAD = 28
const PAD = 16

export interface PlacedNode {
  node: FlowNodeView
  x: number
  y: number
  width: number
  height: number
}

export interface PlacedLane {
  id: string
  title: string
  x: number
  y: number
  width: number
  height: number
}

export interface PlacedEdge {
  edge: FlowEdgeView
  path: string
  labelX: number
  labelY: number
}

export interface FlowLayout {
  width: number
  height: number
  nodes: PlacedNode[]
  lanes: PlacedLane[]
  edges: PlacedEdge[]
}

/** The drawn height of a node: title, badge rows (two badges a row) and values. */
export function nodeHeight(node: FlowNodeView): number {
  const badges = node.badges.length + (node.state === 'normal' ? 0 : 1)
  return 44 + Math.ceil(badges / 2) * 24 + node.values.length * 20
}

/**
 * Ranks along the main direction: the longest path from a node with no
 * incoming edge. Edges that close a cycle (found by a depth-first walk in the
 * order sent) do not count, so cycles are laid out too.
 */
export function flowRanks(view: Pick<FlowView, 'nodes' | 'edges'>): Map<string, number> {
  const outgoing = new Map<string, string[]>(view.nodes.map((node) => [node.id, []]))
  for (const edge of view.edges) {
    outgoing.get(edge.from)!.push(edge.to)
  }
  const back = new Set<string>()
  const mark = new Map<string, 'open' | 'done'>()
  for (const start of view.nodes) {
    if (mark.has(start.id)) {
      continue
    }
    // Iterative walk: 200 nodes would not overflow, but a loop keeps it flat.
    const stack: { id: string; next: number }[] = [{ id: start.id, next: 0 }]
    mark.set(start.id, 'open')
    while (stack.length > 0) {
      const top = stack.at(-1)!
      const targets = outgoing.get(top.id)!
      if (top.next >= targets.length) {
        mark.set(top.id, 'done')
        stack.pop()
        continue
      }
      const target = targets[top.next++]!
      const state = mark.get(target)
      if (state === 'open') {
        back.add(`${top.id} ${target}`)
      } else if (state === undefined) {
        mark.set(target, 'open')
        stack.push({ id: target, next: 0 })
      }
    }
  }
  const forward = view.edges.filter((edge) => !back.has(`${edge.from} ${edge.to}`))
  const incoming = new Map<string, number>(view.nodes.map((node) => [node.id, 0]))
  for (const edge of forward) {
    incoming.set(edge.to, incoming.get(edge.to)! + 1)
  }
  const ranks = new Map<string, number>(view.nodes.map((node) => [node.id, 0]))
  const queue = view.nodes.filter((node) => incoming.get(node.id) === 0).map((node) => node.id)
  while (queue.length > 0) {
    const id = queue.shift()!
    for (const edge of forward) {
      if (edge.from !== id) {
        continue
      }
      ranks.set(edge.to, Math.max(ranks.get(edge.to)!, ranks.get(id)! + 1))
      const left = incoming.get(edge.to)! - 1
      incoming.set(edge.to, left)
      if (left === 0) {
        queue.push(edge.to)
      }
    }
  }
  return ranks
}

/**
 * Lays the graph out: ranks along the main direction (`right`: columns,
 * `down`: rows), lanes as bands across it in the order sent, nodes of one
 * rank and lane stacked in the order sent. Pure arithmetic, no measuring.
 */
export function flowLayout(view: FlowView): FlowLayout {
  const ranks = flowRanks(view)
  const right = view.direction === 'right'
  const laneIds = view.lanes.length > 0 ? view.lanes.map((lane) => lane.id) : ['']
  const laneOf = (node: FlowNodeView) => node.lane ?? ''
  const rankCount = Math.max(0, ...ranks.values()) + 1
  const head = view.lanes.length > 0 ? LANE_HEAD : 0

  // Cells: (lane, rank) → nodes in the order sent.
  const cells = new Map<string, FlowNodeView[]>()
  for (const node of view.nodes) {
    const key = `${laneOf(node)} ${ranks.get(node.id)!}`
    cells.set(key, [...(cells.get(key) ?? []), node])
  }
  const cell = (lane: string, rank: number) => cells.get(`${lane} ${rank}`) ?? []

  const nodes: PlacedNode[] = []
  const lanes: PlacedLane[] = []
  if (right) {
    // Columns are ranks; lanes are rows as tall as their tallest stack.
    const column = (rank: number) => PAD + rank * (NODE_WIDTH + GAP_MAIN)
    let y = PAD
    for (const lane of laneIds) {
      const stacks = Array.from({ length: rankCount }, (_, rank) => cell(lane, rank))
      const tallest = Math.max(0, ...stacks.map((stack) => stack.reduce((sum, node) => sum + nodeHeight(node) + GAP_CROSS, -GAP_CROSS)))
      const bandHeight = head + Math.max(tallest, 0) + 2 * GAP_CROSS
      stacks.forEach((stack, rank) => {
        let top = y + head + GAP_CROSS
        for (const node of stack) {
          nodes.push({ node, x: column(rank), y: top, width: NODE_WIDTH, height: nodeHeight(node) })
          top += nodeHeight(node) + GAP_CROSS
        }
      })
      const title = view.lanes.find((one) => one.id === lane)?.title
      if (title !== undefined) {
        lanes.push({ id: lane, title, x: 0, y, width: 0, height: bandHeight })
      }
      y += bandHeight
    }
    const width = column(rankCount) - GAP_MAIN + PAD
    for (const lane of lanes) {
      lane.width = width
    }
    return withEdges(view, { width, height: y + PAD, nodes, lanes, edges: [] })
  }
  // Down: rows are ranks as tall as their tallest node; lanes are columns as wide as their widest row.
  const rowHeight = Array.from({ length: rankCount }, (_, rank) => Math.max(0, ...view.nodes.filter((node) => ranks.get(node.id) === rank).map(nodeHeight)))
  const rowTop: number[] = []
  let top = PAD + head
  for (let rank = 0; rank < rankCount; rank++) {
    rowTop.push(top)
    top += rowHeight[rank]! + GAP_MAIN
  }
  const height = top - GAP_MAIN + PAD
  let x = PAD
  for (const lane of laneIds) {
    const widest = Math.max(1, ...Array.from({ length: rankCount }, (_, rank) => cell(lane, rank).length))
    const bandWidth = widest * NODE_WIDTH + (widest - 1) * GAP_CROSS + 2 * GAP_CROSS
    for (let rank = 0; rank < rankCount; rank++) {
      cell(lane, rank).forEach((node, index) => {
        nodes.push({ node, x: x + GAP_CROSS + index * (NODE_WIDTH + GAP_CROSS), y: rowTop[rank]!, width: NODE_WIDTH, height: nodeHeight(node) })
      })
    }
    const title = view.lanes.find((one) => one.id === lane)?.title
    if (title !== undefined) {
      lanes.push({ id: lane, title, x, y: 0, width: bandWidth, height })
    }
    x += bandWidth
  }
  return withEdges(view, { width: x + PAD, height, nodes, lanes, edges: [] })
}

function withEdges(view: FlowView, layout: FlowLayout): FlowLayout {
  const at = new Map(layout.nodes.map((placed) => [placed.node.id, placed]))
  const right = view.direction === 'right'
  layout.edges = view.edges.map((edge) => {
    const from = at.get(edge.from)!
    const to = at.get(edge.to)!
    const [x1, y1] = right ? [from.x + from.width, from.y + from.height / 2] : [from.x + from.width / 2, from.y + from.height]
    const [x2, y2] = right ? [to.x, to.y + to.height / 2] : [to.x + to.width / 2, to.y]
    // A backward or same-rank edge bends out further so it does not run through the boxes.
    const reach = Math.max(GAP_MAIN / 2, right ? Math.abs(x2 - x1) / 2 : Math.abs(y2 - y1) / 2)
    const [c1x, c1y, c2x, c2y] = right ? [x1 + reach, y1, x2 - reach, y2] : [x1, y1 + reach, x2, y2 - reach]
    const round = (value: number) => Math.round(value * 10) / 10
    return {
      edge,
      path: `M ${round(x1)} ${round(y1)} C ${round(c1x)} ${round(c1y)} ${round(c2x)} ${round(c2y)} ${round(x2)} ${round(y2)}`,
      // The midpoint of the cubic (t = 0.5).
      labelX: round((x1 + 3 * c1x + 3 * c2x + x2) / 8),
      labelY: round((y1 + 3 * c1y + 3 * c2y + y2) / 8),
    }
  })
  return layout
}

/**
 * The list view's content (D228 item 3): nodes in the order sent, grouped by
 * lane in the order of `lanes`, each with its outgoing edges.
 */
export function flowList(view: FlowView): { lane?: string; title?: string; nodes: { node: FlowNodeView; out: { edge: FlowEdgeView; target: string }[] }[] }[] {
  const titles = new Map(view.nodes.map((node) => [node.id, node.title]))
  const entry = (node: FlowNodeView) => ({ node, out: view.edges.filter((edge) => edge.from === node.id).map((edge) => ({ edge, target: titles.get(edge.to)! })) })
  if (view.lanes.length === 0) {
    return [{ nodes: view.nodes.map(entry) }]
  }
  return view.lanes
    .map((lane) => ({ lane: lane.id, title: lane.title, nodes: view.nodes.filter((node) => node.lane === lane.id).map(entry) }))
    .filter((group) => group.nodes.length > 0)
}
