// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type Form, type SharedProps } from '../src/index.ts'
import { initialValues, itemErrorKeys, saveRequest, shownErrorKey } from '../src/form/model.ts'
import { acceptableItem, itemLimit, nextTags, stringList, trimItem } from '../src/form/stringList.ts'
import { fixture, fixtureDir } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const guest: SharedProps = { i18n: {}, locale: 'en', user: null }

let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
})

type Tags = Extract<Form['fields'][number], { type: 'tags' }>
type TextList = Extract<Form['fields'][number], { type: 'text_list' }>

const closed = fixture<Tags>('field/valid/tags-closed.json')
const aliases = fixture<TextList>('field/valid/text-list.json')

function form(fields: Form['fields'], values: Record<string, unknown>): Form {
  return { $v: 1, kind: 'form', id: 'admin.items.edit', mode: 'page', endpoint: '/_xk/form/admin.items.edit', fields, values } as Form
}

describe('string list values (D60)', () => {
  it('reads a missing, null or broken value as [] and keeps only strings', () => {
    expect(stringList(undefined)).toEqual([])
    expect(stringList(null)).toEqual([])
    expect(stringList('a,b')).toEqual([])
    expect(stringList(['a', 1, null, 'b'])).toEqual(['a', 'b'])
  })

  it('accepts every valid stringListValue fixture as it is', () => {
    for (const [path, value] of fixtureDir<unknown>('field/defs/stringListValue/valid')) {
      expect(stringList(value), path).toEqual(value)
    }
  })

  it('starts the form with [] and always sends an array', () => {
    const schema = form([aliases, closed], { aliases: null })
    expect(initialValues(schema)).toMatchObject({ aliases: [], status_labels: [] })
    expect(saveRequest(schema, { aliases: 'x', status_labels: ['vip', 3] }).values).toEqual({ aliases: [], status_labels: ['vip'] })
  })

  it('trims Unicode White_Space and refuses empty, too long or control-character items', () => {
    expect(trimItem('  vip \u0085')).toBe('vip')
    expect(acceptableItem('')).toBe(false)
    expect(acceptableItem('a'.repeat(255))).toBe(true)
    expect(acceptableItem('a'.repeat(256))).toBe(false)
    expect(acceptableItem('😀'.repeat(255))).toBe(true)
    expect(acceptableItem('a\u0007b')).toBe(false)
    // D37: U+FEFF is not White_Space; the server keeps it, so the renderer does too.
    expect(trimItem('\ufeffa\ufeff')).toBe('\ufeffa\ufeff')
  })

  it('tags: trims, drops duplicates and empty labels, keeps the order', () => {
    const open = { type: 'tags', name: 't' } as Tags
    expect(nextTags(open, [], [' b ', 'a', 'b', '', 'a '])).toEqual(['b', 'a'])
    expect(nextTags(open, [], [1, 'x'])).toEqual(['x'])
  })

  it('tags with allowCreate: false take only suggestions (and labels the value already had)', () => {
    expect(nextTags(closed, [], ['vip', 'new', 'urgent'])).toEqual(['vip', 'urgent'])
    expect(nextTags(closed, ['legacy'], ['legacy', 'new'])).toEqual(['legacy'])
    expect(nextTags({ ...closed, suggestions: undefined } as Tags, [], ['vip'])).toEqual([])
  })

  it('refuses growth past maxItems, but allows removing from an over-full value', () => {
    expect(itemLimit(closed)).toBe(3)
    expect(itemLimit({ type: 'tags', name: 't' } as Tags)).toBe(1000)
    const open = { type: 'tags', name: 't', maxItems: 2 } as Tags
    expect(nextTags(open, ['a', 'b'], ['a', 'b', 'c'])).toEqual(['a', 'b'])
    expect(nextTags(open, ['a', 'b', 'c', 'd'], ['a', 'b', 'c'])).toEqual(['a', 'b', 'c'])
  })

  it('shows <name> and <name>.<index> errors on the field, not other nested keys', () => {
    expect(shownErrorKey(closed, 'status_labels.0', 'builtin')).toBe(true)
    expect(shownErrorKey(closed, 'status_labels.12', 'builtin')).toBe(true)
    expect(shownErrorKey(closed, 'status_labels.01', 'builtin')).toBe(false)
    expect(shownErrorKey(closed, 'status_labels.x', 'builtin')).toBe(false)
    expect(shownErrorKey(closed, 'status_labelsx.0', 'builtin')).toBe(false)
    expect(itemErrorKeys('t', { 't.10': [], 't.2': [], t: [], 'u.1': [], 't.a': [] })).toEqual(['t', 't.2', 't.10'])
  })
})

