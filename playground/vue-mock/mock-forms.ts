/**
 * A product edit page with one field of every built-in type, for the forms
 * design pass: realistic labels, help texts, grid sizes and values.
 */
type JsonObject = Record<string, unknown>

export const ALL_FIELDS_PATH = '/mock/form-all'
export const ALL_FIELDS_MODAL_PATH = '/mock/form-all-modal'

/** D73 handles of the child refs above; the mock answers 404 to a child call without its own. */
export const CHILD_PARENT_HANDLES = { brand: 'mock.parent.brand-create-0001', model: 'mock.parent.model-create-0002' }

/** The child forms the all-fields form opens (D73): a brand (its save answers a one-time API key, D74) and a model prefilled with the brand. */
export function childForm(form: string, fill: Record<string, string>, brands: readonly { value: unknown; label: string }[]): Record<string, unknown> | undefined {
  if (form === 'mock.brands.create-form') {
    return {
      $v: 1,
      kind: 'form',
      id: form,
      mode: 'modal',
      title: 'New brand',
      endpoint: '/_xk/form/mock.brands',
      modal: { confirmDirtyClose: true },
      fields: [
        { type: 'text', name: 'name', label: 'Name', required: true },
        { type: 'text', name: 'country', label: 'Country', placeholder: 'Germany' },
      ],
      values: { name: fill.name ?? '', country: '' },
    }
  }
  if (form === 'mock.models.create-form') {
    const brand = Number(fill.brand_id)
    const option = brands.find((item) => item.value === brand)
    return {
      $v: 1,
      kind: 'form',
      id: form,
      mode: 'modal',
      title: 'New model',
      endpoint: '/_xk/form/mock.models',
      modal: { confirmDirtyClose: true },
      fields: [
        { type: 'async_select', name: 'brand_id', label: 'Brand', source: { options: 'brand_id' }, selected: option ? [option] : [], create: { form: 'mock.brands.create-form', parent: 'mock.parent.nested-brand-0003' } },
        { type: 'text', name: 'name', label: 'Model', required: true },
      ],
      values: { brand_id: option ? brand : null, name: '' },
    }
  }
  return undefined
}

