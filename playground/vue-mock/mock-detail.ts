/**
 * A record page with every standard block (XIT-161): header and commands,
 * key-value sections (badges, money, dates, links, relations, a masked
 * value, media, an empty value), stats with deltas and an embedded table of
 * related rows. Playground only, not a spec fixture.
 */
type JsonObject = Record<string, unknown>

export const DETAIL_ALL_PATH = '/mock/detail-all'
/** D99: older entries of the history block, three pages of four. */
export const HISTORY_URL = '/_xk/orders/10234/activity/history'

const OLDER = [
  ['2026-12-03T11:20:00Z', 'Dana Smith', 'Applied the wholesale discount'],
  ['2026-12-03T09:05:00Z', 'Warehouse bot', 'Reserved 12 units at Portsmouth'],
  ['2026-12-02T17:44:00Z', 'Alex Kim', 'Added a note for the courier'],
  ['2026-12-02T10:10:00Z', undefined, 'Payment link sent'],
  ['2026-12-01T15:30:00Z', 'Alex Kim', 'Changed the shipping address'],
  ['2026-12-01T08:00:00Z', undefined, 'Quote accepted'],
  ['2026-11-30T13:12:00Z', 'Dana Smith', 'Quote sent'],
  ['2026-11-30T09:01:00Z', undefined, 'Customer account created'],
] as const

/** `GET {HISTORY_URL}?cursor=p<n>`: page n of the older entries, `null` cursor after the last. */
export function historyPage(cursor: string | null): JsonObject {
  const index = cursor === 'p1' ? 0 : cursor === 'p2' ? 1 : -1
  if (index < 0) {
    return { items: [], cursor: null }
  }
  const items = OLDER.slice(index * 4, index * 4 + 4).map(([at, actor, text]) => ({ at, text, ...(actor === undefined ? {} : { actor }) }))
  return { items, cursor: index === 0 ? 'p2' : null }
}

function money(amount: string, formatted: string): JsonObject {
  return { format: 'money', formatted, v: { amount, currency: 'USD' } }
}

function line(key: number, sku: string, name: string, qty: number, price: string, total: string, shown = total): JsonObject {
  return {
    key,
    cells: {
      sku: { v: sku, copy: true },
      name: { v: name },
      qty: { v: qty },
      price: money(price, `$${price}`),
      total: money(total, `$${shown}`),
    },
  }
}