async function render(schema: Form, errors: Record<string, string> = {}): Promise<Mounted> {
  mounted = await mount(XitekitPage, { schema, xk: guest, errors }, createXitekit())
  await flush()
  return mounted
}

async function saved(visit: ReturnType<typeof vi.spyOn>): Promise<Record<string, unknown>> {
  mounted!.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await flush()
  const call = visit.mock.calls.at(-1) as [string, { data: { values: Record<string, unknown> } }] | undefined
  return call?.[1].data.values ?? {}
}

describe('tags field', () => {
  it('renders the fixtures, with the labels as escaped text', async () => {
    const page = await render(form([fixture('field/valid/tags.json'), closed], { status_labels: ['vip', '<b>x</b>'] }))
    expect(page.errors).toEqual([])
    expect(page.root.querySelector('[data-xk="unsupported-field"]')).toBeNull()
    const field = page.root.querySelector('[data-xk-field="status_labels"]')!
    expect(field.textContent).toContain('vip')
    expect(field.textContent).toContain('<b>x</b>')
    expect(field.querySelector('b')).toBeNull()
  })

  it('adds a suggestion picked from the menu and sends the array', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([closed], { status_labels: ['vip'] }))
    const input = mounted!.root.querySelector<HTMLInputElement>('[data-xk-field="status_labels"] input')!
    input.focus()
    input.click()
    await flush(10)
    const option = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')].find((element) => element.textContent?.includes('urgent'))
    expect(option).toBeDefined()
    option!.click()
    await flush(10)
    expect(await saved(visit)).toEqual({ status_labels: ['vip', 'urgent'] })
  })

  it('creates a typed label when allowCreate is not false, trimmed', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ type: 'tags', name: 'labels', label: 'Labels', suggestions: ['vip'] }], { labels: [] }))
    const input = mounted!.root.querySelector<HTMLInputElement>('[data-xk-field="labels"] input')!
    input.focus()
    input.value = '  fresh '
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(10)
    const create = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')].find((element) => element.textContent?.includes('fresh'))
    expect(create).toBeDefined()
    create!.click()
    await flush(10)
    expect(await saved(visit)).toEqual({ labels: ['fresh'] })
  })

  it('creates a label that a suggestion only contains (exact, case-sensitive)', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ type: 'tags', name: 'labels', label: 'Labels', suggestions: ['vip'] }], { labels: [] }))
    const input = mounted!.root.querySelector<HTMLInputElement>('[data-xk-field="labels"] input')!
    input.focus()
    input.value = 'VI'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(10)
    const options = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')]
    const create = options.find((element) => element.textContent?.includes('VI') && !element.textContent?.includes('vip'))
    expect(create).toBeDefined()
    create!.click()
    await flush(10)
    expect(await saved(visit)).toEqual({ labels: ['VI'] })
  })

  it('shows the mask of a masked field, readonly, and sends nothing', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ ...closed, masked: true }, { ...aliases, masked: true }], { status_labels: '••••', aliases: '••••' }))
    const masks = mounted!.root.querySelectorAll<HTMLInputElement>('input[data-xk-masked]')
    expect([...masks].map((input) => [input.value, input.readOnly])).toEqual([
      ['••••', true],
      ['••••', true],
    ])
    expect(await saved(visit)).toEqual({})
  })

  it('offers no create item with allowCreate: false', async () => {
    await render(form([closed], { status_labels: [] }))
    const input = mounted!.root.querySelector<HTMLInputElement>('[data-xk-field="status_labels"] input')!
    input.focus()
    input.value = 'fresh'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(10)
    expect([...document.body.querySelectorAll<HTMLElement>('[role="option"]')].some((element) => element.textContent?.includes('fresh'))).toBe(false)
  })

  it('names the label of an item error', async () => {
    await render(form([closed], { status_labels: ['vip', 'legacy'] }), { 'status_labels.1': 'Not an allowed label.', status_labels: 'Too many.' })
    const field = mounted!.root.querySelector('[data-xk-field="status_labels"]')!
    expect(field.textContent).toContain('Too many.')
    expect(field.textContent).toContain('legacy: Not an allowed label.')
    expect(mounted!.root.querySelector('[data-xk="form-alert"]')).toBeNull()
  })
})

