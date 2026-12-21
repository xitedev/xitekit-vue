import { isMasked } from '../security/masked'
import { badgeColor, isIconToken, mediaUrl, type BadgeColor, type CellView } from '../dashboard/cells'
import { gridCols, isIdentifier, widgetSpan, widgetView, type WidgetView } from '../dashboard/model'
import { chartView, isEmptyChart } from '../chart/model'
import { safeLocalHref } from '../security/href'
import { isName } from '../table/query'
import { readActivityMore, type ActivityMore } from './activity'
import { flowView, type FlowView } from './flow'
import type { Cell, Column, Detail } from '../spec'

/**
 * Model of a detail page (D54): the sections and items the renderer can
 * show, checked once. Values are table cells (`table-data.schema.json#/$defs/cell`)
 * and go through `cellView` with a column made up from the cell itself, so a
 * value looks the same on the list and on the record.
 */

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function plainText(value: unknown): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined
}

export interface DetailItemView {
  name: string
  label: string
  /** Columns the item covers, within its section's `columns`. */
  span: number
  /** The column the value is formatted with (`badge` with a color, `media` with media, else `text`). */
  column: Partial<Column> & Pick<Column, 'type' | 'name'>
  cell: Cell
  masked: boolean
}

export interface DetailSectionView {
  id: string
  title?: string
  description?: string
  columns: number
  items: DetailItemView[]
}

/** The column a detail value is formatted with: the cell decides, as the list's column would. */
export function itemColumn(name: string, cell: JsonRecord): DetailItemView['column'] {
  if (Array.isArray(cell.media)) {
    // Several images show as a gallery (up to the media column's limit of 12), one as a single image.
    return cell.media.length > 1 ? { name, type: 'media', display: 'gallery', count: Math.min(cell.media.length, 12) } : { name, type: 'media' }
  }
  if (cell.color !== undefined) {
    return { name, type: 'badge' }
  }
  return { name, type: 'text' }
}

function columnsOf(section: JsonRecord, count: number): number {
  const columns = section.columns
  if (typeof columns === 'number' && Number.isInteger(columns) && columns >= 1 && columns <= 4) {
    return columns
  }
  // Without `columns` the renderer picks: two for a section with several values.
  return count > 1 ? 2 : 1
}

type Names = Set<string>

/** Items of a section, a fields block or the header meta; `undefined` when a name repeats one already on the page. */
function readItems(raw: unknown[], columns: number, names: Names, spans: boolean): DetailItemView[] | undefined {
  const items: DetailItemView[] = []
  for (const item of raw.filter(isRecord)) {
    const name = plainText(item.name)
    const label = plainText(item.label)
    if (name === undefined || label === undefined || !isRecord(item.value)) {
      continue
    }
    if (names.has(name)) {
      return undefined
    }
    names.add(name)
    const span = spans && typeof item.span === 'number' && Number.isInteger(item.span) && item.span >= 1 ? Math.min(item.span, columns) : 1
    items.push({ name, label, span, column: itemColumn(name, item.value), cell: item.value as Cell, masked: isMasked(item.value.masked) })
  }
  return items
}

/** A section or a `fields` block as a section view; `null` when skipped, `undefined` on a repeated name. */
function readSection(section: unknown, names: Names): DetailSectionView | null | undefined {
  if (!isRecord(section) || plainText(section.id) === undefined || !Array.isArray(section.items)) {
    return null
  }
  const columns = columnsOf(section, section.items.filter(isRecord).length)
  const items = readItems(section.items, columns, names, true)
  if (items === undefined) {
    return undefined
  }
  return items.length > 0 ? { id: section.id as string, title: plainText(section.title), description: plainText(section.description), columns, items } : null
}

/**
 * The sections to show, or `undefined` when the payload breaks a rule the
 * renderer depends on: a `sections` list is missing, or two items share a
 * `name` (the name is the reveal `column`, so a reveal would be ambiguous).
 * A malformed section or item is skipped; a section left without items is
 * not shown.
 */
