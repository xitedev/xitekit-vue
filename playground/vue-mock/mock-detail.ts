/**
 * A record page with every standard block (XIT-161): header and commands,
 * key-value sections (badges, money, dates, links, relations, a masked
 * value, media, an empty value), stats with deltas and an embedded table of
 * related rows. Playground only, not a spec fixture.
 */
type JsonObject = Record<string, unknown>

export const DETAIL_ALL_PATH = '/mock/detail-all'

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
    sections: [
      {
        id: 'overview',
        title: 'Overview',
        columns: 3,
        items: [
          { name: 'status', label: 'Status', value: { v: 'paid', text: 'Paid', color: 'success' } },
          { name: 'total', label: 'Total', value: money('1284.50', '$1,284.50') },
          { name: 'placed_at', label: 'Placed', value: { format: 'datetime', v: '2026-12-04T14:32:00Z' } },
          { name: 'channel', label: 'Channel', value: { v: 'web', text: 'Website', color: 'info' } },
          { name: 'manager', label: 'Manager', value: { v: 'Dana Smith', href: '/table/full' } },
          { name: 'tags', label: 'Tags', value: { items: [{ label: 'Priority', color: 'warning' }, { label: 'Wholesale', color: 'neutral' }, { label: 'Repeat buyer', color: 'primary' }] } },
        ],
      },
      {
        id: 'customer',
        title: 'Customer',
        description: 'Contact details are visible to the order’s managers.',
        columns: 2,
        items: [
          { name: 'customer', label: 'Name', value: { v: 'Northwind Traders', href: '/table/full' } },
          { name: 'email', label: 'Email', value: { v: 'orders@northwind.example', copy: true } },
          { name: 'phone', label: 'Phone', value: { v: '•••• •• 4567', masked: true } },
          { name: 'tax_id', label: 'Tax ID', value: { v: null } },
          { name: 'address', label: 'Shipping address', span: 2, value: { v: '12 Harbour Street, Unit 4, Portsmouth PO1 2AB, United Kingdom' } },
        ],
      },
      {
        id: 'delivery',
        title: 'Delivery',
        columns: 2,
        items: [
          { name: 'carrier', label: 'Carrier', value: { v: 'DHL Express' } },
          { name: 'tracking', label: 'Tracking number', value: { v: 'JD014600006281234567', copy: true } },
          { name: 'eta', label: 'Expected', value: { format: 'date', v: '2026-12-09' } },
          { name: 'notes', label: 'Courier notes', value: { v: null } },
        ],
      },
      {
        id: 'photos',
        title: 'Photos',
        columns: 1,
        items: [
          {
            name: 'photos',
            label: 'Packing photos',
            value: {
              media: [
                { id: 1, url: '/mock-media/photo-1.svg', thumbnail: '/mock-media/photo-1.svg', name: 'Box, top' },
                { id: 2, url: '/mock-media/photo-2.svg', thumbnail: '/mock-media/photo-2.svg', name: 'Box, side' },
                { id: 3, url: '/mock-media/photo-3.svg', thumbnail: '/mock-media/photo-3.svg', name: 'Label' },
              ],
            },
          },
        ],
      },
    ],
    widgets: [
      { type: 'stat', id: 'items', label: 'Items', value: 14, span: 3 },
      { type: 'stat', id: 'paid', label: 'Paid', value: { amount: '1284.50', currency: 'USD' }, span: 3 },
      { type: 'stat', id: 'margin', label: 'Margin', value: '18.4', delta: { direction: 'up', tone: 'success', unit: 'percent', value: '2.1' }, span: 3 },
      { type: 'stat', id: 'delivered', label: 'Delivery by', value: '2026-12-09', valueType: 'date', span: 3 },
      {
        type: 'table',
        id: 'lines',
        title: 'Order lines',
        span: 12,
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
    ],
  }
  return { url: DETAIL_ALL_PATH, props: { schema, errors: {} } }
}
