import type { CellView } from '../dashboard/cells'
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
    return cell.media.length > 1 ? ({ name, type: 'media', display: 'gallery', count: Math.min(cell.media.length, 12) } as DetailItemView['column']) : { name, type: 'media' }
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

/**
 * The sections to show, or `undefined` when the payload breaks a rule the
 * renderer depends on: a `sections` list is missing, or two items share a
 * `name` (the name is the reveal `column`, so a reveal would be ambiguous).
 * A malformed section or item is skipped; a section left without items is
 * not shown.
 */
export function detailSections(schema: Detail): DetailSectionView[] | undefined {
  if (!Array.isArray(schema.sections)) {
    return undefined
  }
  const names = new Set<string>()
  const out: DetailSectionView[] = []
  for (const section of schema.sections as unknown[]) {
    if (!isRecord(section) || plainText(section.id) === undefined || !Array.isArray(section.items)) {
      continue
    }
    const raw = section.items.filter(isRecord)
    const columns = columnsOf(section, raw.length)
    const items: DetailItemView[] = []
    for (const item of raw) {
      const name = plainText(item.name)
      const label = plainText(item.label)
      if (name === undefined || label === undefined || !isRecord(item.value)) {
        continue
      }
      if (names.has(name)) {
        return undefined
      }
      names.add(name)
      const span = typeof item.span === 'number' && Number.isInteger(item.span) && item.span >= 1 ? Math.min(item.span, columns) : 1
      items.push({ name, label, span, column: itemColumn(name, item.value), cell: item.value as Cell, masked: item.value.masked === true })
    }
    if (items.length > 0) {
      out.push({ id: section.id as string, title: plainText(section.title), description: plainText(section.description), columns, items })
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