export function detailSections(schema: Detail, names: Names = new Set()): DetailSectionView[] | undefined {
  if (!Array.isArray(schema.sections)) {
    return undefined
  }
  const out: DetailSectionView[] = []
  for (const section of schema.sections as unknown[]) {
    const view = readSection(section, names)
    if (view === undefined) {
      return undefined
    }
    if (view !== null) {
      out.push(view)
    }
  }
  return out
}

// Tailwind needs literal class names. Narrow screens get one column.
const SECTION_COLS: Record<number, string> = {
  1: 'sm:grid-cols-1',
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-3',
  4: 'sm:grid-cols-4',
}
const ITEM_SPANS: Record<number, string> = {
  1: 'sm:col-span-1',
  2: 'sm:col-span-2',
  3: 'sm:col-span-3',
  4: 'sm:col-span-4',
}

export function sectionClass(columns: number): string {
  return SECTION_COLS[columns] ?? SECTION_COLS[1]!
}

export function itemClass(span: number): string {
  return ITEM_SPANS[span] ?? ITEM_SPANS[1]!
}

/** Reveal of masked values in a fields block: the caller owns the request and the revealed text (memory only). */
export interface FieldsReveal {
  /** The revealed text of an item, if shown. */
  shown: (item: DetailItemView) => string | undefined
  loading: (item: DetailItemView) => boolean
  toggle: (item: DetailItemView) => void
}

/** A value with nothing to show (the block shows a dash): no text, link, items, media or icon. */
export function isEmptyView(view: CellView): boolean {
  return (
    !view.masked &&
    view.text === '' &&
    view.href === undefined &&
    !(view.items !== undefined && view.items.length > 0) &&
    !(view.more !== undefined && view.more > 0) &&
    !(view.media !== undefined && view.media.length > 0) &&
    view.icon === undefined
  )
}

// ---- D77: blocks, header status and meta ------------------------------------

export interface DetailMediaView {
  /** Raster images show inline; every other file is a download link with its name and size. */
  kind: 'image' | 'file'
  url: string
  /** The picture shown for an image: its checked thumbnail, else the image itself. */
  src: string
  name: string
  size?: number
}

export interface DetailActivityView {
  at: string
  text: string
  actor?: string
  icon?: string
  color: BadgeColor
}

/** One item of a `changes` block (D249 item 10): a masked field, or its values as display text. */
export type DetailChangeView =
  | { name: string; label: string; masked: true }
  | { name: string; label: string; masked: false; old: string | null; new: string | null }

export type ChangeEvent = 'created' | 'updated' | 'deleted'

interface BlockBase {
  id: string
  /** Grid columns the block covers (D77 item 3). */
  span: number
}

interface HeadedBlock extends BlockBase {
  title?: string
  description?: string
}

export type DetailBlockView =
  | (BlockBase & { type: 'fields'; section: DetailSectionView })
  | (BlockBase & { type: 'widget'; widget: WidgetView; title?: string })
  | (HeadedBlock & { type: 'media'; items: DetailMediaView[] })
  | (HeadedBlock & { type: 'activity'; items: DetailActivityView[]; href?: string; more?: ActivityMore })
  | (HeadedBlock & { type: 'changes'; event: ChangeEvent; items: DetailChangeView[] })
  | (BlockBase & { type: 'flow'; flow: FlowView })
  | (HeadedBlock & { type: 'component'; component: string; props: Record<string, unknown>; block: Record<string, unknown> })

export interface DetailBody {
  /** The header's status badge (D77 item 4). */
  status?: { text: string; color: BadgeColor }
  /** The header's labelled values, without spans. */
  meta: DetailItemView[]
  /** Exactly one of `sections` (D54) and `blocks` (D77). */
  sections?: DetailSectionView[]
  blocks?: DetailBlockView[]
}

// Shown inline: the raster types the server may serve inline (docs/security.md §4).
const RASTER_MIME = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif'])
// The lists' bounds (D77): longer lists are cut, not refused.
const MAX_ITEMS = 100
const MAX_META = 6