export function allBlocksDetail(): { url: string; props: JsonObject } {
  const schema = {
    $v: 1,
    kind: 'detail',
    id: 'mock.orders.show',
    title: 'Order ORD-10234',
    description: 'Placed online, paid by card. Ships from the main warehouse.',
    endpoint: '/_xk/orders/10234',
    model: { key: 10234, updatedAt: '2026-12-06T09:12:00Z' },
    back: { href: '/table/full' },
    breadcrumbs: [{ title: 'Orders', href: '/table/full' }],
    buttons: [
      { key: 'edit', scope: 'global', kind: 'link', title: 'Edit', icon: 'i-lucide-pencil', href: '/mock/form-all' },
      { key: 'invoice', scope: 'global', kind: 'link', title: 'Invoice', icon: 'i-lucide-file-text', href: '/mock/form-all', target: '_blank' },
      { key: 'cancel', scope: 'global', kind: 'action', title: 'Cancel order', icon: 'i-lucide-ban', color: 'error', confirm: { message: 'Cancel this order?', danger: true } },
    ],
    grid: { cols: 12 },
    status: { text: 'Paid', color: 'success' },
    meta: [
      { name: 'total', label: 'Total', value: money('1284.50', '$1,284.50') },
      { name: 'placed_at', label: 'Placed', value: { format: 'datetime', v: '2026-12-04T14:32:00Z' } },
      { name: 'channel', label: 'Channel', value: { v: 'Website' } },
      { name: 'manager', label: 'Manager', value: { v: 'Dana Smith', href: '/table/full' } },
    ],
    blocks: [
      { type: 'stat', id: 'items', label: 'Items', value: 14 },
      { type: 'stat', id: 'paid', label: 'Paid', value: { amount: '1284.50', currency: 'USD' } },
      { type: 'stat', id: 'margin', label: 'Margin', value: '18.4', delta: { direction: 'up', tone: 'success', unit: 'percent', value: '2.1' } },
      { type: 'stat', id: 'delivered', label: 'Delivery by', value: '2026-12-09', valueType: 'date' },
      {
        type: 'fields',
        id: 'customer',
        title: 'Customer',
        description: 'Contact details are visible to the order’s managers.',
        span: 8,
        columns: 2,
        items: [
          { name: 'customer', label: 'Name', value: { v: 'Northwind Traders', href: '/table/full' } },
          { name: 'email', label: 'Email', value: { v: 'orders@northwind.example', copy: true } },
          { name: 'phone', label: 'Phone', value: { v: '•••• •• 4567', masked: true } },
          { name: 'tax_id', label: 'Tax ID', value: { v: null } },
          { name: 'address', label: 'Shipping address', span: 2, value: { v: '12 Harbour Street, Unit 4, Portsmouth PO1 2AB, United Kingdom' } },
          { name: 'tags', label: 'Tags', span: 2, value: { items: [{ label: 'Priority' }, { label: 'Wholesale' }, { label: 'Repeat buyer' }] } },
        ],
      },
      {
        type: 'activity',
        id: 'history',
        title: 'History',
        span: 4,
        href: '/table/full',
        url: HISTORY_URL,
        cursor: 'p1',
        items: [
          { at: '2026-12-06T09:12:00Z', actor: 'Dana Smith', text: 'Marked as paid', icon: 'i-lucide-check', color: 'success' },
          { at: '2026-12-05T16:40:00Z', actor: 'Warehouse bot', text: 'Packed, 3 photos added', color: 'info' },
          { at: '2026-12-04T15:02:00Z', actor: 'Dana Smith', text: 'Changed delivery to DHL Express' },
          { at: '2026-12-04T14:32:00Z', text: 'Order placed on the website' },
        ],
      },
      {
        type: 'fields',
        id: 'delivery',
        title: 'Delivery',
        span: 6,
        columns: 2,
        items: [
          { name: 'carrier', label: 'Carrier', value: { v: 'DHL Express' } },
          { name: 'tracking', label: 'Tracking number', value: { v: 'JD014600006281234567', copy: true } },
          { name: 'eta', label: 'Expected', value: { format: 'date', v: '2026-12-09' } },
          { name: 'notes', label: 'Courier notes', value: { v: null } },
        ],
      },
      {
        type: 'media',
        id: 'files',
        title: 'Photos and files',
        span: 6,
        items: [
          { id: 1, url: '/mock-media/photo-1.png', name: 'Box, top', mime: 'image/png' },
          { id: 2, url: '/mock-media/photo-2.png', name: 'Box, side', mime: 'image/png' },
          { id: 3, url: '/mock-media/photo-3.png', name: 'Label', mime: 'image/png' },
          { id: 4, url: '/mock-media/invoice.pdf', name: 'Invoice ORD-10234.pdf', mime: 'application/pdf', size: 184320 },
        ],
      },
      {
        type: 'table',
        id: 'lines',
        title: 'Order lines',
        span: 8,
        table: {
          $v: 1,
          kind: 'table',
          id: 'mock.orders.lines',
          title: 'Order lines',
          endpoint: '/_xk/table/mock.orders.lines',
          pagination: { perPage: 10 },
          columns: [
            { name: 'sku', title: 'SKU', type: 'text' },
            { name: 'name', title: 'Product', type: 'text' },
            { name: 'qty', title: 'Qty', type: 'text', format: 'number' },
            { name: 'price', title: 'Price', type: 'text', format: 'money' },
            { name: 'total', title: 'Total', type: 'text', format: 'money' },
          ],
        },
        data: {
          meta: { filters: {}, ignored: [], lastPage: 1, page: 1, perPage: 10, search: { fields: {}, strict: false, term: '' }, sort: 'sku', total: 3 },
          rows: [
            line(1, 'BRK-2201', 'Front brake pads, ceramic', 4, '42.50', '170.00'),
            line(2, 'FLT-0410', 'Oil filter', 8, '9.75', '78.00'),
            line(3, 'ALT-7781', 'Alternator 140A, remanufactured', 2, '518.25', '1036.50', '1,036.50'),
          ],
        },
      },
      { type: 'component', id: 'price-trend', title: 'Price trend, 30 days', span: 4, component: 'PriceSparkline', props: { points: ['1180.00', '1215.40', '1199.90', '1250.00', '1238.10', '1284.50'], currency: 'USD' } },
    ],
  }
  return { url: DETAIL_ALL_PATH, props: { schema, errors: {} } }
}