export function allFieldsForm(mode: 'page' | 'modal' = 'page'): JsonObject {
  return {
    $v: 1,
    kind: 'form',
    id: mode === 'page' ? 'mock.products.edit' : 'mock.products.quick-edit',
    mode,
    title: 'Edit product',
    description: 'Every built-in field type, as a downstream app would send it.',
    endpoint: mode === 'page' ? '/_xk/form/mock.products.edit' : '/_xk/form/mock.products.quick-edit',
    model: { key: 42, label: 'Brake pad set BP-204', updatedAt: '2026-12-01T10:00:00Z' },
    page: { redirectAfterSave: ALL_FIELDS_PATH, breadcrumbs: [{ title: 'Catalog', href: '/admin' }, { title: 'Products', href: '/table/full' }] },
    can: { save: true },
    rulesClient: { name: ['min:3'], email: ['email'], stock: ['integer', 'between:0,9999'] },
    fields: [
      { type: 'text', name: 'name', label: 'Name', required: true, maxLength: 120, help: 'Shown in lists and search.', size: 8 },
      { type: 'text', name: 'sku', label: 'SKU', required: true, placeholder: 'BP-000', generator: 'sku', maxLength: 12, size: 4 },
      { type: 'async_select', name: 'brand_id', label: 'Brand', required: true, nullable: false, searchable: true, source: { options: 'brand_id' }, selected: [{ label: 'Bolt', value: 3 }], size: 6, create: { form: 'mock.brands.create-form', fill: { name: '$q' }, parent: CHILD_PARENT_HANDLES.brand } },
      { type: 'async_select', name: 'category_id', label: 'Category (tree)', required: true, searchable: true, tree: true, source: { options: 'category_id' }, selected: [{ label: 'Brake pads', value: 12, depth: 2 }], size: 6 },
      { type: 'async_select', name: 'model_ids', label: 'Fits models (multiple)', multiple: true, searchable: true, source: { options: 'model_ids' }, selected: [{ label: 'Skoda Octavia A7', value: 101 }, { label: 'VW Golf VII', value: 104 }], size: 6, create: { form: 'mock.models.create-form', fillFrom: { brand_id: 'brand_id' }, parent: CHILD_PARENT_HANDLES.model } },
      { type: 'select', name: 'status', label: 'Status', nullable: false, options: [{ label: 'Draft', value: 'draft' }, { label: 'Published', value: 'published' }, { label: 'Archived', value: 'archived' }], size: 6 },
      { type: 'money', name: 'price', label: 'Price', currency: 'UAH', min: '0.00', step: '0.01', required: true, size: 4 },
      { type: 'text', name: 'stock', label: 'In stock', inputType: 'number', min: 0, step: 1, size: 4 },
      { type: 'text', name: 'email', label: 'Supplier email', inputType: 'email', size: 4 },
      { type: 'phone', name: 'phone', label: 'Supplier phone', countries: ['UA', 'PL', 'US'], country: 'UA', size: 6 },
      { type: 'datetime', name: 'published_at', label: 'Published at', mode: 'single', time: true, allowClear: true, format: 'dd.MM.yyyy HH:mm', size: 3 },
      { type: 'time', name: 'ships_at', label: 'Ships at', allowClear: false, size: 3 },
      { type: 'textarea', name: 'summary', label: 'Summary', rows: 3, maxLength: 280, help: 'One or two sentences.', size: 12 },
      { type: 'rich_text', name: 'description', label: 'Description', minHeight: 160, toolbar: ['bold', 'italic', 'link', 'bulletList', 'orderedList'], size: 12 },
      { type: 'markdown', name: 'notes', label: 'Internal notes (Markdown)', height: 200, initialEditType: 'markdown', previewStyle: 'tab', size: 12 },
      { type: 'boolean', name: 'is_active', label: 'Active', variant: 'switch', help: 'Inactive products are hidden from the catalogue.', size: 4 },
      { type: 'boolean', name: 'is_featured', label: 'Featured on the home page', size: 4 },
      { type: 'radio', name: 'condition', label: 'Condition', inline: true, options: [{ label: 'New', value: 'new' }, { label: 'Used', value: 'used' }, { label: 'Refurbished', value: 'refurbished' }], size: 4 },
      { type: 'checkbox', name: 'channels', label: 'Sales channels', multiple: true, options: [{ label: 'Website', value: 'web' }, { label: 'Marketplace', value: 'market' }, { label: 'Wholesale', value: 'wholesale' }], size: 6 },
      { type: 'tags', name: 'labels', label: 'Labels', allowCreate: true, suggestions: ['new', 'sale', 'bestseller'], size: 6 },
      { type: 'text_list', name: 'aliases', label: 'Also known as', addLabel: 'Add name', maxItems: 5, size: 6 },
      { type: 'key_value', name: 'specs', label: 'Specifications', keyLabel: 'Property', valueLabel: 'Value', size: 6 },
      { type: 'component', name: 'color', label: 'Colour (custom component)', component: 'ColorPicker', props: { swatches: ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#111827'] }, size: 12 },
      { type: 'file', name: 'manual', label: 'Manual (PDF)', accept: ['application/pdf'], maxSize: 10485760, existing: [{ id: 7, mime: 'application/pdf', name: 'bp-204-manual.pdf', size: 245760, url: '/media/7/bp-204-manual.pdf' }], size: 12 },
      { type: 'media_gallery', name: 'photos', label: 'Photos', collection: 'photos', maxFiles: 10, sortable: true, accept: ['image/*'], size: 12 },
    ],
    values: {
      name: 'Brake pad set BP-204',
      sku: 'BP-204',
      brand_id: 3,
      category_id: 12,
      model_ids: [101, 104],
      status: 'published',
      price: { amount: '1249.00', currency: 'UAH' },
      stock: 18,
      email: 'orders@acme.example',
      phone: { number: '+380441234567', country: 'UA' },
      published_at: '2026-11-20T07:30:00Z',
      ships_at: '14:00',
      summary: 'Ceramic front pads for compact cars. Low dust, quiet braking.',
      description: '<p>Ceramic compound with <strong>low dust</strong> and quiet braking. Fits most compact cars from 2015.</p>',
      notes: '## Supplier\n\n- Lead time: **3 days**\n- MOQ: 10 sets',
      is_active: true,
      is_featured: false,
      condition: 'new',
      channels: ['web', 'market'],
      labels: ['bestseller'],
      aliases: ['BP204', 'Front pads 204'],
      specs: { Material: 'Ceramic', Thickness: '17.5 mm' },
      color: '#3b82f6',
      manual: [{ id: 7 }],
      photos: [],
    },
  }
}

/** Option lists of the all-fields form's `async_select` fields, by `source.options`. */
export const FORM_OPTIONS: Record<string, { value: number; label: string; depth?: number }[]> = {
  category_id: [
    { value: 1, label: 'Brakes', depth: 0 },
    { value: 10, label: 'Front axle', depth: 1 },
    { value: 12, label: 'Brake pads', depth: 2 },
    { value: 13, label: 'Brake discs', depth: 2 },
    { value: 11, label: 'Rear axle', depth: 1 },
    { value: 14, label: 'Brake shoes', depth: 2 },
    { value: 2, label: 'Suspension', depth: 0 },
    { value: 20, label: 'Shock absorbers', depth: 1 },
    { value: 21, label: 'Springs', depth: 1 },
    { value: 3, label: 'Engine', depth: 0 },
    { value: 30, label: 'Filters', depth: 1 },
    { value: 31, label: 'Oil filters', depth: 2 },
  ],
  model_ids: [
    { value: 101, label: 'Skoda Octavia A7' },
    { value: 102, label: 'Skoda Fabia III' },
    { value: 103, label: 'VW Passat B8' },
    { value: 104, label: 'VW Golf VII' },
    { value: 105, label: 'Audi A3 8V' },
    { value: 106, label: 'Seat Leon III' },
  ],
}

/** D81: `POST {endpoint}/generate/sku` answers a fresh SKU. */
let skuCounter = 300
export function generatedSku(): { value: string } {
  skuCounter += 7
  return { value: `BP-${skuCounter}` }
}