describe('text_list field', () => {
  function items(): HTMLInputElement[] {
    return [...mounted!.root.querySelectorAll<HTMLInputElement>('[data-xk-text-list="aliases"] input')]
  }

  it('edits, adds and removes items in order, sending them as edited', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([aliases], { aliases: ['one', 'one'] }))
    expect(items().map((input) => input.value)).toEqual(['one', 'one'])
    const add = mounted!.root.querySelector<HTMLButtonElement>('[data-xk="text-list-add"]')!
    expect(add.textContent).toContain('Add alias')
    add.click()
    await flush(3)
    items()[2]!.value = ' three '
    items()[2]!.dispatchEvent(new Event('input'))
    await flush(3)
    mounted!.root.querySelectorAll<HTMLButtonElement>('[data-xk="text-list-remove"]')[0]!.click()
    await flush(3)
    expect(await saved(visit)).toEqual({ aliases: ['one', ' three '] })
  })

  it('moves items up and down, the order being significant', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([aliases], { aliases: ['a', 'b', 'c'] }))
    const up = mounted!.root.querySelectorAll<HTMLButtonElement>('[data-xk="text-list-move-up"]')
    const down = mounted!.root.querySelectorAll<HTMLButtonElement>('[data-xk="text-list-move-down"]')
    expect(up[0]!.disabled).toBe(true)
    expect(down[2]!.disabled).toBe(true)
    expect(up[2]!.getAttribute('aria-label')).toBe('Move up: c')
    up[2]!.focus()
    up[2]!.click()
    await flush(3)
    expect(items().map((input) => input.value)).toEqual(['a', 'c', 'b'])
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Move up: c')
    mounted!.root.querySelectorAll<HTMLButtonElement>('[data-xk="text-list-move-down"]')[0]!.click()
    await flush(3)
    expect(await saved(visit)).toEqual({ aliases: ['c', 'a', 'b'] })
  })

  it('offers no moves for one item or a locked list', async () => {
    await render(form([aliases], { aliases: ['a'] }))
    expect(mounted!.root.querySelector('[data-xk="text-list-move-up"]')).toBeNull()
    mounted!.unmount()
    await render(form([{ ...aliases, readonly: true }], { aliases: ['a', 'b'] }))
    expect(mounted!.root.querySelector('[data-xk="text-list-move-up"]')).toBeNull()
  })

  it('stops adding at maxItems and shows item errors under their item, announced', async () => {
    await render(form([{ ...aliases, maxItems: 2 }], { aliases: ['a', 'b'] }), { 'aliases.1': 'Too long.', 'aliases.7': 'Gone item.' })
    expect(mounted!.root.querySelector('[data-xk="text-list-add"]')).toBeNull()
    const errors = mounted!.root.querySelectorAll('[data-xk="text-list-item"]')
    expect(errors[0]!.textContent).not.toContain('Too long.')
    expect(errors[1]!.textContent).toContain('Too long.')
    expect(items()[1]!.getAttribute('aria-invalid')).toBe('true')
    expect(items()[0]!.getAttribute('aria-invalid')).not.toBe('true')
    // An error for an index the list no longer has stays on the field.
    expect(mounted!.root.querySelector('[data-xk-field="aliases"]')!.textContent).toContain('7: Gone item.')
    expect(mounted!.root.querySelector('[data-xk="form-alert"]')).toBeNull()
    expect(new Set(items().map((input) => input.id)).size).toBe(2)
  })

  it('is readonly when masked, readonly or disabled: no add or remove', async () => {
    await render(form([{ ...aliases, readonly: true }], { aliases: ['a'] }))
    expect(mounted!.root.querySelector('[data-xk="text-list-add"]')).toBeNull()
    expect(mounted!.root.querySelector('[data-xk="text-list-remove"]')).toBeNull()
  })
})
