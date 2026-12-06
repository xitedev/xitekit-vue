/**
 * A table page showing the column format options (XIT-175): precision, sign,
 * hidden zeros and currency symbols, phone and email links, uuids, solid
 * badges, rounded thumbnails and header icons. Playground only.
 */
type JsonObject = Record<string, unknown>

export const FORMATS_PATH = '/mock/table-formats'

const usd = (amount: string) => ({ amount, currency: 'USD' })

function row(key: number, name: string, change: string | number, stock: number, price: string, margin: string | number, phone: string, email: string, status: [string, string]): JsonObject {
  return {
    key,
    cells: {
      name: { v: name },
      uuid: { v: `0f1e2d3c-4b5a-4978-8796-a5b4c3d2e1${String(key).padStart(2, '0')}` },
      change: { v: change },
      stock: { v: stock },
      price: { v: usd(price), formatted: `$${price}` },
      net: { v: usd(price) },
      margin: { v: margin },
      phone: { v: { number: phone, country: 'UA' } },
      email: { v: email },
      status: { v: status[0], color: status[1] },
      photo: { media: [{ id: key, url: `/mock-media/photo-${(key % 3) + 1}.png` }] },
    },
  }
}

export function formatsTablePage(): JsonObject {
  const schema = {
    $v: 1,
    kind: 'table',
    id: 'mock.formats',
    title: 'Column formats',
    endpoint: '/_xk/table/mock.formats',
    back: { href: '/table/full' },
    breadcrumbs: [{ title: 'Items', href: '/table/full' }, { title: 'Column formats' }],
    buttons: { global: [{ key: 'create', kind: 'link', scope: 'global', href: '/mock/form-all', target: '_self', title: 'Add new', icon: 'i-lucide-plus' }] },
    columns: [
      { type: 'media', name: 'photo', title: 'Photo', innerClass: 'rounded-full ring-1 ring-default' },
      { type: 'text', name: 'name', title: 'Product', titleIcon: 'i-lucide-package' },
      { type: 'text', name: 'uuid', title: 'UUID', format: 'uuid' },
      { type: 'text', name: 'change', title: 'Change', titleIcon: 'i-lucide-trending-up', format: 'percent', formatOptions: { showSign: true, precision: 1 } },
      { type: 'text', name: 'stock', title: 'Stock', format: 'number', formatOptions: { hideZero: true } },
      { type: 'text', name: 'price', title: 'Price', titleIcon: 'i-lucide-banknote', format: 'money', formatOptions: { precision: 0 } },
      { type: 'text', name: 'net', title: 'Net, USD', format: 'money', formatOptions: { hideSymbol: true, hideZero: true } },
      { type: 'text', name: 'margin', title: 'Margin', format: 'number', formatOptions: { precision: 2, showSign: true } },
      { type: 'text', name: 'phone', title: 'Phone', titleIcon: 'i-lucide-phone', format: 'phone', formatOptions: { asLink: true } },
      { type: 'text', name: 'email', title: 'Email', titleIcon: 'i-lucide-mail', format: 'email', formatOptions: { asLink: true } },
      { type: 'badge', name: 'status', title: 'Status', paintOverText: true },
    ],
  }
  const data = {
    rows: [
      row(1, 'Brake pads', '4.25', 120, '42.50', '12.4', '+380671234567', 'sales@example.com', ['In stock', 'success']),
      row(2, 'Oil filter', '-1.5', 0, '9.75', '-0.8', '+380501112233', 'orders@example.com', ['Out of stock', 'error']),
      row(3, 'Alternator', 0, 4, '518.25', 31, '+14155550123', 'parts@example.com', ['Low', 'warning']),
      row(4, 'Wiper blades', 12, 56, '0.00', 0, '+380931234567', 'help@example.com', ['Archived', 'neutral']),
    ],
    meta: { page: 1, perPage: 25, total: 4, lastPage: 1, sort: '', search: { term: '', fields: {}, strict: false }, filters: {}, ignored: [] },
  }
  return { schema, data, errors: {} }
}
