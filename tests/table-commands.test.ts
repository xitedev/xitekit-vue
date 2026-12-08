// @vitest-environment happy-dom
import { useToast } from '@nuxt/ui/composables/useToast'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, effectScope, h, nextTick, shallowRef } from 'vue'
import { ReadonlyTable, XitekitPage, createXitekit, type SharedProps, type Table, type TableData, type Xitekit } from '../src/index.ts'
import {
  buttonTarget,
  globalLink,
  readButtonResponse,
  readCommand,
  readConfirm,
  rowCommands,
  tableCommands,
  type TableCommand,
} from '../src/table/commands.ts'
import CommandConfirmDialog from '../src/table/CommandConfirm.vue'
import { confirmGrace } from '../src/table/confirmGrace.ts'
import { useLastDefined } from '../src/table/lastDefined.ts'
import { readBulkCommand } from '../src/table/protocol.ts'
import { appShared, fixture, fixtureDir } from './helpers/fixtures.ts'
import { installInertiaServer, type StubAnswer, type StubRequest, type StubServer } from './helpers/inertia-server.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

// Without the fixture's flash toast, so the toasts a test sees are the ones it caused.
const app: SharedProps = { ...appShared<SharedProps>(), notify: [] }
const fullTable = fixture<Table>('table/valid/full.json')

let mounted: Mounted | undefined
let server: StubServer | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  server?.restore()
  server = undefined
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  useToast().clear()
})

const ENDPOINT = '/_xk/table/admin.items'
const ARCHIVE = `${ENDPOINT}/buttons/archive`

/** Hostile `localHref` values: none may be rendered, followed or requested. */
const HOSTILE_HREFS = [
  '//evil.example/x',
  '/\\evil.example',
  'https://evil.example/x',
  'javascript:alert(1)',
  'data:text/html,x',
  '/a\tb',
  '/a\nb',
  '/a b',
  '/a/%2e%2e/logout',
  '/a/%2F/b',
  '/a/%5c/b',
  '/a/%252e%252e/b',
  '/./x',
  '/x/../y',
  '\\\\evil.example',
  ' /x',
  '',
  42,
  null,
  { href: '/x' },
]

// ---------------------------------------------------------------------------
// Pure readers

describe('commands: reading the schema', () => {
  it('reads the valid command fixtures; bulk commands are not row or toolbar commands', () => {
    expect(readCommand(fixture('command/valid/global-link.json'), 'global')).toMatchObject({
      key: 'create',
      kind: 'link',
      href: '/admin/items/create',
      newTab: false,
    })
    expect(readCommand(fixture('command/valid/row-link.json'), 'row')).toMatchObject({ key: 'open', kind: 'link' })
    expect(readCommand(fixture('command/valid/row-action.json'), 'row')).toMatchObject({
      key: 'archive',
      kind: 'action',
      confirm: { title: 'Archive item?', message: 'It will be hidden from lists.', danger: true },
    })
    expect(readCommand(fixture('command/valid/row-modal.json'), 'row')).toMatchObject({ key: 'edit', kind: 'modal', modal: { form: 'admin.items.edit-form', endpoint: '/_xk/form/admin.items.edit-form', mode: 'modal' } })
    expect(readCommand(fixture('command/valid/bulk.json'), 'row')).toBeUndefined()
    expect(readCommand(fixture('command/valid/bulk.json'), 'global')).toBeUndefined()
  })

  it.each(fixtureDir('command/invalid'))('renders nothing for the invalid fixture %s, in either scope', (_path, command) => {
    expect(readCommand(command, 'row')).toBeUndefined()
    expect(readCommand(command, 'global')).toBeUndefined()
  })

  it.each(fixtureDir('command/valid'))('renders the valid fixture %s in its own scope unless it is a bulk command', (_path, command) => {
    const { scope } = command as { scope: string }
    const read = readCommand(command, scope === 'global' ? 'global' : 'row')
    if (scope === 'bulk') {
      expect(read).toBeUndefined()
    } else {
      expect(read).toBeDefined()
    }
  })

  it.each([
    ['an old-style nested action with its confirm', { action: { method: 'archive', confirm: 'Sure?' } }],
    ['an old-style action without confirm', { action: { method: 'archive' } }],
    ['the old global flag', { global: false }],
    ['an unknown key', { method: 'archive' }],
    ['a misspelled confirm', { confirmation: 'Sure?' }],
    ['a prototype key', JSON.parse('{"__proto__": {"confirm": "Sure?"}}') as object],
    ['fields (bulk only)', { fields: [] }],
    ['backgroundOnly (bulk only)', { backgroundOnly: false }],
    ['realtime (bulk only)', { realtime: true }],
    ['a bad target on an action', { target: '_top' }],
    ['a hostile href on an action', { href: 'javascript:alert(1)' }],
    ['a protocol-relative href on an action', { href: '//evil.example/x' }],
    ['a modal that is not a formRef', { modal: { form: 'Bad Form' } }],
    ['a modal with an extra key', { modal: { form: 'f', method: 'archive' } }],
    ['a modal that is a string', { modal: 'f' }],
  ])('drops a row action with %s', (_name, patch) => {
    const base = { key: 'archive', scope: 'row', kind: 'action', title: 'Archive' }
    expect(readCommand({ ...base, ...patch }, 'row')).toBeUndefined()
    expect(readCommand({ ...base, ...patch, scope: 'global' }, 'global')).toBeUndefined()
    expect(readCommand({ key: 'open', scope: 'row', kind: 'link', title: 'Open', href: '/items', ...patch }, 'row')).toBeUndefined()
  })

  it.each([
    ['an icon outside the token pattern', { icon: '"><img' }],
    ['an icon that is not a string', { icon: 3 }],
    ['a raw CSS color', { color: '#f00' }],
    ['a color that is not a string', { color: 1 }],
    ['a class with markup', { class: '"><script>' }],
    ['a class that is not a string', { class: ['a'] }],
    ['a description over 4000 characters', { description: 'x'.repeat(4001) }],
    ['a description that is not a string', { description: { html: '<b>' } }],
    ['a size outside 1..12', { size: 13 }],
    ['a size that is not an integer', { size: 1.5 }],
    ['a modal fill with a bad name', { modal: { form: 'f', fill: { 'a-b': 1 } } }],
    ['a modal fill with an object value', { modal: { form: 'f', fill: { a: {} } } }],
    ['a modal with an unknown mode', { modal: { form: 'f', mode: 'popup' } }],
  ])('drops a command with %s', (_name, patch) => {
    expect(readCommand({ key: 'archive', scope: 'row', kind: 'action', title: 'Archive', ...patch }, 'row')).toBeUndefined()
    expect(readCommand({ key: 'create', scope: 'global', kind: 'link', title: 'Create', href: '/x', ...patch }, 'global')).toBeUndefined()
  })

  it('keeps a command with every schema property it may carry', () => {
    const command = readCommand(
      {
        key: 'archive',
        scope: 'row',
        kind: 'action',
        title: 'Archive',
        icon: 'i-lucide-archive',
        description: 'Hides the item',
        color: 'danger',
        class: 'font-bold',
        href: '/admin/items',
        target: '_blank',
        modal: { form: 'admin.items.edit-form', mode: 'slideover', fill: { name: '$q' } },
        confirm: 'Sure?',
        size: 3,
      },
      'row',
    )
    // `href` and `target` only steer a link: an action keeps neither.
    expect(command).toEqual({ key: 'archive', kind: 'action', title: 'Archive', icon: 'i-lucide-archive', description: 'Hides the item', className: 'font-bold', color: 'error', newTab: false, confirm: { message: 'Sure?', danger: false } })
  })

  it('reads the command fixtures of every href rule as refused', () => {
    for (const name of ['href-backslash-host', 'href-https-absolute', 'href-javascript', 'href-newline-in-path', 'href-protocol-relative', 'href-tab-in-path']) {
      const command = fixture(`command/invalid/${name}.json`) as { scope: 'global' | 'row' }
      expect(readCommand(command, command.scope), name).toBeUndefined()
    }
  })

  it.each(HOSTILE_HREFS)('drops a link command whose href is %j', (href) => {
    expect(readCommand({ key: 'open', scope: 'row', kind: 'link', title: 'Open', href }, 'row')).toBeUndefined()
  })

  it('drops commands with a bad key, scope, kind, title or target', () => {
    const base = { key: 'archive', scope: 'row', kind: 'action', title: 'Archive' }
    expect(readCommand(base, 'row')).toBeDefined()
    for (const patch of [
      { key: 'Archive' },
      { key: '../x' },
      { key: 'a/b' },
      { key: 'a'.repeat(65) },
      { key: 7 },
      { scope: 'global' },
      { scope: 'bulk' },
      { kind: 'modal' },
      { kind: 'script' },
      { title: '' },
      { title: '   ' },
      { title: 'x'.repeat(4001) },
      { title: 3 },
    ]) {
      expect(readCommand({ ...base, ...patch }, 'row'), JSON.stringify(patch)).toBeUndefined()
    }
    expect(readCommand({ key: 'open', scope: 'row', kind: 'link', title: 'Open', target: '_top' }, 'row')).toBeUndefined()
    expect(readCommand({ key: 'open', scope: 'row', kind: 'link', title: 'Open', target: '_blank' }, 'row')?.newTab).toBe(true)
  })

  it('keeps icon tokens of the spec pattern only and maps colors', () => {
    expect(readCommand({ key: 'a', scope: 'row', kind: 'action', title: 'A', icon: 'i-lucide-archive', color: 'danger' }, 'row')).toMatchObject({
      icon: 'i-lucide-archive',
      color: 'error',
    })
    // A value that breaks its schema definition drops the whole command (fix round 2).
    expect(readCommand({ key: 'a', scope: 'row', kind: 'action', title: 'A', icon: '"><img' }, 'row')).toBeUndefined()
    expect(readCommand({ key: 'a', scope: 'row', kind: 'action', title: 'A', color: 'red;x' }, 'row')).toBeUndefined()
    // A valid color token the renderer does not know is neutral.
    expect(readCommand({ key: 'a', scope: 'row', kind: 'action', title: 'A', color: 'teal-ish' }, 'row')?.color).toBe('neutral')
    // No color: the renderer picks one (neutral in rows, primary in the toolbar).
    expect(readCommand({ key: 'a', scope: 'row', kind: 'action', title: 'A' }, 'row')?.color).toBeUndefined()
    expect(readCommand({ key: 'a', scope: 'row', kind: 'action', title: 'A', color: 'gray' }, 'row')?.color).toBe('neutral')
  })

  it('reads confirm blocks; a broken one drops the command (never unconfirmed)', () => {
    expect(readConfirm(undefined)).toBeUndefined()
    expect(readConfirm('Sure?')).toEqual({ message: 'Sure?', danger: false })
    expect(readConfirm('')).toEqual({ message: '', danger: false })
    expect(readConfirm({ message: 'M', title: 'T', confirmLabel: 'Yes', cancelLabel: 'No', danger: true })).toEqual({
      message: 'M',
      title: 'T',
      confirmLabel: 'Yes',
      cancelLabel: 'No',
      danger: true,
    })
    for (const broken of [{}, { title: 'T' }, { message: 3 }, { message: 'M', extra: 1 }, { message: 'M', danger: 'yes' }, { message: 'M', title: 5 }, 3, [], null, 'x'.repeat(4001)]) {
      expect(readConfirm(broken), JSON.stringify(broken)).toBeNull()
    }
    expect(readCommand({ key: 'a', scope: 'row', kind: 'action', title: 'A', confirm: { title: 'no message' } }, 'row')).toBeUndefined()
  })

  it('reads the table: global links and actions (D39), can=false hides, duplicates keep the first', () => {
    const commands = tableCommands(fullTable)
    expect(commands.global.map((command) => command.key)).toEqual(['create'])
    // The modal "edit" opens its form (D59).
    expect(commands.row.map((command) => command.key)).toEqual(['edit', 'archive'])

    const table = {
      can: { archive: false, create: true },
      buttons: {
        global: [
          { key: 'create', scope: 'global', kind: 'link', title: 'Create', href: '/items/new' },
          { key: 'import', scope: 'global', kind: 'action', title: 'Import' },
          { key: 'nohref', scope: 'global', kind: 'link', title: 'No href' },
          { key: 'create', scope: 'global', kind: 'link', title: 'Second', href: '/elsewhere' },
        ],
        row: [
          { key: 'archive', scope: 'row', kind: 'action', title: 'Archive' },
          { key: 'open', scope: 'row', kind: 'link', title: 'Open' },
          { key: 'open', scope: 'row', kind: 'action', title: 'Duplicate' },
        ],
      },
    } as unknown as Table
    const read = tableCommands(table)
    // D39: a global action posts to buttons/{key} without rowKey; a global link needs its href.
    expect(read.global.map((command) => [command.key, command.kind])).toEqual([
      ['create', 'link'],
      ['import', 'action'],
    ])
    expect(read.row.map((command) => [command.key, command.kind])).toEqual([['open', 'link']])
    expect(tableCommands({ buttons: 'x' } as unknown as Table)).toEqual({ global: [], row: [] })
    expect(tableCommands({} as Table)).toEqual({ global: [], row: [] })
  })
})