function mediaView(item: unknown): DetailMediaView | undefined {
  if (!isRecord(item)) {
    return undefined
  }
  const url = mediaUrl(item.url)
  if (url === undefined) {
    return undefined
  }
  const name = typeof item.name === 'string' ? item.name : ''
  // Only a declared raster type shows inline; without `mime` the item is a file link.
  const raster = typeof item.mime === 'string' && RASTER_MIME.has(item.mime)
  const size = typeof item.size === 'number' && Number.isSafeInteger(item.size) && item.size >= 0 ? item.size : undefined
  return { kind: raster ? 'image' : 'file', url, src: (raster ? mediaUrl(item.thumbnail) : undefined) ?? url, name, ...(size === undefined ? {} : { size }) }
}

function activityView(entry: unknown): DetailActivityView | undefined {
  if (!isRecord(entry) || typeof entry.at !== 'string' || plainText(entry.text) === undefined) {
    return undefined
  }
  return {
    at: entry.at,
    text: entry.text as string,
    ...(plainText(entry.actor) === undefined ? {} : { actor: entry.actor as string }),
    ...(isIconToken(entry.icon) ? { icon: entry.icon } : {}),
    color: badgeColor(entry.color),
  }
}

const CHANGE_EVENTS: readonly ChangeEvent[] = ['created', 'updated', 'deleted']
// D249 item 10: at most 200 items, a value at most 1000 code points.
const MAX_CHANGES = 200
const MAX_CHANGE_TEXT = 1000

function changeText(value: unknown): string | null | undefined {
  if (value === null || value === undefined) {
    return null
  }
  if (typeof value !== 'string') {
    return undefined
  }
  const points = Array.from(value)
  return points.length > MAX_CHANGE_TEXT ? `${points.slice(0, MAX_CHANGE_TEXT - 1).join('')}…` : value
}

function changeView(item: unknown, event: ChangeEvent): DetailChangeView | undefined {
  if (!isRecord(item) || !isName(item.name) || plainText(item.label) === undefined) {
    return undefined
  }
  const name = item.name as string
  const label = item.label as string
  // A masked item never shows a value, whatever else it carries; any `masked` member counts.
  if (item.masked !== undefined) {
    return { name, label, masked: true }
  }
  const old = event === 'created' ? null : changeText(item.old)
  const value = event === 'deleted' ? null : changeText(item.new)
  return old === undefined || value === undefined ? undefined : { name, label, masked: false, old, new: value }
}

/** A `changes` block (D249): `null` (left out) for an unknown event, a malformed item or a repeated name. */
function changesView(block: JsonRecord, head: HeadedBlock): DetailBlockView | null {
  const event = CHANGE_EVENTS.find((known) => known === block.event)
  if (event === undefined || !Array.isArray(block.items) || block.items.length > MAX_CHANGES) {
    return null
  }
  const items: DetailChangeView[] = []
  const seen = new Set<string>()
  for (const raw of block.items) {
    const item = changeView(raw, event)
    if (item === undefined || seen.has(item.name)) {
      return null
    }
    seen.add(item.name)
    items.push(item)
  }
  return { ...head, type: 'changes', event, items }
}

function jsonCopy(value: unknown): Record<string, unknown> {
  return isRecord(value) ? (JSON.parse(JSON.stringify(value)) as Record<string, unknown>) : {}
}

