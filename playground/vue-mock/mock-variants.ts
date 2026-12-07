/**
 * A table page showing D90 (XIT-187): a stack (name + brand), status dots,
 * badge variants, many-relation chips with "+N", counters linked to a
 * related table, click to filter, an empty cell without decorations and a
 * pinned actions column on a wide table. Playground only.
 */
type JsonObject = Record<string, unknown>

export const VARIANTS_PATH = '/mock/table-variants'

const STATUS: Record<string, [string, string]> = {
  active: ['Active', 'success'],
  draft: ['Draft', 'warning'],
  archived: ['Archived', 'neutral'],
  blocked: ['Blocked', 'error'],
}

const BRANDS: [number, string][] = [
  [3, 'Acme'],
  [5, 'Bosch'],
  [8, 'Valeo'],
]

function row(key: number, name: string, brand: number, status: string, parts: string[], more: number, count: number, price: string | null, region: string): JsonObject {
  const [brandId, brandName] = BRANDS.find(([id]) => id === brand)!
  const [label, color] = STATUS[status]!
  return {
    key,
    cells: {
      name: { v: name },
      sku: { v: `MD-${1000 + key}` },
      brand: { v: brandName, href: `/mock/detail-all`, id: brandId, filter: { name: 'brand', value: brandId } },
      status: { v: status, text: label, color, filter: { name: 'status', value: status } },
      stock: { v: count, text: count === 0 ? 'Out of stock' : `${count} in stock`, color: count === 0 ? 'error' : 'neutral' },
      priority: { v: key % 2 === 0 ? 'high' : 'normal', text: key % 2 === 0 ? 'High' : 'Normal', color: key % 2 === 0 ? 'error' : 'info', icon: key % 2 === 0 ? 'i-lucide-flame' : undefined },
      region: { v: region, text: region, color: 'primary', filter: { name: 'region', value: region } },
      parts: { v: null, items: parts.map((part, index) => ({ id: index, label: part, href: index === 0 ? '/mock/detail-all' : undefined, color: index === 0 ? 'primary' : 'neutral' })), more, href: more > 0 ? `${VARIANTS_PATH}?filter%5Bmodel_id%5D=${key}` : undefined },
      parts_count: { v: count, href: `${VARIANTS_PATH}?filter%5Bmodel_id%5D=${key}` },
      price: { v: price },
      updated: { v: `2026-12-0${(key % 6) + 1}T10:${String(10 + key).padStart(2, '0')}:00Z` },
    },
  }
}

export function variantsTablePage(): JsonObject {
  const schema = {
    $v: 1,
    kind: 'table',
    id: 'mock.variants',
    title: 'Car models',
    endpoint: '/_xk/table/mock.variants',
    breadcrumbs: [{ title: 'Catalog', href: '/table/full' }, { title: 'Car models' }],
    columns: [
      {
        type: 'stack',
        name: 'model',
        title: 'Model',
        sortable: 'name',
        columns: [
          { type: 'text', name: 'name', bold: true },
          { type: 'relation', name: 'brand', small: true, decorations: [{ kind: 'quick_filter', filter: 'brand' }] },
        ],
      },
      { type: 'stack', name: 'codes', title: 'Code / region', asRow: true, columns: [{ type: 'text', name: 'sku', format: 'uuid' }, { type: 'badge', name: 'region', variant: 'outline', decorations: [{ kind: 'quick_filter', filter: 'region' }] }] },
      { type: 'badge', name: 'status', title: 'Status', variant: 'dot', decorations: [{ kind: 'quick_filter', filter: 'status' }] },
      { type: 'badge', name: 'priority', title: 'Priority', variant: 'subtle' },
      { type: 'badge', name: 'stock', title: 'Stock', variant: 'soft' },
      { type: 'relation', name: 'parts', title: 'Parts', many: true, display: 'chips', limit: 3, variant: 'soft' },
      { type: 'relation', name: 'parts_count', title: 'Parts count', many: true, count: true, center: true },
      { type: 'text', name: 'price', title: 'Price', bold: true, decorations: [{ kind: 'prefix', text: '$' }, { kind: 'copy' }] },
      { type: 'text', name: 'updated', title: 'Updated', format: 'datetime', noWrap: true },
      { type: 'actions', name: 'actions' },
    ],
    filters: [
      { type: 'select', name: 'status', title: 'Status', options: Object.entries(STATUS).map(([value, [label]]) => ({ value, label })) },
      { type: 'select', name: 'brand', title: 'Brand', options: BRANDS.map(([value, label]) => ({ value: String(value), label })) },
      { type: 'select', name: 'region', title: 'Region', multiple: true, state: 'list', options: ['EU', 'UA', 'US'].map((value) => ({ value, label: value })) },
    ],
    sort: { allowed: ['name'], default: 'name' },
    buttons: {
      row: [
        { key: 'open', scope: 'row', kind: 'link', title: 'Open', icon: 'i-lucide-eye' },
        { key: 'edit', scope: 'row', kind: 'link', title: 'Edit', icon: 'i-lucide-pencil' },
        { key: 'archive', scope: 'row', kind: 'action', title: 'Archive', icon: 'i-lucide-archive', confirm: false },
      ],
    },
  }
  const rows = [
    row(1, 'Alpha', 3, 'active', ['Bolt', 'Nut', 'Washer'], 4, 7, '42.50', 'EU'),
    row(2, 'Bravo', 5, 'draft', ['Gasket'], 0, 1, null, 'UA'),
    row(3, 'Charlie', 8, 'archived', [], 0, 0, '118.00', 'US'),
    row(4, 'Delta', 3, 'blocked', ['Spring', 'Clip', 'Pin'], 12, 15, '9.90', 'UA'),
    row(5, 'Echo', 5, 'active', ['Filter', 'Seal'], 0, 2, '73.25', 'EU'),
  ]
  for (const item of rows) {
    Object.assign(item, { buttons: ['open', 'edit', 'archive'], links: { open: '/mock/detail-all', edit: '/mock/form-all' } })
  }
  const data = {
    rows,
    meta: { page: 1, perPage: 25, total: rows.length, lastPage: 1, sort: '', search: { term: '', fields: {}, strict: false }, filters: {}, ignored: [] },
  }
  return { schema, data, errors: {} }
}