describe('commands: targets (D25) and rows', () => {
  it('builds exactly endpoint + "/buttons/" + key', () => {
    expect(buttonTarget(ENDPOINT, 'archive')).toBe(ARCHIVE)
    expect(buttonTarget('/x', 'mark-read_2')).toBe('/x/buttons/mark-read_2')
  })

  it.each(['/', '//evil.example', '/\\evil', 'https://evil.example/x', '/a/', '/a/../b', '/a/%2e', '/a b', '/a?x=1', '', 3, `/${'a'.repeat(2100)}`])(
    'refuses the endpoint %j',
    (endpoint) => {
      expect(buttonTarget(endpoint, 'archive')).toBeUndefined()
    },
  )

  it.each(['Archive', '../x', 'a/b', 'a\\b', '.', '..', '', 'a'.repeat(65), 7, null])('refuses the command key %j', (key) => {
    expect(buttonTarget(ENDPOINT, key)).toBeUndefined()
  })

  it('refuses a target that grows past the localHref length', () => {
    const endpoint = `/${'a'.repeat(2040)}`
    expect(buttonTarget(endpoint, 'archive')).toBeUndefined()
  })

  const archive = readCommand({ key: 'archive', scope: 'row', kind: 'action', title: 'Archive' }, 'row')!
  const open = readCommand({ key: 'open', scope: 'row', kind: 'link', title: 'Open', href: '/items' }, 'row')!
  const view = readCommand({ key: 'view', scope: 'row', kind: 'link', title: 'View' }, 'row')!
  const all: TableCommand[] = [archive, open, view]

  it('shows only the commands the row lists, in schema order', () => {
    const row = { key: 12, cells: {}, buttons: ['view', 'archive', 'unknown', 'Bad/key'], links: { view: '/items/12' } }
    expect(rowCommands(ENDPOINT, all, row)).toEqual([
      { command: archive, kind: 'action', target: ARCHIVE, rowKey: 12 },
      { command: view, kind: 'link', href: '/items/12' },
    ])
  })

  it('shows nothing for a row without buttons or with a broken list', () => {
    for (const buttons of [undefined, null, 'archive', { archive: true }]) {
      expect(rowCommands(ENDPOINT, all, { key: 1, cells: {}, buttons })).toEqual([])
    }
    expect(rowCommands(ENDPOINT, all, { key: 1, cells: {}, buttons: [] })).toEqual([])
  })

  it.each(['a/b', 'a\\b', '.', '..', '', 2 ** 53, 1.5, -0.5, null, undefined, { id: 1 }, 'x'.repeat(192)])(
    'gives a row with the key %j no command at all',
    (key) => {
      expect(rowCommands(ENDPOINT, all, { key, cells: {}, buttons: ['archive', 'open', 'view'], links: { view: '/items/1' } })).toEqual([])
    },
  )

  it('keeps string keys as strings in the body', () => {
    expect(rowCommands(ENDPOINT, [archive], { key: 'ord-7', cells: {}, buttons: ['archive'] })).toEqual([
      { command: archive, kind: 'action', target: ARCHIVE, rowKey: 'ord-7' },
    ])
  })

  describe('row confirmation text (D96)', () => {
    const full = fixture<Table>('table/valid/full.json')
    const rowSet = (full.buttons!.row as unknown[]).map((item) => readCommand(item, 'row')!)
    const keysOf = (items: ReturnType<typeof rowCommands>) => items.map((item) => item.command.key)

    it('rewords the confirmation the command shows, keeping danger and the labels it leaves out', () => {
      const row = fixture<TableData>('table-data/valid/row-confirms.json').rows[0]!
      const archived = rowCommands(ENDPOINT, rowSet, row).find((item) => item.command.key === 'archive')!
      expect(archived.command.confirm).toEqual({ title: 'Archive item', message: 'Archive item Alpha Widget (#12)?', danger: true })
      expect(rowSet[1]!.confirm!.message).toBe('It will be hidden from lists.')
    })

    it('a string entry keeps the title; an entry for an unconfirmed modal is ignored; danger is never weakened', () => {
      const row = fixture<TableData>('table-data/valid/row-confirms-string.json').rows[0]!
      const items = rowCommands(ENDPOINT, rowSet, row)
      expect(keysOf(items)).toEqual(['edit', 'archive'])
      expect(items[0]!.command.confirm).toBeUndefined()
      expect(items[1]!.command.confirm).toEqual({ title: 'Archive item?', message: 'Archive item Alpha Widget (#12)?', danger: true })
      const weaker = rowCommands(ENDPOINT, rowSet, { ...row, confirms: { archive: { message: 'Sure?', danger: false } } })
      expect(weaker[1]!.command.confirm!.danger).toBe(true)
    })

    it('rewords the D87 default of an action, which then shows the row text', () => {
      const plain = readCommand({ key: 'archive', scope: 'row', kind: 'action', title: 'Archive' }, 'row')!
      const [item] = rowCommands(ENDPOINT, [plain], { key: 12, cells: {}, buttons: ['archive'], confirms: { archive: { message: 'Archive #12?', confirmLabel: 'Archive it' } } })
      expect(item!.command.confirm).toEqual({ message: 'Archive #12?', confirmLabel: 'Archive it', danger: false })
      const off = readCommand({ key: 'archive', scope: 'row', kind: 'action', title: 'Archive', confirm: false }, 'row')!
      expect(rowCommands(ENDPOINT, [off], { key: 12, cells: {}, buttons: ['archive'], confirms: { archive: 'Archive #12?' } })[0]!.command.confirm).toBeUndefined()
    })

    it.each(fixtureDir<TableData>('table-data/invalid').filter(([path]) => path.includes('row-confirm')))('fails closed on %s: the confirmed command is dropped for the row', (_path, data) => {
      expect(keysOf(rowCommands(ENDPOINT, rowSet, data.rows[0]!))).toEqual(['edit'])
    })

    it('a malformed entry drops its command even when it shows no confirmation', () => {
      expect(keysOf(rowCommands(ENDPOINT, rowSet, { key: 12, cells: {}, buttons: ['edit', 'archive'], confirms: { edit: false } }))).toEqual(['archive'])
    })

    it('in a malformed confirms object, also drops an unconfirmed command whose own entry is malformed', () => {
      expect(keysOf(rowCommands(ENDPOINT, rowSet, { key: 12, cells: {}, buttons: ['edit', 'archive'], confirms: { edit: false, 'Bad Key': 'x' } }))).toEqual([])
    })

    it('ignores entries, valid or not, for commands the row does not list', () => {
      expect(keysOf(rowCommands(ENDPOINT, rowSet, { key: 12, cells: {}, buttons: ['edit'], confirms: { archive: false, other: 'Run?' } }))).toEqual(['edit'])
    })

    it('rewords a confirmed link and a confirmed modal too', () => {
      const link = readCommand({ key: 'open', scope: 'row', kind: 'link', title: 'Open', href: '/items', confirm: 'Leave?' }, 'row')!
      const modal = readCommand({ key: 'edit', scope: 'row', kind: 'modal', title: 'Edit', modal: { form: 'f' }, confirm: { title: 'Edit?', message: 'Open it?' } }, 'row')!
      const items = rowCommands(ENDPOINT, [link, modal], { key: 12, cells: {}, buttons: ['open', 'edit'], confirms: { open: 'Leave #12?', edit: 'Edit #12?' } })
      expect(items.map((item) => item.command.confirm)).toEqual([
        { message: 'Leave #12?', danger: false },
        { title: 'Edit?', message: 'Edit #12?', danger: false },
      ])
    })

    it('a malformed confirms object drops a row action confirmed only by the D87 default', () => {
      const plain = readCommand({ key: 'archive', scope: 'row', kind: 'action', title: 'Archive' }, 'row')!
      expect(rowCommands(ENDPOINT, [plain], { key: 12, cells: {}, buttons: ['archive'], confirms: [] })).toEqual([])
    })
  })

  it.each(HOSTILE_HREFS)('drops a row link %j instead of falling back to the command href', (href) => {
    const row = { key: 3, cells: {}, buttons: ['open', 'view'], links: { open: href, view: href } }
    expect(rowCommands(ENDPOINT, all, row)).toEqual([])
  })

  it('falls back to the command href when the row has no link of its own; no href at all drops it', () => {
    const row = { key: 3, cells: {}, buttons: ['open', 'view'] }
    expect(rowCommands(ENDPOINT, all, row)).toEqual([{ command: open, kind: 'link', href: '/items' }])
  })

  it('reads only own link keys (no prototype lookups)', () => {
    const proto = readCommand({ key: 'constructor', scope: 'row', kind: 'link', title: 'Proto' }, 'row')!
    expect(rowCommands(ENDPOINT, [proto], { key: 1, cells: {}, buttons: ['constructor'], links: {} })).toEqual([])
  })

  it('builds no action for a table whose endpoint is refused', () => {
    expect(rowCommands('//evil.example', all, { key: 1, cells: {}, buttons: ['archive'] })).toEqual([])
  })

  it('reads a buttonResponse body and nothing else', () => {
    expect(readButtonResponse({})).toEqual({ redirect: undefined, notify: [] })
    expect(readButtonResponse({ redirect: '/items', notify: [{ id: 'a' }] })).toEqual({ redirect: '/items', notify: [{ id: 'a' }] })
    // D115: unknown members are ignored ({ ok: true } reads as {}); an Inertia page object is never a command answer.
    expect(readButtonResponse({ ok: true })).toEqual({ redirect: undefined, notify: [] })
    for (const bad of [undefined, null, [], 'x', { notify: 'x' }, { redirect: '/x', component: 'Xitekit' }]) {
      expect(readButtonResponse(bad), JSON.stringify(bad)).toBeUndefined()
    }
  })
})