/** One block as a view; `null` when skipped (malformed or empty), `undefined` on a repeated item name. */
function blockView(block: unknown, cols: number, names: Names): DetailBlockView | null | undefined {
  if (!isRecord(block) || !isIdentifier(block.id)) {
    return null
  }
  const id = block.id as string
  const span = widgetSpan(block, cols)
  const head = { id, span, title: plainText(block.title), description: plainText(block.description) }
  switch (block.type) {
    case 'fields': {
      const section = readSection(block, names)
      return section === undefined ? undefined : section === null ? null : { type: 'fields', id, span, section }
    }
    case 'stat':
    case 'table':
      return { type: 'widget', id, span, widget: widgetView(block), title: plainText(block.title) }
    case 'chart': {
      // An embedded chart with no data is left out (D77); a lazy one shows `ui.chart.empty`.
      const chart = chartView(block)
      if (chart.source === 'embedded' && isEmptyChart(chart.data, chart.spec.kind)) {
        return null
      }
      return { type: 'widget', id, span, widget: widgetView(block), title: plainText(block.title) }
    }
    case 'media': {
      const items = (Array.isArray(block.items) ? block.items.slice(0, MAX_ITEMS) : []).map(mediaView).filter((item) => item !== undefined)
      return items.length > 0 ? { ...head, type: 'media', items } : null
    }
    case 'activity': {
      const items = (Array.isArray(block.items) ? block.items.slice(0, MAX_ITEMS) : []).map(activityView).filter((item) => item !== undefined)
      const href = safeLocalHref(block.href)
      // D99: older entries load in place only with a valid `url` and `cursor` together.
      const more = readActivityMore(block)
      return items.length > 0 ? { ...head, type: 'activity', items, ...(href === undefined ? {} : { href }), ...(more === undefined ? {} : { more }) } : null
    }
    case 'changes':
      return changesView(block, head)
    case 'flow': {
      // D228: a block that breaks a rule of the graph is not drawn.
      const flow = flowView(block)
      return flow === undefined ? null : { type: 'flow', id, span, flow }
    }
    case 'component':
      return plainText(block.component) === undefined ? null : { ...head, type: 'component', component: block.component as string, props: jsonCopy(block.props), block: jsonCopy(block) }
    default:
      // D115 item 2: a block of a type this renderer does not know shows the "unsupported" placeholder, nothing else from it.
      return { type: 'widget', id, span, widget: { type: 'unknown', widgetType: typeof block.type === 'string' ? block.type : '' }, title: plainText(block.title) }
  }
}

const STATUS_KEYS = new Set(['text', 'color'])

/**
 * The header badge (D77 item 4). A badge has no masked form (D185): a status
 * that carries any other key, `masked` above all, is not a conforming badge
 * and is left out rather than shown as text.
 */
function headerStatus(status: unknown): DetailBody['status'] {
  if (!isRecord(status) || Object.keys(status).some((key) => !STATUS_KEYS.has(key))) {
    return undefined
  }
  const text = plainText(status.text)
  return text === undefined ? undefined : { text, color: badgeColor(status.color) }
}

/**
 * The page body: header status and meta, then either the sections (D54) or
 * the blocks (D77). `undefined` when the page breaks a rule the renderer
 * depends on: neither or both layouts, a repeated block id, or an item name
 * repeated across the meta, sections and fields blocks (the reveal `column`).
 */
export function detailBody(schema: Detail): DetailBody | undefined {
  const raw = schema as unknown as Record<string, unknown>
  const hasBlocks = Array.isArray(raw.blocks)
  const hasSections = Array.isArray(raw.sections)
  if (hasBlocks === hasSections || (hasBlocks && raw.widgets !== undefined)) {
    return undefined
  }
  const names: Names = new Set()
  const meta = Array.isArray(raw.meta) ? readItems(raw.meta.slice(0, MAX_META), 1, names, false) : []
  if (meta === undefined) {
    return undefined
  }
  const status = headerStatus(raw.status)
  const head = { meta, ...(status === undefined ? {} : { status }) }
  if (hasSections) {
    const sections = detailSections(schema, names)
    return sections === undefined ? undefined : { ...head, sections }
  }
  const cols = gridCols(schema as never)
  const blocks: DetailBlockView[] = []
  const ids = new Set<string>()
  for (const block of (raw.blocks as unknown[]).slice(0, MAX_ITEMS)) {
    const view = blockView(block, cols, names)
    // A repeated block id would share a DOM id and a history namespace (D72): refuse the page.
    if (view === undefined || (view !== null && ids.has(view.id))) {
      return undefined
    }
    if (view !== null) {
      ids.add(view.id)
    }
    if (view !== null) {
      blocks.push(view)
    }
  }
  return { ...head, blocks }
}