// ---------------------------------------------------------------------------
// Rendered table page

/** A demo-like items table: a global "Create" link, a row modal "Edit", a row "Archive" action with a confirm, a row "Open" link. */
function itemsTable(patch: Partial<Table> = {}): Table {
  return {
    $v: 1,
    kind: 'table',
    id: 'admin.items',
    title: 'Items',
    endpoint: ENDPOINT,
    columns: [
      { type: 'text', name: 'id', title: 'ID', format: 'id' },
      { type: 'text', name: 'name', title: 'Name' },
      { type: 'actions', name: 'actions' },
    ],
    buttons: {
      global: [{ key: 'create', scope: 'global', kind: 'link', title: 'Create', href: '/admin/items/create' }],
      row: [
        { key: 'edit', scope: 'row', kind: 'modal', title: 'Edit', modal: { form: 'admin.items.edit-form' } },
        { key: 'open', scope: 'row', kind: 'link', title: 'Open' },
        { key: 'archive', scope: 'row', kind: 'action', title: 'Archive', confirm: 'Archive this item?' },
      ],
    },
    ...patch,
  } as unknown as Table
}

function itemsData(names: string[] = ['Alpha', 'Beta'], buttons: string[] = ['edit', 'open', 'archive']): TableData {
  return {
    rows: names.map((name, index) => ({
      key: index + 1,
      cells: { id: { v: index + 1 }, name: { v: name } },
      buttons,
      links: { open: `/admin/items/${index + 1}` },
    })),
    meta: { page: 1, perPage: 25, total: names.length, lastPage: 1, sort: '', search: { term: '', fields: {}, strict: false }, filters: {}, ignored: [] },
  } as unknown as TableData
}

interface PageOptions {
  url?: string
  xitekit?: Xitekit
  delay?: number
  /** Answer to `POST {ARCHIVE}`. Default: 303 back to the page with a toast and new rows. */
  archive?: (request: StubRequest) => StubAnswer
}

async function renderItems(schema: Table = itemsTable(), initial: TableData = itemsData(), options: PageOptions = {}): Promise<Mounted> {
  const url = options.url ?? '/admin/items'
  server = installInertiaServer({ delay: options.delay })
  let next = initial
  server.route('GET', url, (request) => ({
    page: { component: 'Test', url: new URL(request.url, window.location.origin).pathname, props: { schema, xk: app, data: next } },
  }))
  server.route('GET', '/admin/items/1', () => ({ page: { component: 'Test', url: '/admin/items/1', props: { schema, xk: app, data: initial } } }))
  server.route(
    'POST',
    ARCHIVE,
    options.archive ??
      (() => {
        next = itemsData(['Beta'])
        return { redirect: url }
      }),
  )
  mounted = await mount(XitekitPage, { schema, xk: app, errors: {}, data: initial }, options.xitekit ?? createXitekit(), url)
  await flush(5)
  return mounted
}

function root(): HTMLElement {
  return mounted!.root
}

function command(key: string, row = 0): HTMLElement | null {
  return root().querySelectorAll('[data-xk="row-commands"]')[row]?.querySelector<HTMLElement>(`[data-xk-command="${key}"]`) ?? null
}

function posts(): StubRequest[] {
  return (server?.sent ?? []).filter((request) => request.method.toUpperCase() === 'POST')
}

function okButton(): HTMLButtonElement | null {
  return document.body.querySelector<HTMLButtonElement>('[data-xk="command-confirm-ok"]')
}

function cancelButton(): HTMLButtonElement | null {
  return document.body.querySelector<HTMLButtonElement>('[data-xk="command-confirm-cancel"]')
}

function toastTitles(): string[] {
  return useToast().toasts.value.map((toast) => String(toast.title))
}

describe('table page: global buttons and row commands', () => {
  it('puts the server class and the plain-text description on global and row buttons', async () => {
    const schema = itemsTable()
    const buttons = schema.buttons as unknown as { global: Record<string, unknown>[]; row: Record<string, unknown>[] }
    Object.assign(buttons.global[0], { description: 'New <b>item</b>', class: 'uppercase' })
    Object.assign(buttons.row[2], { description: 'Hides <i>it</i> &amp; more', class: 'font-bold' })
    await renderItems(schema)
    const create = root().querySelector<HTMLElement>('[data-xk="table-toolbar"] [data-xk-command="create"]')!
    expect(create.getAttribute('title')).toBe('New item')
    expect(create.className).toContain('uppercase')
    expect(command('archive')?.getAttribute('aria-description')).toBe('Hides it & more')
    expect(command('archive')?.className).toContain('font-bold')
    expect(command('edit')?.hasAttribute('aria-description')).toBe(false)
  })

  it('renders the demo-like page: Create in the toolbar, Open, Edit and Archive per row', async () => {
    await renderItems()
    expect(mounted!.errors).toEqual([])
    const create = root().querySelector<HTMLAnchorElement>('[data-xk="table-toolbar"] a[data-xk-command="create"]')
    expect(create?.getAttribute('href')).toBe('/admin/items/create')
    expect(create?.textContent?.trim()).toBe('Create')
    expect(root().querySelectorAll('[data-xk="row-commands"]')).toHaveLength(2)
    expect(command('open')?.getAttribute('href')).toBe('/admin/items/1')
    expect(command('open', 1)?.getAttribute('href')).toBe('/admin/items/2')
    expect(command('archive')?.tagName).toBe('BUTTON')
    // Icon buttons: the title is the accessible name (and the tooltip), never only a hover text.
    expect(command('archive')?.getAttribute('aria-label')).toBe('Archive')
    expect(command('archive')?.textContent?.trim()).toBe('')
    expect(command('edit')?.querySelector('.iconify, svg, [class*="i-lucide"]')).not.toBeNull()
    expect(command('edit')?.tagName).toBe('BUTTON')
    expect(command('edit')?.getAttribute('data-xk-command-kind')).toBe('modal')
    // The actions column header has an accessible name.
    expect(root().querySelector('thead')?.textContent).toContain('Actions')
    expect(server!.sent).toEqual([])
  })

  it('puts a table page\'s global commands opposite the breadcrumbs, named even when phones show only the icon', async () => {
    await renderItems()
    const actions = root().querySelector('[data-xk="page-nav"] [data-xk="page-actions"]')!
    const create = actions.querySelector<HTMLElement>('[data-xk="table-toolbar"] [data-xk-command="create"]')
    expect(create).not.toBeNull()
    expect(create?.getAttribute('aria-label')).toBe('Create')
    expect(root().querySelector('[data-xk="table-view"] [data-xk="table-toolbar"]')).toBeNull()
  })

  it('renders the spec full table fixture with its global and row commands', async () => {
    const data = fixture<TableData>('table-data/valid/full.json')
    server = installInertiaServer()
    mounted = await mount(XitekitPage, { schema: fullTable, xk: app, errors: {}, data }, createXitekit(), '/admin/items')
    await flush(5)
    expect(root().querySelector('[data-xk="table-toolbar"] a[href="/admin/items/create"]')).not.toBeNull()
    expect(root().querySelector('[data-xk-command="archive"]')).not.toBeNull()
    expect(root().querySelector('[data-xk-command="edit"]')?.getAttribute('data-xk-command-kind')).toBe('modal')
  })

  it('shows a row only the commands its buttons list', async () => {
    const data = itemsData(['Alpha', 'Beta'])
    ;(data.rows[1] as { buttons?: string[] }).buttons = ['open']
    delete (data.rows[0] as { buttons?: string[] }).buttons
    await renderItems(itemsTable(), data)
    expect(command('archive', 0)).toBeNull()
    // Row 0 has no buttons: its cell is empty (no group at all).
    expect(root().querySelectorAll('[data-xk="row-commands"]')).toHaveLength(1)
    expect(root().querySelector('[data-xk="row-commands"] [data-xk-command="open"]')?.getAttribute('href')).toBe('/admin/items/2')
    expect(root().querySelector('[data-xk-command="archive"]')).toBeNull()
  })

  it('renders no button for a row action carrying an old-style nested confirm, and sends nothing', async () => {
    const table = itemsTable()
    // The §2.3 prose shape: the confirmation sits in `action`, which the schema does not define.
    table.buttons!.row![2] = { key: 'archive', scope: 'row', kind: 'action', title: 'Archive', action: { method: 'archive', confirm: 'Sure?' } } as never
    table.buttons!.global = [{ key: 'create', scope: 'global', kind: 'link', title: 'Create', href: '/admin/items/create', global: true } as never]
    await renderItems(table)
    expect(mounted!.errors).toEqual([])
    expect(root().querySelector('[data-xk-command="archive"]')).toBeNull()
    expect(root().querySelector('[data-xk-command="create"]')).toBeNull()
    // The valid row link next to it stays.
    expect(command('open')?.getAttribute('href')).toBe('/admin/items/1')
    for (const button of root().querySelectorAll<HTMLElement>('[data-xk="table-view"] button')) {
      button.click()
    }
    await flush(5)
    expect(okButton()).toBeNull()
    expect(posts()).toEqual([])
  })

  it('leaves the actions column out when no row command can be shown', async () => {
    await renderItems(itemsTable({ buttons: { global: [], row: [{ key: 'edit', scope: 'row', kind: 'modal', title: 'Edit', modal: { form: 'f', endpoint: '//evil' } }] } } as never))
    expect(root().querySelectorAll('thead th')).toHaveLength(2)
    expect(root().querySelector('[data-xk="table-toolbar"]')).toBeNull()
  })

  it.each(HOSTILE_HREFS.filter((href) => typeof href === 'string'))('renders no link for the row link %j', async (href) => {
    const data = itemsData(['Alpha'])
    ;(data.rows[0] as { links: Record<string, unknown> }).links = { open: href }
    await renderItems(itemsTable(), data)
    expect(command('open')).toBeNull()
    for (const anchor of root().querySelectorAll('[data-xk="table-view"] a[href]')) {
      const value = anchor.getAttribute('href')!
      expect(value.startsWith('/') && !value.startsWith('//') && !value.includes('\\')).toBe(true)
    }
  })

  it('renders no action for a table whose endpoint is refused, and sends nothing', async () => {
    await renderItems(itemsTable({ endpoint: '//evil.example/x' } as never))
    expect(root().querySelector('[data-xk-command="archive"]')).toBeNull()
    expect(command('open')).not.toBeNull()
    expect(server!.sent).toEqual([])
  })

  it('navigates a row link with an Inertia visit', async () => {
    await renderItems()
    command('open')!.click()
    await flush(10)
    const visit = server!.sent.find((request) => request.url.endsWith('/admin/items/1'))
    expect(visit?.method.toUpperCase()).toBe('GET')
    expect(visit?.headers['x-inertia']).toBe('true')
  })

  it('opens a _blank link as a plain anchor with noopener noreferrer', async () => {
    const table = itemsTable()
    ;(table.buttons!.row![1] as { target?: string }).target = '_blank'
    ;(table.buttons!.global![0] as { target?: string }).target = '_blank'
    await renderItems(table)
    for (const anchor of [command('open'), root().querySelector('[data-xk="table-toolbar"] a')]) {
      expect(anchor?.getAttribute('target')).toBe('_blank')
      expect(anchor?.getAttribute('rel')).toBe('noopener noreferrer')
    }
  })

  it('confirms first; cancel sends nothing', async () => {
    await renderItems()
    command('archive')!.click()
    await flush(5)
    expect(document.body.textContent).toContain('Archive this item?')
    expect(document.body.textContent).toContain('Are you sure?')
    expect(posts()).toEqual([])
    cancelButton()!.click()
    await flush(5)
    expect(okButton()).toBeNull()
    expect(posts()).toEqual([])
    // Escape closes it the same way.
    command('archive')!.click()
    await flush(5)
    document.body.querySelector('[role="dialog"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush(5)
    expect(posts()).toEqual([])
  })

  it('shows each row its own confirmation text, escaped, and drops a malformed one for that row only (D96)', async () => {
    const data = itemsData()
    const rows = data.rows as unknown as Record<string, unknown>[]
    rows[0]!.confirms = { archive: 'Archive <b>Alpha</b> (#1)?' }
    rows[1]!.confirms = { archive: { message: '   ' } }
    await renderItems(itemsTable(), data)
    expect(command('archive', 1)).toBeNull()
    expect(command('edit', 1)).not.toBeNull()
    command('archive')!.click()
    await flush(5)
    const dialog = document.body.querySelector('[role="dialog"]')!
    expect(dialog.textContent).toContain('Archive <b>Alpha</b> (#1)?')
    expect(dialog.querySelector('b')).toBeNull()
    expect(dialog.textContent).not.toContain('Archive this item?')
    cancelButton()!.click()
    await flush(5)
    expect(posts()).toEqual([])
  })

  it('confirm sends POST {endpoint}/buttons/{key} {rowKey} as an Inertia visit; the 303 answer reloads rows and toasts', async () => {
    const schema = itemsTable()
    let next = itemsData(['Beta'])
    await renderItems(schema, itemsData(), {
      archive: () => ({ redirect: '/admin/items' }),
    })
    server!.route('GET', '/admin/items', () => ({
      page: {
        component: 'Test',
        url: '/admin/items',
        props: { schema, xk: { ...app, notify: [{ id: 'archived-1', type: 'success', message: 'Archived.' }] }, data: next },
      },
    }))
    command('archive', 1)!.click()
    await flush(5)
    okButton()!.click()
    await flush(15)
    expect(posts()).toHaveLength(1)
    const post = posts()[0]!
    expect(post.url.replace(window.location.origin, '')).toBe(ARCHIVE)
    // D40: `return` is the page URL the 303 lands on.
    expect(post.body).toEqual({ rowKey: 2, return: '/admin/items' })
    expect(post.headers['x-inertia']).toBe('true')
    expect(post.headers['x-xitekit']).toBeUndefined()
    expect(root().querySelectorAll('tbody tr[data-slot="tr"]')).toHaveLength(1)
    expect(toastTitles()).toContain('Archived.')
    next = itemsData(['Gamma'])
    expect(root().querySelector('[data-xk="table-page"]')?.getAttribute('data-xk-state')).toBe('ready')
  })

  it("echoes the XSRF-TOKEN cookie as X-XSRF-TOKEN on the action (Inertia's own CSRF handling), never in the URL", async () => {
    const table = itemsTable()
    ;(table.buttons!.row![2] as { confirm?: unknown }).confirm = false
    document.cookie = 'XSRF-TOKEN=synthetic-token-1'
    try {
      await renderItems(table)
      command('archive')!.click()
      await flush(15)
      expect(posts()).toHaveLength(1)
      expect(posts()[0]!.headers['x-xsrf-token']).toBe('synthetic-token-1')
      expect(posts()[0]!.url).not.toContain('synthetic-token-1')
    } finally {
      document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT'
    }
  })

  it('shows no commands in a ReadonlyTable', async () => {
    mounted = await mount(ReadonlyTable, { table: itemsTable(), data: itemsData() })
    expect(root().querySelectorAll('tbody tr[data-slot="tr"]')).toHaveLength(2)
    expect(root().querySelector('[data-xk-command], [data-xk="row-commands"], [data-xk="table-toolbar"]')).toBeNull()
    expect(root().querySelectorAll('thead th')).toHaveLength(2)
  })

  it('sends an action with confirm: false at once; a string key stays a string (D87)', async () => {
    const table = itemsTable()
    ;(table.buttons!.row![2] as { confirm?: unknown }).confirm = false
    const data = itemsData(['Alpha'])
    ;(data.rows[0] as { key: unknown }).key = 'ord-7'
    await renderItems(table, data)
    command('archive')!.click()
    await flush(15)
    expect(okButton()).toBeNull()
    expect(posts().map((request) => request.body)).toEqual([{ rowKey: 'ord-7', return: '/admin/items' }])
  })

  it('renders confirm texts as escaped text', async () => {
    const table = itemsTable()
    ;(table.buttons!.row![2] as { confirm?: unknown }).confirm = {
      title: '<img src=x onerror=alert(1)>',
      message: '<b>bold</b>',
      confirmLabel: '<i>go</i>',
      cancelLabel: 'Keep',
      danger: true,
    }
    ;(table.buttons!.row![2] as { title: string }).title = '<script>x</script>'
    await renderItems(table)
    expect(command('archive')?.getAttribute('aria-label')).toBe('<script>x</script>')
    command('archive')!.click()
    await flush(5)
    const dialog = document.body.querySelector('[role="dialog"]')!
    expect(dialog.textContent).toContain('<img src=x onerror=alert(1)>')
    expect(dialog.textContent).toContain('<b>bold</b>')
    expect(dialog.querySelector('img, b, i, script')).toBeNull()
    expect(okButton()?.textContent?.trim()).toBe('<i>go</i>')
    expect(cancelButton()?.textContent?.trim()).toBe('Keep')
    // The dialog is labelled by its title.
    const labelledBy = dialog.getAttribute('aria-labelledby')
    expect(labelledBy && document.getElementById(labelledBy)?.textContent).toContain('<img src=x onerror=alert(1)>')
  })

  it('disables every command while an action is on its way: a double click sends once', async () => {
    const table = itemsTable()
    ;(table.buttons!.row![2] as { confirm?: unknown }).confirm = false
    await renderItems(table, itemsData(), { delay: 60 })
    const button = command('archive') as HTMLButtonElement
    button.click()
    button.click()
    await flush(1)
    ;(command('archive', 1) as HTMLButtonElement).click()
    await flush(1)
    expect(posts()).toHaveLength(1)
    expect((command('archive') as HTMLButtonElement).disabled).toBe(true)
    expect((command('archive', 1) as HTMLButtonElement).disabled).toBe(true)
    expect(command('open')?.getAttribute('aria-disabled')).toBe('true')
    expect(command('open')?.getAttribute('href')).toBeNull()
    await new Promise((resolve) => setTimeout(resolve, 200))
    await flush(10)
    expect(posts()).toHaveLength(1)
    expect((command('archive') as HTMLButtonElement | null)?.disabled ?? false).toBe(false)
  })

  it.each([
    [403, 'You do not have access'],
    [404, 'Not found'],
    [409, 'Someone else changed this record. Reload to see the latest version.'],
    [500, 'Something went wrong'],
    [503, 'Something went wrong'],
    [400, 'Something went wrong'],
  ])('a plain %i shows an error toast and keeps the table usable', async (status, title) => {
    const table = itemsTable()
    ;(table.buttons!.row![2] as { confirm?: unknown }).confirm = false
    await renderItems(table, itemsData(), { archive: () => ({ status, body: { message: 'x' } }) })
    command('archive')!.click()
    await flush(15)
    expect(toastTitles()).toEqual([title])
    expect(root().querySelector('[data-xk="table-page"]')?.getAttribute('data-xk-state')).toBe('ready')
    expect(root().querySelectorAll('tbody tr[data-slot="tr"]')).toHaveLength(2)
    // Usable again: the command can be sent once more.
    expect((command('archive') as HTMLButtonElement).disabled).toBe(false)
    command('archive')!.click()
    await flush(15)
    expect(posts()).toHaveLength(2)
  })

  it('an Inertia error page (403) is not rendered: the table stays and a toast says why', async () => {
    const table = itemsTable()
    ;(table.buttons!.row![2] as { confirm?: unknown }).confirm = false
    await renderItems(table, itemsData(), {
      archive: () => ({ page: { component: 'XitekitError', url: '/admin/items', props: { status: 403, xk: app } }, status: 403 }),
    })
    command('archive')!.click()
    await flush(15)
    expect(toastTitles()).toEqual(['You do not have access'])
    expect(root().querySelector('[data-xk="table-page"]')).not.toBeNull()
  })

  it('a plain 422 shows its messages as escaped text', async () => {
    const table = itemsTable()
    ;(table.buttons!.row![2] as { confirm?: unknown }).confirm = false
    await renderItems(table, itemsData(), { archive: () => ({ status: 422, body: { message: 'Invalid', errors: { rowKey: ['<b>Gone</b>'] } } }) })
    command('archive')!.click()
    await flush(15)
    expect(useToast().toasts.value.map((toast) => [toast.title, toast.description, toast.color])).toEqual([['Something went wrong', '<b>Gone</b>', 'error']])
    // Rendered as text, never as markup.
    expect(document.body.innerHTML).toContain('&lt;b&gt;Gone&lt;/b&gt;')
    expect(document.body.innerHTML).not.toContain('<b>Gone</b>')
  })

  it('a 303 back with props.errors under the command key shows them in the table error area (D40)', async () => {
    const schema = itemsTable()
    ;(schema.buttons!.row![2] as { confirm?: unknown }).confirm = false
    await renderItems(schema, itemsData(), { archive: () => ({ redirect: '/admin/items?failed=1' }) })
    server!.route('GET', '/admin/items', (request) => ({
      page: {
        component: 'Test',
        url: '/admin/items',
        props: { schema, xk: app, data: itemsData(), errors: request.url.includes('failed=1') ? { archive: 'That <b>item</b> cannot be archived.' } : {} },
      },
    }))
    command('archive')!.click()
    await flush(15)
    expect(toastTitles()).toEqual(['Something went wrong'])
    const area = root().querySelector('[data-xk="table-messages"]')
    expect(area?.textContent).toContain('That <b>item</b> cannot be archived.')
    expect(area?.querySelector('b')).toBeNull()
  })

  it('a network error shows an error toast and re-enables the command', async () => {
    const table = itemsTable()
    ;(table.buttons!.row![2] as { confirm?: unknown }).confirm = false
    await renderItems(table, itemsData(), { archive: () => ({ networkError: true }) })
    command('archive')!.click()
    await flush(15)
    expect(toastTitles()).toEqual(['Something went wrong'])
    expect((command('archive') as HTMLButtonElement).disabled).toBe(false)
  })

  it.each([401, 419])('a %i shows an error and calls onSessionExpired', async (status) => {
    const onSessionExpired = vi.fn()
    const table = itemsTable()
    ;(table.buttons!.row![2] as { confirm?: unknown }).confirm = false
    await renderItems(table, itemsData(), { xitekit: createXitekit({ onSessionExpired }), archive: () => ({ status, body: {} }) })
    command('archive')!.click()
    await flush(15)
    expect(onSessionExpired).toHaveBeenCalledWith(status)
    expect(toastTitles()).toEqual(['Something went wrong'])
  })

  describe('a plain-JSON answer to the visit (tolerated fallback)', () => {
    async function answer(body: unknown, status = 200): Promise<void> {
      const table = itemsTable()
      ;(table.buttons!.row![2] as { confirm?: unknown }).confirm = false
      await renderItems(table, itemsData(), { archive: () => ({ status, body }) })
      server!.route('GET', '/admin/items/done', () => ({ page: { component: 'Test', url: '/admin/items/done', props: { schema: table, xk: app, data: itemsData(['Done']) } } }))
      command('archive')!.click()
      await flush(20)
    }

    function gets(): string[] {
      return server!.sent.filter((request) => request.method.toUpperCase() === 'GET').map((request) => request.url.replace(window.location.origin, ''))
    }

    it('keeps its toasts through a redirect to another actor\'s page, and drops the rest (docs/security.md §7)', async () => {
      const table = itemsTable()
      ;(table.buttons!.row![2] as { confirm?: unknown }).confirm = false
      await renderItems(table, itemsData(), { archive: () => ({ status: 200, body: { redirect: '/admin/items/done', notify: [{ id: 'j2', type: 'info', message: 'Now acting as Other.' }] } }) })
      const other = { ...app, user: { ...(app.user as object), id: 99, name: 'Other' } }
      server!.route('GET', '/admin/items/done', () => ({ page: { component: 'Test', url: '/admin/items/done', props: { schema: table, xk: other, data: itemsData(['Done']) }, clearHistory: true } }))
      useToast().add({ title: 'Earlier toast of the first user', duration: 0 })
      await flush()
      command('archive')!.click()
      await flush(20)
      expect(toastTitles()).toEqual(['Now acting as Other.'])
    })

    it('follows a localHref redirect and shows the toasts', async () => {
      await answer({ redirect: '/admin/items/done', notify: [{ id: 'j1', type: 'info', message: 'Archived (JSON).' }] })
      expect(gets()).toEqual(['/admin/items/done'])
      expect(toastTitles()).toEqual(['Archived (JSON).'])
    })

    it.each(HOSTILE_HREFS.filter((href) => typeof href === 'string' && href !== ''))('never follows the redirect %j: reloads the page instead', async (redirect) => {
      await answer({ redirect })
      expect(gets()).toEqual(['/admin/items'])
    })

    it('reloads after an empty 204', async () => {
      await answer('', 204)
      expect(gets()).toEqual(['/admin/items'])
      expect(toastTitles()).toEqual([])
    })

    it.each([[1, 2], '<html>login</html>', { redirect: '/x', component: 'Xitekit' }])('treats any other 2xx body (%j) as an error', async (body) => {
      await answer(body)
      expect(gets()).toEqual([])
      expect(toastTitles()).toEqual(['Something went wrong'])
    })

    it('drops malformed toasts', async () => {
      await answer({ notify: [{ id: 'ok', type: 'success', message: 'Fine.' }, { id: 'bad', type: 'shout', message: 'No.' }, { message: 'no id' }, 'x'] })
      expect(toastTitles()).toEqual(['Fine.'])
    })
  })

  it('puts more than three row commands behind a labelled dropdown', async () => {
    const table = itemsTable()
    const row = table.buttons!.row!
    row.unshift(
      { key: 'copy', scope: 'row', kind: 'link', title: 'Copy', href: '/admin/items/copy' } as never,
      { key: 'print', scope: 'row', kind: 'link', title: 'Print', href: '/admin/items/print' } as never,
      { key: 'publish', scope: 'row', kind: 'action', title: 'Publish' } as never,
    )
    await renderItems(table, itemsData(['Alpha'], ['open', 'archive', 'copy', 'print', 'publish']))
    // The first three stay icon buttons; the rest go behind "More actions".
    const inline = [...root().querySelectorAll('[data-xk="row-commands"] [data-xk-command]')].map((element) => element.getAttribute('data-xk-command'))
    expect(inline).toEqual(['copy', 'print', 'publish'])
    const trigger = root().querySelector<HTMLButtonElement>('[data-xk="row-commands-menu"]')!
    expect(trigger.getAttribute('aria-label')).toBe('More actions')
    // Keyboard opens the menu (reka-ui opens on Enter, Space or ArrowDown).
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await flush(10)
    const items = [...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')]
    expect(items.map((item) => item.textContent?.trim())).toEqual(['Open', 'Archive'])
    expect(document.body.querySelector('[role="menu"] a[href="/admin/items/1"]')).not.toBeNull()
    items[1]!.click()
    await flush(10)
    expect(document.body.textContent).toContain('Archive this item?')
    expect(posts()).toEqual([])
    okButton()!.click()
    await flush(15)
    expect(posts().map((request) => request.body)).toEqual([{ rowKey: 1, return: '/admin/items' }])
  })

  it('renders a global action as a toolbar button: confirm first, then POST buttons/{key} with {return} only (D39, D40)', async () => {
    const table = itemsTable()
    table.buttons!.global!.push(fixture('command/valid/global-action.json') as never)
    const key = (fixture('command/valid/global-action.json') as { key: string }).key
    await renderItems(table, itemsData(), { url: '/admin/items?sort=-name&filter%5Bx%5D=1' })
    server!.route('POST', `${ENDPOINT}/buttons/${key}`, () => ({ redirect: '/admin/items' }))
    const button = root().querySelector<HTMLButtonElement>(`[data-xk="table-toolbar"] [data-xk-command="${key}"]`)!
    expect(button.tagName).toBe('BUTTON')
    expect(button.getAttribute('data-xk-command-kind')).toBe('action')
    button.click()
    await flush(5)
    expect(posts()).toEqual([])
    okButton()!.click()
    await flush(15)
    expect(posts()).toHaveLength(1)
    expect(posts()[0]!.url.replace(window.location.origin, '')).toBe(`${ENDPOINT}/buttons/${key}`)
    expect(posts()[0]!.body).toEqual({ return: '/admin/items?sort=-name&filter%5Bx%5D=1' })
    expect(posts()[0]!.headers['x-inertia']).toBe('true')
  })

  it('a key in two scopes renders both; can.<key>: false hides both (D39, D43)', async () => {
    const table = itemsTable()
    table.buttons!.global!.push({ key: 'archive', scope: 'global', kind: 'action', title: 'Archive all' } as never)
    await renderItems(table)
    expect(root().querySelector('[data-xk="table-toolbar"] [data-xk-command="archive"]')).not.toBeNull()
    expect(command('archive')).not.toBeNull()
    mounted!.unmount()
    server!.restore()
    await renderItems({ ...table, can: { 'archive': false } } as Table)
    expect(root().querySelector('[data-xk-command="archive"]')).toBeNull()
  })

  it('asks for confirm: "" (D43: an empty confirm still asks)', async () => {
    const table = itemsTable()
    ;(table.buttons!.row![2] as { confirm?: unknown }).confirm = ''
    await renderItems(table)
    command('archive')!.click()
    await flush(5)
    expect(okButton()).not.toBeNull()
    expect(posts()).toEqual([])
  })

  it('gives every command button and link an accessible name', async () => {
    await renderItems()
    for (const element of root().querySelectorAll<HTMLElement>('[data-xk-command], [data-xk="row-commands-menu"]')) {
      const name = element.getAttribute('aria-label') ?? element.textContent?.trim() ?? ''
      expect(name.length).toBeGreaterThan(0)
    }
  })
})

describe('lazy table widget: row commands and global buttons', () => {
  const dashboard = {
    $v: 1,
    kind: 'dashboard',
    id: 'admin.home',
    title: 'Home',
    widgets: [{ id: 'items', type: 'table', title: 'Items', url: '/_xk/dashboard/admin.home/widgets/items' }],
  }

  interface WidgetCall {
    method: string
    url: string
    headers: Record<string, string>
    body: unknown
  }

  /** `fetch` for the widget: its lazy load, and `POST ARCHIVE` answered by `archive`. */
  function stubWidgetFetch(table: Table, rows: () => string[], archive: () => Response): WidgetCall[] {
    const calls: WidgetCall[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string, init: RequestInit = {}) => {
        const method = init.method ?? 'GET'
        calls.push({
          method,
          url: String(input),
          headers: { ...(init.headers as Record<string, string>) },
          body: typeof init.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined,
        })
        if (method === 'POST' && String(input) === ARCHIVE) {
          return archive()
        }
        return new Response(JSON.stringify({ table, data: itemsData(rows()) }), { status: 200 })
      }),
    )
    return calls
  }

  async function mountDashboard(): Promise<void> {
    server = installInertiaServer()
    server.route('GET', '/admin', () => ({ page: { component: 'Test', url: '/admin', props: { schema: dashboard, xk: app } } }))
    server.route('GET', '/admin/items', () => ({ page: { component: 'Test', url: '/admin/items', props: { schema: itemsTable(), xk: app, data: itemsData(['Elsewhere']) } } }))
    mounted = await mount(XitekitPage, { schema: dashboard, xk: app, errors: {} }, createXitekit(), '/admin')
    await flush(15)
  }

  function widgetTable(): Table {
    const table = itemsTable({ id: 'admin.home.items' } as never)
    ;(table.buttons!.row![2] as { confirm?: unknown }).confirm = false
    return table
  }

  it('posts an action as plain JSON (no Inertia visit, no return), shows its toasts and reloads its rows (D40)', async () => {
    let names = ['Alpha', 'Beta']
    const calls = stubWidgetFetch(widgetTable(), () => names, () => {
      names = ['Beta']
      return new Response(JSON.stringify({ notify: [{ id: 'w-1', type: 'success', message: 'Archived.' }] }), { status: 200 })
    })
    await mountDashboard()
    const widget = root().querySelector('[data-xk="table-widget"]')!
    expect(widget.getAttribute('data-xk-state')).toBe('ready')
    expect(widget.querySelector('[data-xk="table-toolbar"] a[href="/admin/items/create"]')).not.toBeNull()
    widget.querySelector<HTMLButtonElement>('[data-xk-command="archive"]')!.click()
    await flush(20)
    expect(posts()).toEqual([])
    const action = calls.find((call) => call.method === 'POST')!
    expect(action.url).toBe(ARCHIVE)
    expect(action.body).toEqual({ rowKey: 1 })
    expect(action.headers['X-Xitekit']).toBe('1')
    expect(action.headers['X-Inertia']).toBeUndefined()
    expect(calls.map((call) => call.method)).toEqual(['GET', 'POST', 'GET'])
    expect(toastTitles()).toContain('Archived.')
    expect(root().querySelectorAll('[data-xk="table-widget"] tbody tr[data-slot="tr"]')).toHaveLength(1)
  })

  it('posts a global action of a widget as plain JSON with {} (no rowKey, no return), after the default confirmation (D87)', async () => {
    const table = widgetTable()
    table.buttons!.global!.push({ key: 'recalc', scope: 'global', kind: 'action', title: 'Recalculate' } as never)
    const calls: WidgetCall[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string, init: RequestInit = {}) => {
        calls.push({ method: init.method ?? 'GET', url: String(input), headers: {}, body: typeof init.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined })
        return init.method === 'POST' ? new Response(null, { status: 204 }) : new Response(JSON.stringify({ table, data: itemsData() }), { status: 200 })
      }),
    )
    await mountDashboard()
    root().querySelector<HTMLButtonElement>('[data-xk="table-widget"] [data-xk="table-toolbar"] [data-xk-command="recalc"]')!.click()
    await flush(10)
    expect(calls.filter((call) => call.method === 'POST')).toEqual([])
    expect(document.body.querySelector('[role="dialog"]')?.textContent).toContain('Run “Recalculate”?')
    okButton()!.click()
    await flush(20)
    expect(calls.filter((call) => call.method === 'POST').map((call) => [call.url, call.body])).toEqual([[`${ENDPOINT}/buttons/recalc`, {}]])
  })

  it('treats a 204 as {} and reloads the rows', async () => {
    let names = ['Alpha', 'Beta']
    const calls = stubWidgetFetch(widgetTable(), () => names, () => {
      names = ['Beta']
      return new Response(null, { status: 204 })
    })
    await mountDashboard()
    root().querySelector<HTMLButtonElement>('[data-xk="table-widget"] [data-xk-command="archive"]')!.click()
    await flush(20)
    expect(calls.map((call) => call.method)).toEqual(['GET', 'POST', 'GET'])
    expect(toastTitles()).toEqual([])
    expect(root().querySelectorAll('[data-xk="table-widget"] tbody tr[data-slot="tr"]')).toHaveLength(1)
  })

  it('an HTML 200 (a login page) or an Inertia page object is an error, not a success', async () => {
    for (const answer of ['<html>login</html>', JSON.stringify({ component: 'Xitekit', props: {}, url: '/x' })]) {
      const calls = stubWidgetFetch(widgetTable(), () => ['Alpha'], () => new Response(answer, { status: 200 }))
      await mountDashboard()
      root().querySelector<HTMLButtonElement>('[data-xk="table-widget"] [data-xk-command="archive"]')!.click()
      await flush(20)
      expect(calls.map((call) => call.method)).toEqual(['GET', 'POST'])
      expect(toastTitles()).toEqual(['Something went wrong'])
      mounted!.unmount()
      mounted = undefined
      server!.restore()
      useToast().clear()
    }
  })

  it('follows a localHref redirect of the answer and loads nothing more; a hostile one is not followed', async () => {
    let redirect = '/admin/items'
    const calls = stubWidgetFetch(widgetTable(), () => ['Alpha'], () => new Response(JSON.stringify({ redirect }), { status: 200 }))
    await mountDashboard()
    root().querySelector<HTMLButtonElement>('[data-xk="table-widget"] [data-xk-command="archive"]')!.click()
    await flush(20)
    expect(root().querySelector('[data-xk="table-widget"]')).toBeNull()
    expect(root().textContent).toContain('Elsewhere')
    expect(calls.map((call) => call.method)).toEqual(['GET', 'POST'])

    mounted!.unmount()
    server!.restore()
    redirect = '//evil.example/x'
    const again = stubWidgetFetch(widgetTable(), () => ['Alpha'], () => new Response(JSON.stringify({ redirect }), { status: 200 }))
    await mountDashboard()
    root().querySelector<HTMLButtonElement>('[data-xk="table-widget"] [data-xk-command="archive"]')!.click()
    await flush(20)
    expect(root().querySelector('[data-xk="table-widget"]')).not.toBeNull()
    expect(server!.sent.filter((request) => request.url.includes('evil'))).toEqual([])
    expect(again.map((call) => call.method)).toEqual(['GET', 'POST', 'GET'])
  })

  it.each([
    [403, null, 'You do not have access'],
    [404, null, 'Not found'],
    [409, JSON.stringify({ message: 'x' }), 'Someone else changed this record. Reload to see the latest version.'],
    [422, JSON.stringify({ message: 'Invalid.', errors: { archive: ['Cannot archive <b>this</b>.'] } }), 'Something went wrong'],
    [429, JSON.stringify({ message: 'Too many attempts. Try again in 60 seconds.' }), 'Something went wrong'],
    [500, null, 'Something went wrong'],
  ])('a %i answer shows an error toast, keeps the rows and retries nothing', async (status, body, title) => {
    const calls = stubWidgetFetch(widgetTable(), () => ['Alpha', 'Beta'], () =>
      new Response(body, { status, headers: status === 429 ? { 'Retry-After': '60' } : {} }),
    )
    await mountDashboard()
    root().querySelector<HTMLButtonElement>('[data-xk="table-widget"] [data-xk-command="archive"]')!.click()
    await flush(20)
    expect(calls.map((call) => call.method)).toEqual(['GET', 'POST'])
    expect(toastTitles()).toEqual([title])
    expect(root().querySelectorAll('[data-xk="table-widget"] tbody tr[data-slot="tr"]')).toHaveLength(2)
    if (status === 422) {
      expect(useToast().toasts.value[0]!.description).toBe('Cannot archive <b>this</b>.')
    }
    if (status === 429) {
      expect(useToast().toasts.value[0]!.description).toBe('Too many attempts. Try again in 60 seconds.')
    }
    // The command is enabled again.
    expect(root().querySelector<HTMLButtonElement>('[data-xk="table-widget"] [data-xk-command="archive"]')!.disabled).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// Links with `confirm` (review S1): confirmed first, cancel goes nowhere

describe('links with confirm', () => {
  const BROKEN_CONFIRMS: [string, unknown][] = [
    ['an object without message', { title: 'no message' }],
    ['an extra key', { message: 'm', extra: 1 }],
    ['a non-boolean danger', { message: 'm', danger: 'yes' }],
    ['a non-string message', { message: 7 }],
    ['a text over 4000 characters', 'x'.repeat(4001)],
    ['a number', 42],
    ['null', null],
    ['an array', ['m']],
  ]

  it('reads confirm on row and global links, string and object', () => {
    expect(readCommand({ key: 'open', scope: 'row', kind: 'link', title: 'Open', confirm: 'Leave?' }, 'row')?.confirm).toEqual({ message: 'Leave?', danger: false })
    expect(
      readCommand({ key: 'export', scope: 'global', kind: 'link', title: 'Export', href: '/x', confirm: { message: 'Export all?', title: 'Export', danger: true } }, 'global')?.confirm,
    ).toEqual({ message: 'Export all?', title: 'Export', danger: true })
  })

  it.each(BROKEN_CONFIRMS)('drops a row or global link whose confirm is %s: it never navigates unconfirmed', (_name, confirm) => {
    expect(readCommand({ key: 'open', scope: 'row', kind: 'link', title: 'Open', confirm }, 'row')).toBeUndefined()
    expect(readCommand({ key: 'export', scope: 'global', kind: 'link', title: 'Export', href: '/x', confirm }, 'global')).toBeUndefined()
  })

  it('globalLink keeps links with a checked href only', () => {
    const link = readCommand({ key: 'export', scope: 'global', kind: 'link', title: 'Export', href: '/x', confirm: 'Sure?' }, 'global')!
    expect(globalLink(link)).toEqual({ command: link, kind: 'link', href: '/x' })
    // The reader already drops a global link without href (schema); globalLink refuses one built by hand.
    expect(readCommand({ key: 'nohref', scope: 'global', kind: 'link', title: 'No' }, 'global')).toBeUndefined()
    expect(globalLink({ key: 'nohref', kind: 'link', title: 'No', newTab: false })).toBeUndefined()
    expect(globalLink(readCommand({ key: 'run', scope: 'row', kind: 'action', title: 'Run' }, 'row')!)).toBeUndefined()
  })

  function confirmLinkTable(confirm: unknown, target?: string): Table {
    const table = itemsTable()
    Object.assign(table.buttons!.row![1] as object, { confirm, target })
    Object.assign(table.buttons!.global![0] as object, { confirm, target })
    return table
  }

  function toolbarCommand(key = 'create'): HTMLElement | null {
    return root().querySelector<HTMLElement>(`[data-xk="table-toolbar"] [data-xk-command="${key}"]`)
  }

  function visits(path: string): StubRequest[] {
    return (server?.sent ?? []).filter((request) => request.url.replace(window.location.origin, '') === path)
  }

  it.each([['Open this item?'], [{ message: 'Open this item?', title: 'Leave the list', confirmLabel: 'Go' }]])(
    'renders a row link with confirm %j as a button (no href) and navigates only after the confirm button',
    async (confirm) => {
      await renderItems(confirmLinkTable(confirm))
      const open = command('open')!
      expect(open.tagName).toBe('BUTTON')
      expect(open.getAttribute('href')).toBeNull()
      expect(open.getAttribute('data-xk-command-kind')).toBe('link')
      expect(root().querySelector('[data-xk="row-commands"] a[href="/admin/items/1"]')).toBeNull()
      open.click()
      await flush(5)
      expect(document.body.querySelector('[role="dialog"]')?.textContent).toContain('Open this item?')
      expect(server!.sent).toEqual([])
      okButton()!.click()
      await flush(15)
      expect(visits('/admin/items/1').map((request) => [request.method.toUpperCase(), request.headers['x-inertia']])).toEqual([['GET', 'true']])
      expect(posts()).toEqual([])
    },
  )

  it('cancel, Escape and a second row link go nowhere', async () => {
    await renderItems(confirmLinkTable('Open this item?'))
    command('open')!.click()
    await flush(5)
    cancelButton()!.click()
    await flush(5)
    expect(okButton()).toBeNull()
    command('open', 1)!.click()
    await flush(5)
    document.body.querySelector('[role="dialog"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush(10)
    expect(okButton()).toBeNull()
    expect(server!.sent).toEqual([])
  })

  it('follows the row link of the row that was clicked, not the command href', async () => {
    const table = confirmLinkTable('Sure?')
    ;(table.buttons!.row![1] as { href?: string }).href = '/admin/items/generic'
    await renderItems(table)
    server!.route('GET', '/admin/items/2', () => ({ page: { component: 'Test', url: '/admin/items/2', props: { schema: table, xk: app, data: itemsData() } } }))
    command('open', 1)!.click()
    await flush(5)
    okButton()!.click()
    await flush(15)
    expect(visits('/admin/items/2')).toHaveLength(1)
    expect(visits('/admin/items/generic')).toEqual([])
  })

  it.each([['Create one?'], [{ message: 'Create one?', danger: true }]])('a toolbar link with confirm %j asks first; cancel goes nowhere; confirm visits', async (confirm) => {
    await renderItems(confirmLinkTable(confirm))
    server!.route('GET', '/admin/items/create', () => ({ page: { component: 'Test', url: '/admin/items/create', props: { schema: itemsTable(), xk: app, data: itemsData() } } }))
    const create = toolbarCommand()!
    expect(create.tagName).toBe('BUTTON')
    expect(create.getAttribute('href')).toBeNull()
    expect(create.textContent?.trim()).toBe('Create')
    create.click()
    await flush(5)
    expect(document.body.querySelector('[role="dialog"]')?.textContent).toContain('Create one?')
    cancelButton()!.click()
    await flush(5)
    expect(server!.sent).toEqual([])
    toolbarCommand()!.click()
    await flush(5)
    okButton()!.click()
    await flush(15)
    expect(visits('/admin/items/create').map((request) => request.method.toUpperCase())).toEqual(['GET'])
  })

  it('opens a confirmed _blank link with window.open and noopener,noreferrer (row and toolbar); cancel opens nothing', async () => {
    const open = vi.fn(() => null)
    vi.stubGlobal('open', open)
    await renderItems(confirmLinkTable('New tab?', '_blank'))
    command('open')!.click()
    await flush(5)
    cancelButton()!.click()
    await flush(5)
    expect(open).not.toHaveBeenCalled()
    command('open')!.click()
    await flush(5)
    okButton()!.click()
    await flush(5)
    toolbarCommand()!.click()
    await flush(5)
    okButton()!.click()
    await flush(5)
    expect(open.mock.calls).toEqual([
      ['/admin/items/1', '_blank', 'noopener,noreferrer'],
      ['/admin/items/create', '_blank', 'noopener,noreferrer'],
    ])
    expect(server!.sent).toEqual([])
  })

  it('renders no row or toolbar link whose confirm is broken', async () => {
    await renderItems(confirmLinkTable({ title: 'no message' }))
    expect(command('open')).toBeNull()
    expect(toolbarCommand()).toBeNull()
    expect(root().querySelector('[data-xk="table-toolbar"]')).toBeNull()
    // The action next to it is unaffected.
    expect(command('archive')).not.toBeNull()
  })

  it('renders a confirm text of a link as escaped text', async () => {
    await renderItems(confirmLinkTable({ message: '<img src=x onerror=alert(1)>', title: '<b>t</b>' }))
    command('open')!.click()
    await flush(5)
    const dialog = document.body.querySelector('[role="dialog"]')!
    expect(dialog.textContent).toContain('<img src=x onerror=alert(1)>')
    expect(dialog.textContent).toContain('<b>t</b>')
    expect(dialog.querySelector('img, b')).toBeNull()
  })

  it('a command whose icon a button already shows goes into the menu, where labels show', async () => {
    const table = itemsTable()
    for (const command of table.buttons!.row!) {
      delete (command as { icon?: string }).icon
    }
    table.buttons!.row!.push({ key: 'details', scope: 'row', kind: 'link', title: 'Details', href: '/admin/items/details' } as never)
    await renderItems(table, itemsData(['Alpha'], ['open', 'archive', 'details']))
    // open and details both fall back to the generic link icon.
    const inline = [...root().querySelectorAll('[data-xk="row-commands"] [data-xk-command]')].map((element) => element.getAttribute('data-xk-command'))
    expect(inline).toEqual(['open', 'archive'])
    expect(root().querySelector('[data-xk="row-commands-menu"]')).not.toBeNull()
  })

  it('a link with confirm in the dropdown asks first and is not an anchor there either', async () => {
    const table = confirmLinkTable('Open this item?')
    table.buttons!.row!.unshift(
      { key: 'copy', scope: 'row', kind: 'link', title: 'Copy', href: '/admin/items/copy' } as never,
      { key: 'print', scope: 'row', kind: 'link', title: 'Print', href: '/admin/items/print' } as never,
      { key: 'share', scope: 'row', kind: 'link', title: 'Share', href: '/admin/items/share' } as never,
    )
    await renderItems(table, itemsData(['Alpha'], ['open', 'archive', 'copy', 'print', 'share']))
    const trigger = root().querySelector<HTMLButtonElement>('[data-xk="row-commands-menu"]')!
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await flush(10)
    expect(document.body.querySelector('[role="menu"] a[href="/admin/items/1"]')).toBeNull()
    expect(command('copy')?.tagName).toBe('A')
    const items = [...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')]
    items[0]!.click()
    await flush(10)
    expect(document.body.querySelector('[role="dialog"]')?.textContent).toContain('Open this item?')
    expect(server!.sent).toEqual([])
    okButton()!.click()
    await flush(15)
    expect(visits('/admin/items/1')).toHaveLength(1)
  })

  it('every link with confirm is disabled while an action is on its way', async () => {
    const table = confirmLinkTable('Sure?')
    ;(table.buttons!.row![2] as { confirm?: unknown }).confirm = false
    await renderItems(table, itemsData(), { delay: 60 })
    ;(command('archive') as HTMLButtonElement).click()
    await flush(1)
    expect((command('open') as HTMLButtonElement).disabled).toBe(true)
    expect((toolbarCommand() as HTMLButtonElement).disabled).toBe(true)
    ;(command('open') as HTMLButtonElement).click()
    await flush(1)
    expect(okButton()).toBeNull()
    await new Promise((resolve) => setTimeout(resolve, 200))
    await flush(10)
    expect(posts()).toHaveLength(1)
    expect(visits('/admin/items/1')).toEqual([])
  })
})

// ---------------------------------------------------------------------------
// One action at a time across every table of the app (review N1)

describe('one action at a time across tables', () => {
  const dashboard = {
    $v: 1,
    kind: 'dashboard',
    id: 'admin.home',
    title: 'Home',
    widgets: [
      { id: 'a', type: 'table', title: 'A', url: '/_xk/dashboard/admin.home/widgets/a' },
      { id: 'b', type: 'table', title: 'B', url: '/_xk/dashboard/admin.home/widgets/b' },
    ],
  }

  function widget(index: number): HTMLElement {
    return root().querySelectorAll<HTMLElement>('[data-xk="table-widget"]')[index]!
  }

  function archiveIn(index: number, row = 0): HTMLButtonElement {
    return widget(index).querySelectorAll('[data-xk="row-commands"]')[row]!.querySelector<HTMLButtonElement>('[data-xk-command="archive"]')!
  }

  async function renderDashboard(): Promise<{ calls: string[]; release: () => void }> {
    // Both widgets use the same endpoint, command keys and row keys: only the owner shows the spinner.
    const table = itemsTable()
    ;(table.buttons!.row![2] as { confirm?: unknown }).confirm = false
    const calls: string[] = []
    // The action answers only when the test releases it, so a slow runner cannot end the lock early.
    let release: () => void = () => {}
    const answered = new Promise<void>((resolve) => (release = resolve))
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string, init: RequestInit = {}) => {
        if (init.method === 'POST') {
          // Widget actions are plain JSON (D40); a pending one holds the lock.
          calls.push(`POST ${String(input)}`)
          await answered
          return new Response(null, { status: 204 })
        }
        calls.push(String(input))
        return new Response(JSON.stringify({ table: { ...table, id: `admin.home.${String(input).slice(-1)}` }, data: itemsData() }), { status: 200 })
      }),
    )
    server = installInertiaServer({ delay: 60 })
    server.route('GET', '/admin', () => ({ page: { component: 'Test', url: '/admin', props: { schema: dashboard, xk: app } } }))
    mounted = await mount(XitekitPage, { schema: dashboard, xk: app, errors: {} }, createXitekit(), '/admin')
    await flush(15)
    return { calls, release }
  }

  it('an action in one widget disables the commands of the other; a click there sends nothing and cancels nothing', async () => {
    const { calls, release } = await renderDashboard()
    expect(widget(0).getAttribute('data-xk-state')).toBe('ready')
    expect(widget(1).getAttribute('data-xk-state')).toBe('ready')
    archiveIn(0).click()
    await flush(1)
    expect(archiveIn(1).disabled).toBe(true)
    expect(archiveIn(1, 1).disabled).toBe(true)
    expect(widget(1).querySelector('[data-xk-command="open"]')?.getAttribute('aria-disabled')).toBe('true')
    expect(widget(1).querySelector('[data-xk="table-toolbar"] [data-xk-command="create"]')?.getAttribute('aria-disabled')).toBe('true')
    // Only the widget that runs the action shows the spinner.
    expect(archiveIn(0).querySelector('.animate-spin')).not.toBeNull()
    expect(archiveIn(1).querySelector('.animate-spin')).toBeNull()
    archiveIn(1).click()
    await flush(1)
    expect(calls.filter((call) => call.startsWith('POST'))).toHaveLength(1)
    release()
    await new Promise((resolve) => setTimeout(resolve, 250))
    await flush(15)
    // The first action ran to its end: its widget heard the answer and reloaded.
    expect(calls.filter((call) => call.startsWith('POST'))).toEqual([`POST ${ARCHIVE}`])
    expect(posts()).toEqual([])
    expect(calls.filter((url) => url.endsWith('/a'))).toHaveLength(2)
    expect(calls.filter((url) => url.endsWith('/b'))).toHaveLength(1)
    expect(archiveIn(0).disabled).toBe(false)
    expect(archiveIn(1).disabled).toBe(false)
  })

  it('releases the lock when the action visit is interrupted by another visit', async () => {
    const table = itemsTable()
    ;(table.buttons!.row![2] as { confirm?: unknown }).confirm = false
    await renderItems(table, itemsData(), { delay: 60 })
    ;(command('archive') as HTMLButtonElement).click()
    await flush(1)
    expect((command('archive') as HTMLButtonElement).disabled).toBe(true)
    const { router } = await import('@inertiajs/vue3')
    router.visit('/admin/items')
    await new Promise((resolve) => setTimeout(resolve, 250))
    await flush(15)
    expect(server!.sent.filter((request) => request.method.toUpperCase() === 'POST' && request.aborted)).toHaveLength(1)
    expect((command('archive') as HTMLButtonElement).disabled).toBe(false)
  })

  it('two apps do not share a lock', async () => {
    const { COMMAND_LOCK_KEY } = await import('../src/table/commandLock.ts')
    const first = createXitekit()
    const second = createXitekit()
    const locks: unknown[] = []
    for (const plugin of [first, second]) {
      const provided: Record<symbol, unknown> = {}
      plugin.install({ provide: (key: symbol, value: unknown) => (provided[key] = value) } as never)
      locks.push(provided[COMMAND_LOCK_KEY as symbol])
    }
    expect(locks[0]).toBeDefined()
    expect(locks[0]).not.toBe(locks[1])
  })
})

describe('confirm dialog while it closes', () => {
  it('useLastDefined keeps the last value that was not undefined', async () => {
    const source = shallowRef<string | undefined>(undefined)
    const scope = effectScope()
    const last = scope.run(() => useLastDefined(() => source.value))!
    expect(last.value).toBeUndefined()
    source.value = 'a'
    expect(last.value).toBe('a')
    source.value = undefined
    await nextTick()
    expect(last.value).toBe('a')
    source.value = 'b'
    expect(last.value).toBe('b')
    scope.stop()
  })

  it("keeps the server's texts and danger color while the modal animates out, and shows the next command's texts", async () => {
    // A close animation the test environment never finishes: the content stays mounted as `closed`,
    // as in a browser during the fade-out.
    const style = document.createElement('style')
    style.textContent = '[data-xk="dialog"] { animation-name: xk-test-fade; animation-duration: 1s; }'
    document.head.appendChild(style)
    try {
      const current = shallowRef<ReturnType<typeof readConfirm>>(
        readConfirm({ title: 'Archive item?', message: 'It will be hidden.', confirmLabel: 'Archive', cancelLabel: 'Keep', danger: true }),
      )
      const Host = defineComponent(() => () => h(CommandConfirmDialog, { confirm: current.value || undefined }))
      mounted = await mount(Host)
      await flush(5)
      const dialog = (): HTMLElement | null => document.body.querySelector<HTMLElement>('[data-xk="dialog"]')
      const texts = (): string[] => [dialog()?.textContent ?? '', cancelButton()?.textContent?.trim() ?? '', okButton()?.textContent?.trim() ?? '']
      expect(texts()).toEqual(['Archive item?It will be hidden.KeepArchive', 'Keep', 'Archive'])
      const dangerClass = okButton()!.className
      expect(dangerClass).toContain('error')

      current.value = undefined
      await flush(5)
      expect(dialog()?.getAttribute('data-state')).toBe('closed')
      expect(texts()).toEqual(['Archive item?It will be hidden.KeepArchive', 'Keep', 'Archive'])
      expect(okButton()!.className).toBe(dangerClass)

      current.value = readConfirm('Leave the page?')
      await flush(5)
      expect(dialog()?.getAttribute('data-state')).toBe('open')
      expect(texts()).toEqual(['Are you sure?Leave the page?CancelConfirm', 'Cancel', 'Confirm'])
      expect(okButton()!.className).not.toContain('error')
    } finally {
      style.remove()
    }
  })
})

describe('commands: default confirmation (D87)', () => {
  const action = { key: 'archive', scope: 'row', kind: 'action', title: 'Archive' }

  it('confirms an action without confirm by default, and not one with confirm: false', () => {
    expect(readCommand(action, 'row')?.confirm).toEqual({ message: '', danger: false, implicit: true })
    expect(readCommand({ ...action, scope: 'global' }, 'global')?.confirm?.implicit).toBe(true)
    expect(readCommand({ ...action, confirm: false }, 'row')?.confirm).toBeUndefined()
    expect(readCommand({ ...action, confirm: 'Sure?' }, 'row')?.confirm).toEqual({ message: 'Sure?', danger: false })
    expect(readCommand({ ...action, confirm: '' }, 'row')?.confirm).toEqual({ message: '', danger: false })
    expect(readCommand({ ...action, confirm: true }, 'row')).toBeUndefined()
  })

  it('never adds a default confirmation to a link or a modal; confirm: false there means none', () => {
    const link = { key: 'open', scope: 'row', kind: 'link', title: 'Open', href: '/items' }
    const modal = { key: 'edit', scope: 'row', kind: 'modal', title: 'Edit', modal: { form: 'items.edit' } }
    expect(readCommand(link, 'row')?.confirm).toBeUndefined()
    expect(readCommand({ ...link, confirm: false }, 'row')?.confirm).toBeUndefined()
    expect(readCommand(modal, 'row')?.confirm).toBeUndefined()
    expect(readCommand({ ...modal, confirm: false }, 'row')?.confirm).toBeUndefined()
  })

  it('confirms a bulk action without fields by default; one with fields is confirmed by its fields step', () => {
    const bulk = { key: 'archive', scope: 'bulk', kind: 'action', title: 'Archive' }
    const fields = [{ type: 'text', name: 'reason', label: 'Reason' }]
    expect(readBulkCommand(bulk)?.confirm?.implicit).toBe(true)
    expect(readBulkCommand({ ...bulk, fields: [] })?.confirm?.implicit).toBe(true)
    expect(readBulkCommand({ ...bulk, confirm: false })?.confirm).toBeUndefined()
    expect(readBulkCommand({ ...bulk, fields })?.confirm).toBeUndefined()
    expect(readBulkCommand({ ...bulk, fields, confirm: false })?.confirm).toBeUndefined()
    expect(readBulkCommand({ ...bulk, fields, confirm: 'Sure?' })?.confirm?.message).toBe('Sure?')
    expect(readBulkCommand({ ...bulk, confirm: true })).toBeUndefined()
  })

  it('a row action without confirm asks "Run “{command}”?" and posts only after the confirm button', async () => {
    const table = itemsTable()
    delete (table.buttons!.row![2] as { confirm?: unknown }).confirm
    await renderItems(table)
    command('archive')!.click()
    await flush(10)
    expect(posts()).toEqual([])
    const dialog = document.body.querySelector('[role="dialog"]')!
    expect(dialog.textContent).toContain('Are you sure?')
    expect(dialog.textContent).toContain('Run “Archive”?')
    okButton()!.click()
    await flush(15)
    expect(posts()).toHaveLength(1)
  })

  it('starts on the confirm button, or on cancel when the confirmation is danger', async () => {
    const current = shallowRef<ReturnType<typeof readConfirm>>(readConfirm('Run it?'))
    const Host = defineComponent(() => () => h(CommandConfirmDialog, { confirm: current.value || undefined, command: 'Archive' }))
    mounted = await mount(Host)
    await flush(10)
    expect(document.activeElement?.getAttribute('data-xk')).toBe('command-confirm-ok')
    current.value = undefined
    await flush(10)
    current.value = readConfirm({ message: 'Delete it?', danger: true })
    await flush(10)
    expect(document.activeElement?.getAttribute('data-xk')).toBe('command-confirm-cancel')
  })

  it('names the command and the selected count in the default message of a bulk run', async () => {
    const Host = defineComponent(() => () => h(CommandConfirmDialog, { confirm: { message: '', danger: false, implicit: true }, command: 'Mark read', selected: 12 }))
    mounted = await mount(Host)
    await flush(10)
    expect(document.body.querySelector('[role="dialog"]')?.textContent).toContain('Run “Mark read”? Selected rows: 12')
  })

  it('ignores the confirm button for 300 ms after opening and presses that began before, then answers once', async () => {
    confirmGrace.ms = 300
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000)
    const confirmed = vi.fn()
    const Host = defineComponent(() => () => h(CommandConfirmDialog, { confirm: { message: 'Sure?', danger: false }, onConfirm: confirmed }))
    mounted = await mount(Host)
    await flush(10)
    const ok = okButton()!
    // The second click of a double click: within the grace time.
    now.mockReturnValue(1100)
    ok.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    ok.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    ok.click()
    // A press that began within the grace time and ends after it.
    ok.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    now.mockReturnValue(1400)
    ok.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    // A key held since before the dialog: auto-repeat reaches the button.
    ok.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', repeat: true, bubbles: true }))
    ok.click()
    expect(confirmed).not.toHaveBeenCalled()
    ok.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    ok.click()
    ok.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    ok.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    expect(confirmed).toHaveBeenCalledTimes(1)
  })

  it('accepts a click without a pointer press once settled, and a keyboard click after a held key is released', async () => {
    confirmGrace.ms = 300
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000)
    const confirmed = vi.fn()
    const current = shallowRef(true)
    const Host = defineComponent(() => () => h(CommandConfirmDialog, { confirm: current.value ? { message: 'Sure?', danger: false } : undefined, onConfirm: confirmed }))
    mounted = await mount(Host)
    await flush(10)
    now.mockReturnValue(1400)
    okButton()!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    expect(confirmed).toHaveBeenCalledTimes(1)
    current.value = false
    await flush(10)
    now.mockReturnValue(2000)
    current.value = true
    await flush(10)
    now.mockReturnValue(2400)
    const ok = okButton()!
    ok.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true }))
    ok.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }))
    ok.click()
    expect(confirmed).toHaveBeenCalledTimes(2)
  })
})
