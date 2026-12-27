<script setup lang="ts">
import { MOTION, useMotion } from '../motion'
import type { TableColumn } from '@nuxt/ui'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UBadge from '@nuxt/ui/components/Badge.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UCheckbox from '@nuxt/ui/components/Checkbox.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import UFieldGroup from '@nuxt/ui/components/FieldGroup.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import UPagination from '@nuxt/ui/components/Pagination.vue'
import USelect from '@nuxt/ui/components/Select.vue'
import UTable from '@nuxt/ui/components/Table.vue'
import { router } from '@inertiajs/vue3'
import { computed, h, inject, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, useId, watch } from 'vue'
import { TooltipProvider } from 'reka-ui'
import { PAGE_ACTIONS_KEY, useXitekit, useXitekitI18n } from '../context'
import { usePhoneScreen } from '../screen'
import { cellView, cssClass, isIconToken, type CellFilter, type CellLabels } from '../dashboard/cells'
import ComponentCell from '../dashboard/ComponentCell.vue'
import TableCell from '../dashboard/TableCell.vue'
import { resolveField } from '../registry'
import { isSafeKey } from '../security/href'
import { isMasked } from '../security/masked'
import type { Column, NormalizedErrors, Row, Table, TableData } from '../spec'
import BulkAside from './BulkAside.vue'
import { commandIcon, commandIconRtlClass } from './commandMenu'
import CommandsMenu from './CommandsMenu.vue'
import CommandConfirm from './CommandConfirm.vue'
import ModalCommandDialog from '../form/ModalCommandDialog.vue'
import { fillOnCreate, type FillValue, type ModalRequest } from '../form/modal'
import { globalCommands, rowCommands, tableCommands } from './commands'
import { usePaletteCommands } from '../layouts/palette'
import { readIgnored } from './ignored'
import { isNarrowed, maskedNames, queryPairs, type FilterInput, type TableControls, type TableQuery } from './query'
import { readExport } from './tableExport'
import TableExportButton from './TableExportButton.vue'
import TableViewsMenu from './TableViewsMenu.vue'
import { queryFromViewState, readViews, viewStateOf, type ViewPair } from './views'
import { bulkCommands, isRevealable, isSelectableRow, keyId, revealedText, type BulkCommand } from './protocol'
import RowCommands from './RowCommands.vue'
import SelectionBar from './SelectionBar.vue'
import TableFilters from './TableFilters.vue'
import { useBulkRun } from './useBulkRun'
import { useReorder } from './useReorder'
import { useReveal } from './useReveal'
import { useSelection } from './useSelection'
import { commandId, useTableCommands, type CommandTransport } from './useTableCommands'

/**
 * One table, as a page (`kind: "table"`) or inside a dashboard widget: a
 * toolbar (search, `search[key]` inputs, strict toggle, filters), the rows,
 * and pagination. It shows exactly the controls `controls` offers (the
 * schema's, minus masked columns, minus what a widget's `features` switch
 * off) and never requests anything itself: every change is emitted as the
 * next `TableQuery`, and the owner turns it into a request (an Inertia visit
 * for a page, a plain-JSON load for a lazy widget). New `query` props (the
 * effective state of the next answer) replace the search draft and the
 * filters whose value changes; other filter inputs keep their typed text.
 *
 * Rapid changes: `query` is the owner's base, the query it sent last while
 * that request is on its way (`pending`), else the server's state. Every
 * change builds on it and folds in a search draft that was typed but not
 * sent yet, so a filter picked before the search debounce fires carries the
 * term, and a second filter picked before the first answer carries both.
 * Text typed while a request is pending is newer than its answer: it stays
 * (and its debounced search still runs) when that answer arrives.
 *
 * Commands (`commands.ts`): global commands (links, and actions posted
 * to `buttons/{key}` without `rowKey`, D39) sit in the toolbar, and an
 * `actions` column shows each row's commands (the ones its `buttons` list,
 * with checked links and `buttons/{key}` targets). Links with `confirm` ask
 * first (`useTableCommands`). Actions are a request the view makes itself:
 * `useTableCommands` confirms and sends them, as Inertia visits for a page
 * table and as plain-JSON calls for a widget (`transport`, D40), and emits
 * `commanded` after a success (a widget then refreshes).
 *
 * Selection and bulk commands (`useSelection`, `useBulkRun`) when the owner
 * allows them (`selection`) and the table is `selectable`: a checkbox
 * column (the schema's `checkbox` column, or one in front), the page
 * checkbox in its header, and the selection toolbar. Reorder (`useReorder`)
 * when the owner allows it (`reorder`) and the table has `sortableRows`: a
 * handle column (the schema's `drag_handle` column, or one in front) with
 * move up / move down buttons and native drag and drop, enabled only while
 * the rows are in the default order. Reveal (`useReveal`) on masked cells of
 * `revealable` columns. These calls are plain JSON; after a bulk run, a
 * reorder or `toggleShowSelected`, `refresh` asks the owner to load the
 * rows again. `noCommands` switches all of them off.
 *
 * Cells are escaped text, badges, safe links, relation items or media; a
 * masked cell shows its mask only, and a revealed value only after a
 * successful reveal answer.
 */
const props = defineProps<{
  table: Table
  data: TableData
  controls: TableControls
  query: TableQuery
  loading?: boolean
  /** Messages to show above the rows (a 422 on a filter, `props.errors`). Plain text. */
  messages?: readonly string[]
  /** A change the owner sent is on its way; `query` is that change. */
  pending?: boolean
  /** Hide the table's commands (toolbar links, `actions` column), selection, reorder and reveal, as in `ReadonlyTable`. */
  noCommands?: boolean
  /** The owner allows selection and bulk commands (a page; a widget with `features.selection`). */
  selection?: boolean
  /** The owner allows reorder (a page, D93; a lazy widget with `features.reorder`, D92). */
  reorder?: boolean
  /** A table page: global commands go to the layout's page-actions area, opposite the breadcrumbs. */
  pageActions?: boolean
  /** How actions travel: Inertia visits for a page table (the default), plain JSON for a widget (D40). */
  transport?: CommandTransport
  /** The owner offers the export control when the schema carries `export` (a page table, D245). */
  exportable?: boolean
  /** The owner offers the saved views menu when the schema carries `views` (a page table, D246). */
  views?: boolean
  /** The owner's URL holds no key of the table: the default view, if any, is applied once (D246 item 6). */
  applyDefaultView?: boolean
}>()

const emit = defineEmits<{
  change: [query: TableQuery]
  /** A row action succeeded. */
  commanded: []
  /** The rows must be loaded again (after a bulk run, a reorder, `toggleShowSelected`). */
  refresh: []
}>()

/** A query change made while a move is on its way waits for it (D93 item 4); further changes build on it. */
const queuedChange = shallowRef<TableQuery>()
/** The query the controls show and build on: a waiting change, else the owner's. */
const shownQuery = computed<TableQuery>(() => queuedChange.value ?? props.query)


const { t, locale } = useXitekitI18n()
const { registry } = useXitekit()
const labels = computed<CellLabels>(() => ({ yes: t('ui.common.yes'), no: t('ui.common.no') }))

/**
 * The next query: the base (`query`), with the unsent search draft folded in
 * (back to page 1, the pending debounce dropped: the draft goes with this
 * change), then `patch`.
 */
function next(patch: Partial<TableQuery>): TableQuery {
  const base: TableQuery = { ...shownQuery.value, fields: { ...shownQuery.value.fields }, filters: { ...shownQuery.value.filters }, cleared: [...shownQuery.value.cleared] }
  if (searchChanged()) {
    clearTimeout(searchTimer)
    typedWhilePending = false
    Object.assign(base, searchDraft(), { page: 1 })
  }
  return { ...base, ...patch }
}

// ---- search ---------------------------------------------------------------
const term = ref('')
const fields = reactive<Record<string, string>>({})
const strict = ref(false)
let searchTimer: ReturnType<typeof setTimeout> | undefined
/** The search draft was edited while a change was on its way. */
let typedWhilePending = false

watch(
  () => props.query,
  (query, previous) => {
    // Typed while a request was on its way: the text is newer than the
    // answer (or the failure) that replaces the base, so it stays and its
    // debounce still runs. Anything else (a reload, back/forward, the answer
    // to what was typed) replaces the draft.
    if (previous !== undefined && typedWhilePending && searchChanged(previous)) {
      return
    }
    typedWhilePending = false
    clearTimeout(searchTimer)
    term.value = query.search
    strict.value = query.strict
    for (const key of Object.keys(fields)) {
      delete fields[key]
    }
    for (const field of props.controls.searchFields) {
      fields[field.key] = query.fields[field.key] ?? ''
    }
  },
  { immediate: true },
)

function searchChanged(against: TableQuery = shownQuery.value): boolean {
  if (term.value !== against.search || strict.value !== against.strict) {
    return true
  }
  return props.controls.searchFields.some((field) => (fields[field.key] ?? '') !== (against.fields[field.key] ?? ''))
}

/** The search inputs as query fields (empty `search[key]` inputs left out). */
function searchDraft(): Pick<TableQuery, 'search' | 'fields' | 'strict'> {
  const nextFields: Record<string, string> = {}
  for (const field of props.controls.searchFields) {
    const value = fields[field.key] ?? ''
    if (value.trim() !== '') {
      nextFields[field.key] = value
    }
  }
  return { search: term.value, fields: nextFields, strict: strict.value }
}

const toolbarEl = ref<HTMLElement | null>(null)

/** The bulk aside's button: only with a selection, a run on its way, or the aside open. */
const bulkButtonShown = computed(() => selectionOn.value && (selection.state.value.count > 0 || bulk.progress.value !== undefined || asideOpen.value))

const filtersPanelId = `xk-filters-${useId()}`

/** Focus back on the toolbar once the last chip has gone. */
function focusToolbar(): void {
  const root = toolbarEl.value
  const toggle = root?.querySelector<HTMLElement>('[data-xk="table-filters-toggle"]')
  const search = root?.querySelector<HTMLElement>('[data-xk="table-search"]')
  ;(toggle ?? (search instanceof HTMLInputElement ? search : search?.querySelector('input')))?.focus()
}

function toggleStrict(): void {
  strict.value = !strict.value
  applySearch()
}

/** The filter panel; it starts closed, active filters show as chips. */
const filtersOpen = ref(false)
const activeFilterCount = computed(() => props.controls.filters.filter((control) => shownQuery.value.filters[control.name] !== undefined).length)

/**
 * `search[key]` values the URL carries: their inputs are not shown for now
 * (owner: global search only), so each shows as a chip that removes it.
 */
const searchChips = computed(() =>
  props.controls.searchFields
    .filter((field) => (shownQuery.value.fields[field.key] ?? '').trim() !== '')
    .map((field) => ({ id: field.key, label: field.label, value: shownQuery.value.fields[field.key]! })),
)

function removeSearchField(key: string): void {
  fields[key] = ''
  applySearch()
}

/** "Clear all" under the filters also drops hidden `search[key]` values (`next` picks up the changed search draft). */
function clearAllNarrowing(): void {
  for (const chip of searchChips.value) {
    fields[chip.id] = ''
  }
  clearFilters()
}

function applySearch(): void {
  clearTimeout(searchTimer)
  if (!searchChanged()) {
    return
  }
  emitChange(next({ page: 1 }))
}

/** Typing applies the search after a pause; Enter or the button at once. */
function scheduleSearch(): void {
  if (props.pending === true) {
    typedWhilePending = true
  }
  clearTimeout(searchTimer)
  searchTimer = setTimeout(applySearch, 400)
}

onBeforeUnmount(() => clearTimeout(searchTimer))

// ---- filters --------------------------------------------------------------
function changeFilter(name: string, value: FilterInput | undefined): void {
  const control = props.controls.filters.find((filter) => filter.name === name)
  if (!control) {
    return
  }
  const filters = { ...shownQuery.value.filters }
  const cleared = new Set(shownQuery.value.cleared)
  /** A filter without a value: one with a `default` sends its blank form from now on (D36). */
  const clear = (filter: string): void => {
    delete filters[filter]
    if (props.controls.filters.some((item) => item.name === filter && item.hasDefault)) {
      cleared.add(filter)
    }
  }
  if (value === undefined) {
    clear(name)
  } else {
    filters[name] = value
    cleared.delete(name)
  }
  for (const reset of control.resetOnChange) {
    clear(reset)
  }
  emitChange(next({ page: 1, filters, cleared: [...cleared] }))
}

/**
 * Click to filter (D90 item 5): a scalar filter is set to the cell's value,
 * a `multiple` one to that one value (replacing the list); other filters,
 * search and sort stay, the page goes back to 1. Nothing happens when the
 * filter already holds exactly that value. `label` is the shown text, the
 * chip's label of an async value until its options load.
 */
function quickFilter(filter: CellFilter, label?: string): void {
  const control = props.controls.filters.find((item) => item.name === filter.name)
  if (control === undefined || !canQuickFilter(control.name)) {
    return
  }
  const current = shownQuery.value.filters[filter.name]
  const applied = control.shape === 'list' ? Array.isArray(current) && current.length === 1 && current[0] === filter.value : current === filter.value
  if (applied) {
    return
  }
  if (control.type === 'async_select' && label !== undefined && label !== '') {
    filterHints[filter.name] = { ...filterHints[filter.name], [filter.value]: label }
  }
  changeFilter(filter.name, control.shape === 'list' ? [filter.value] : filter.value)
}

/** Labels of async values applied from a cell, shown until the filter's options load. */
const filterHints = reactive<Record<string, Record<string, string>>>({})

/** Range and boolean filters are never quick filters (D90). */
function canQuickFilter(name: string | undefined): boolean {
  return props.controls.filters.some((item) => item.name === name && item.shape !== 'range' && item.type !== 'boolean')
}

function clearFilters(): void {
  const cleared = props.controls.filters.filter((filter) => filter.hasDefault).map((filter) => filter.name)
  emitChange(next({ page: 1, filters: {}, cleared }))
}

// ---- sort -----------------------------------------------------------------
type Direction = 'asc' | 'desc' | undefined

function direction(name: string): Direction {
  const key = props.controls.sortKeys[name]
  const first = (shownQuery.value.sort || props.controls.sortDefault).split(',')[0] ?? ''
  if (key === undefined || first === '') {
    return undefined
  }
  if (first === key) {
    return 'asc'
  }
  return first === `-${key}` ? 'desc' : undefined
}

/** Sort by a column: ascending first, then it toggles. */
function toggleSort(name: string): void {
  const key = props.controls.sortKeys[name]
  if (key === undefined) {
    return
  }
  emitChange(next({ page: 1, sort: direction(name) === 'asc' ? `-${key}` : key }))
}

const SORT_ICONS = { asc: 'i-lucide-arrow-up-narrow-wide', desc: 'i-lucide-arrow-down-wide-narrow' } as const

// ---- commands -------------------------------------------------------------
const commands = computed(() => (props.noCommands ? { global: [], row: [] } : tableCommands(props.table)))
const runner = useTableCommands({ transport: props.transport, onDone: () => emit('commanded') })
/** An action of any table is on its way, or one of this table waits for its confirmation. */
const busy = computed(() => runner.locked.value || runner.confirming.value !== undefined || runner.opened.value !== undefined)
/** The open modal command as a load request: the row key (none in the toolbar), and the search text for `$q`. */
// The search text as it was when the command was clicked: rows reloading under the dialog do not reload the form.
const openedSearch = ref('')
// D80: the applied `fillOnCreate` filters of the latest data answer when the command was clicked.
const openedFill = ref<Record<string, FillValue>>({})
watch(runner.opened, (item) => {
  if (item !== undefined) {
    openedSearch.value = shownQuery.value.search
    openedFill.value = {}
    openedFill.value = item.rowKey === undefined ? fillOnCreate(props.table.filters, props.data.meta, maskedNames(props.table)) : {}
  }
}, { flush: 'sync' })
const modalRequest = computed<ModalRequest | undefined>(() => {
  const item = runner.opened.value
  if (item === undefined) {
    return undefined
  }
  const request: ModalRequest = { ref: item.command.modal, search: openedSearch.value, title: item.command.title }
  if (item.rowKey !== undefined) {
    request.key = item.rowKey
  } else if (Object.keys(openedFill.value).length > 0) {
    request.fill = openedFill.value
  }
  return request
})

/**
 * After a modal save without `redirect` (D59 §6): a page table reloads its
 * `data` prop (filters, sort, page and search are in the URL); a widget
 * hands it to its owner (a lazy widget loads its rows again, an embedded one
 * reloads the page).
 */
function modalSaved(): void {
  if ((props.transport ?? 'inertia') === 'inertia') {
    router.reload({ only: ['data'] })
  } else {
    emit('commanded')
  }
}
const toolbarCommands = computed(() => globalCommands(props.table.endpoint, commands.value.global))
/** On a phone more than two global commands fold into one menu. */
const phone = usePhoneScreen()
const actionsArea = inject(PAGE_ACTIONS_KEY, undefined)
const actionsOwner = Symbol('table-page-actions')
const ownsActionsArea = ref(false)
onMounted(() => {
  if (props.pageActions === true && actionsArea && actionsArea.owner === undefined) {
    actionsArea.owner = actionsOwner
    ownsActionsArea.value = true
  }
})
onBeforeUnmount(() => {
  if (actionsArea?.owner === actionsOwner) actionsArea.owner = undefined
})
/** Global commands sit next to the breadcrumbs (the table page that claimed the layout's area), else in the toolbar. */
const actionsTarget = computed(() => (ownsActionsArea.value ? (actionsArea?.target.value ?? null) : null))
const commandsInPageNav = computed(() => actionsTarget.value !== null)
usePaletteCommands(() =>
  toolbarCommands.value.map((item) => ({
    id: `${String(props.table.endpoint)}:${item.kind}:${item.command.key}`,
    label: item.command.title,
    icon: item.command.icon,
    // The table title tells apart the same command of several tables on a dashboard.
    description: item.command.description ?? props.table.title,
    disabled: busy.value,
    run: () => runner.follow(item),
  })),
)

// ---- selection and bulk commands ------------------------------------------
const selectionOn = computed(() => !props.noCommands && props.selection === true && props.table.selectable === true)
const selection = useSelection({
  endpoint: () => props.table.endpoint,
  data: () => props.data,
  enabled: () => selectionOn.value,
  onRows: () => emit('refresh'),
  blocked: () => runner.locked.value,
})
const bulk = useBulkRun({ endpoint: () => props.table.endpoint, onEnd: () => emit('refresh') })
// D69 item 12: bulk command fields have no upload endpoint.
const UPLOAD_TYPES: ReadonlySet<string> = new Set(['file', 'media_gallery'])
/** Bulk commands whose fields all have a component (built in or the host's) and need no upload. */
const bulkList = computed(() =>
  selectionOn.value ? bulkCommands(props.table).filter((command) => command.fields.every((field) => resolveField(registry, field.type) !== undefined && !UPLOAD_TYPES.has(field.type))) : [],
)
const selectionBusy = computed(() => selection.busy.value || runner.locked.value || bulk.running.value !== undefined)
/** The command whose fields are asked, and the 422 errors of its last run. */
const asking = shallowRef<BulkCommand>()
const askErrors = shallowRef<NormalizedErrors>({})
/** The bulk aside; a 422 on a command's fields opens it again on that step. */
const asideOpen = ref(false)

// The aside gives focus back to its button on close; when the button is
// gone with it (nothing selected any more), focus goes to the toolbar.
watch(bulkButtonShown, async (shown) => {
  if (!shown) {
    await nextTick()
    if (document.activeElement === null || document.activeElement === document.body) {
      focusToolbar()
    }
  }
})
watch(asking, (command) => {
  if (command !== undefined) {
    asideOpen.value = true
  }
})
/** The run waiting for its confirmation. */
const confirmingRun = shallowRef<{ command: BulkCommand; fields: Record<string, unknown> }>()

function startBulk(command: BulkCommand): void {
  if (selectionBusy.value || selection.state.value.count === 0) {
    return
  }
  if (command.fields.length > 0) {
    askErrors.value = {}
    asking.value = command
    return
  }
  confirmOrRun(command, {})
}

/** The fields step's run is checked like a click on the command. */
const fieldsBlocked = computed(() => selection.state.value.count === 0 || selection.busy.value || runner.locked.value || bulk.running.value !== undefined)

function submitFields(fields: Record<string, unknown>): void {
  if (asking.value === undefined || fieldsBlocked.value) {
    return
  }
  confirmOrRun(asking.value, fields)
}

function confirmOrRun(command: BulkCommand, fields: Record<string, unknown>): void {
  if (command.confirm !== undefined) {
    confirmingRun.value = { command, fields }
    return
  }
  void runBulk(command, fields)
}

async function runBulk(command: BulkCommand, fields: Record<string, unknown>): Promise<void> {
  const errors = await bulk.run(command, fields, selection.state.value.state)
  if (errors !== undefined && command.fields.length > 0) {
    askErrors.value = errors
    asking.value = command
    return
  }
  asking.value = undefined
}

function confirmRun(): void {
  const waiting = confirmingRun.value
  confirmingRun.value = undefined
  if (waiting) {
    void runBulk(waiting.command, waiting.fields)
  }
}

// ---- reorder --------------------------------------------------------------
const reorderOn = computed(() => !props.noCommands && props.reorder === true && props.table.sortableRows === true)
/** D92/D93: the rows on screen are in the table's default order (from the last answer's `meta`). */
const defaultOrder = computed(() => defaultOrderOf(props.data.meta, props.controls.sortDefault))
/** Why the reorder controls are off, for every user (once per table, `aria-describedby` of the move buttons). */
const reorderHintId = `xk-reorder-hint-${useId()}`
const reorderHint = computed(() =>
  reorderOn.value && (!defaultOrder.value || selection.state.value.showSelected) ? t('ui.table.reorder_default_order') : undefined,
)
/** Moves are possible now: default order, nothing in flight, no refusal or throttle pending. */
const reorderActive = computed(
  () =>
    reorderOn.value &&
    defaultOrder.value &&
    !selection.state.value.showSelected &&
    !selection.busy.value &&
    !props.loading &&
    props.pending !== true &&
    !reorder.busy.value &&
    !reorder.refused.value &&
    !reorder.throttled.value,
)

/**
 * D92 item 3, D93 item 2: `meta.sort` is the table's `sort.default` (never a
 * descending one: that fails closed), and there is no filter and no search.
 */
function defaultOrderOf(meta: unknown, sortDefault: string): boolean {
  if (typeof meta !== 'object' || meta === null || sortDefault.startsWith('-')) {
    return false
  }
  const { sort, filters, search } = meta as { sort?: unknown; filters?: unknown; search?: unknown }
  const empty = (value: unknown) => typeof value === 'object' && value !== null && !Array.isArray(value) && Object.keys(value).length === 0
  const term = typeof search === 'object' && search !== null ? (search as { term?: unknown; fields?: unknown }) : undefined
  return sort === sortDefault && empty(filters) && term !== undefined && term.term === '' && empty(term.fields)
}

function emitChange(query: TableQuery): void {
  if (reorder.busy.value) {
    queuedChange.value = query
    return
  }
  emit('change', query)
}

const reorder = useReorder({
  endpoint: () => props.table.endpoint,
  data: () => props.data,
  onEnd: (reload, expired) => {
    const queued = queuedChange.value
    queuedChange.value = undefined
    if (expired) {
      return
    }
    if (queued !== undefined) {
      emit('change', queued)
    } else if (reload) {
      emit('refresh')
    }
  },
})
// A refusal (403/404) holds until the table itself is answered again, not only its rows (D93 item 4).
watch(
  () => props.table,
  () => {
    reorder.refused.value = false
  },
)
const rows = computed(() => reorder.rows.value ?? props.data.rows)
const motion = useMotion()
// Rows whose record was not on the page before this reload. Only they rise
// in: not on first render, not on a page, sort or filter change that keeps
// no row (everything is new then), and not rows that merely moved.
const freshRows = shallowRef<ReadonlySet<string>>(new Set())
watch(
  () => props.data.rows,
  (next, previous) => {
    const ids = (rows: readonly Row[]) => rows.flatMap((row) => (isSafeKey(row.key) ? [keyId(row.key)] : []))
    const before = new Set(ids(previous ?? []))
    const after = ids(next)
    freshRows.value = after.some((id) => before.has(id)) ? new Set(after.filter((id) => !before.has(id))) : new Set()
  },
)
const riseClass = motion(MOTION.rise)
function rowMotion(row: Row): string {
  return riseClass !== undefined && isSafeKey(row.key) && freshRows.value.has(keyId(row.key)) ? riseClass : ''
}
let dragFrom: number | undefined
// New rows mid-drag: the index no longer names the row that was picked up.
watch(
  () => props.data,
  () => {
    dragFrom = undefined
  },
)

function rowIndexAt(target: EventTarget | null): number | undefined {
  const tr = target instanceof Element ? target.closest('tr') : null
  const index = Number(tr?.querySelector('[data-xk-row-index]')?.getAttribute('data-xk-row-index'))
  return Number.isInteger(index) && index >= 0 ? index : undefined
}

function onDragStart(event: DragEvent, index: number): void {
  if (!reorderActive.value || runner.locked.value) {
    event.preventDefault()
    return
  }
  dragFrom = index
  event.dataTransfer?.setData('text/plain', String(index))
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
  }
}

function onDragOver(event: DragEvent): void {
  if (dragFrom !== undefined && rowIndexAt(event.target) !== undefined) {
    event.preventDefault()
  }
}

function onDrop(event: DragEvent): void {
  const from = dragFrom
  dragFrom = undefined
  const to = rowIndexAt(event.target)
  if (from === undefined || to === undefined || !reorderActive.value || runner.locked.value) {
    return
  }
  event.preventDefault()
  reorder.drop(from, to)
}

function onDragEnd(): void {
  dragFrom = undefined
}

// ---- reveal ---------------------------------------------------------------
const reveal = useReveal(() => props.table.endpoint)
watch(
  () => props.data,
  () => reveal.clear(),
)

// ---- columns --------------------------------------------------------------
const SELECT_COLUMN = '_xk_select'

/**
 * Columns of the view: `actions` only when a row command exists; the first
 * `checkbox` column with selection on (added in front when the schema has
 * none), the first `drag_handle` column with reorder on (never added), every
 * other checkbox and drag-handle column left out.
 */
function viewColumns(table: Table): Column[] {
  const out: Column[] = []
  let checkbox = false
  let handle = false
  for (const column of table.columns) {
    if (column.type === 'actions') {
      if (commands.value.row.length > 0) {
        out.push(column)
      }
    } else if (column.type === 'checkbox') {
      if (selectionOn.value && !checkbox) {
        out.push(column)
        checkbox = true
      }
    } else if (column.type === 'drag_handle') {
      if (reorderOn.value && !handle) {
        out.push(column)
        handle = true
      }
    } else {
      out.push(column)
    }
  }

  if (selectionOn.value && !checkbox) {
    out.unshift({ type: 'checkbox', name: SELECT_COLUMN } as Column)
  }
  return out
}

function renderCheckbox(row: Row): ReturnType<typeof h> {
  const selectable = isSelectableRow(row)
  return h(UCheckbox, {
    modelValue: selection.isChecked(row),
    disabled: selectionBusy.value || !selectable,
    'aria-label': t('ui.table.select_row'),
    'data-xk': 'row-select',
    'data-xk-row-key': selectable ? String(row.key) : undefined,
    'onUpdate:modelValue': (value: unknown) => selection.setRow(row, value === true),
  })
}

function renderHandle(index: number): ReturnType<typeof h> {
  const disabled = !reorderActive.value || runner.locked.value
  // A row moves only within the rows on screen (D92 item 4, D93 item 3).
  const first = index === 0
  const last = index === rows.value.length - 1
  const hint = reorderHint.value
  return h('div', { class: 'flex items-center gap-0.5', 'data-xk': 'row-reorder', 'data-xk-row-index': index, title: hint }, [
    h(
      'span',
      {
        class: disabled ? 'text-dimmed' : 'cursor-grab text-muted',
        draggable: !disabled,
        title: t('ui.table.drag_handle'),
        'aria-hidden': 'true',
        'data-xk': 'row-drag',
        onDragstart: (event: DragEvent) => onDragStart(event, index),
        onDragend: onDragEnd,
      },
      [h(UIcon, { name: 'i-lucide-grip-vertical', class: 'size-4 align-middle' })],
    ),
    h(UButton, {
      icon: 'i-lucide-chevron-up',
      color: 'neutral',
      variant: 'ghost',
      size: 'xs',
      square: true,
      disabled: disabled || first,
      'aria-label': t('ui.table.move_up'),
      'data-xk': 'row-move-up',
      'aria-describedby': hint === undefined ? undefined : reorderHintId,
      onClick: () => reorder.move(index, 'up'),
    }),
    h(UButton, {
      icon: 'i-lucide-chevron-down',
      color: 'neutral',
      variant: 'ghost',
      size: 'xs',
      square: true,
      disabled: disabled || last,
      'aria-label': t('ui.table.move_down'),
      'data-xk': 'row-move-down',
      'aria-describedby': hint === undefined ? undefined : reorderHintId,
      onClick: () => reorder.move(index, 'down'),
    }),
  ])
}

/** A masked cell of a `revealable` column: the mask (or the revealed value) and a reveal / hide button. */
function renderRevealable(column: Column, row: Row, view: ReturnType<typeof cellView>): ReturnType<typeof h> {
  const key = row.key
  const shown = reveal.value(key, column.name)
  return h('div', { class: 'inline-flex items-center gap-1', 'data-xk': 'cell-reveal', 'data-xk-revealed': shown ? 'true' : 'false' }, [
    shown
      ? h('span', { 'data-xk': 'cell-revealed' }, revealedText(column, shown.value, locale.value, labels.value))
      : h(TableCell, { view }),
    h(UButton, {
      icon: shown ? 'i-lucide-eye-off' : 'i-lucide-eye',
      color: 'neutral',
      variant: 'ghost',
      size: 'xs',
      square: true,
      loading: reveal.isLoading(key, column.name),
      'aria-label': t(shown ? 'ui.action.hide' : 'ui.action.reveal'),
      'data-xk': 'cell-reveal-toggle',
      onClick: () => (shown ? reveal.hide(key, column.name) : void reveal.reveal(key, column.name)),
    }),
  ])
}

function renderCommands(row: Row): ReturnType<typeof h> {
  return h(RowCommands, {
    items: rowCommands(props.table.endpoint, commands.value.row, row),
    running: runner.running.value,
    busy: busy.value,
    onActivate: runner.activate,
  })
}

/**
 * A column's flags as classes. `bold` and `small` style the cells only, so
 * every header keeps one size and weight (sortable or not).
 */
function flagClass(column: Partial<Column>, part: 'th' | 'td'): string | undefined {
  const classes = [
    column.center === true ? 'text-center' : '',
    column.noWrap === true ? 'whitespace-nowrap' : '',
    part === 'td' && column.bold === true ? 'font-semibold' : '',
    part === 'td' && column.small === true ? 'text-xs' : '',
    cssClass(column.class) ?? '',
  ].filter((name) => name !== '')
  return classes.length > 0 ? classes.join(' ') : undefined
}

/** D90: the children a stack draws; interactive columns and nested stacks are skipped. */
const STACK_CHILDREN = new Set(['text', 'badge', 'relation', 'media', 'link', 'component'])

function stackChildren(column: Column): Column[] {
  const children = (column as { columns?: unknown }).columns
  return Array.isArray(children)
    ? children.filter((child): child is Column => typeof child === 'object' && child !== null && typeof child.name === 'string' && child.name !== '' && STACK_CHILDREN.has(child.type))
    : []
}

function renderCell(column: Column, row: Row): ReturnType<typeof h> {
  if (column.type === 'stack') {
    const asRow = (column as { asRow?: unknown }).asRow === true
    return h(
      'div',
      { class: asRow ? 'flex items-center gap-x-3 gap-y-1' : 'flex flex-col items-start gap-0.5', 'data-xk': 'cell-stack', 'data-xk-stack': asRow ? 'row' : 'column' },
      stackChildren(column).map((child) => {
        const flags = flagClass(child, 'td')
        return h('div', { class: ['min-w-0', child.center === true ? 'self-center' : '', flags].filter(Boolean).join(' '), 'data-xk-stack-child': child.name }, [renderCell(child, row)])
      }),
    )
  }
  const cell = row.cells[column.name]
  const view = cellView(column, cell, locale.value, labels.value)
  if (!props.noCommands && isRevealable(column) && isMasked((cell as { masked?: unknown } | undefined)?.masked) && isSafeKey(row.key)) {
    return renderRevealable(column, row, view)
  }
  const filter = canQuickFilter(view.filter?.name) ? quickFilter : undefined
  if (column.type === 'component') {
    return h(ComponentCell, { column, cell, view, quickFilter: filter })
  }
  return h(TableCell, { view, quickFilter: filter })
}

function header(column: Column): string | (() => ReturnType<typeof h>) {
  const title = typeof column.title === 'string' ? column.title : ''
  if (column.type === 'actions' && title === '') {
    return () => h('span', { class: 'sr-only' }, t('ui.table.actions'))
  }
  if (column.type === 'checkbox') {
    return () =>
      h(UCheckbox, {
        modelValue: selection.pageState.value,
        disabled: selectionBusy.value || selection.pageRows.value.length === 0,
        'aria-label': t('ui.table.select_page'),
        'data-xk': 'table-select-page',
        'onUpdate:modelValue': (value: unknown) => selection.setPage(value === true),
      })
  }
  if (column.type === 'drag_handle') {
    return () => h('span', { class: 'sr-only' }, title === '' ? t('ui.table.drag_handle') : title)
  }
  // An icon only decorates a title: a header without text gets none (it would have no accessible name).
  const titleIcon = title !== '' && isIconToken((column as { titleIcon?: unknown }).titleIcon) ? ((column as { titleIcon: string }).titleIcon) : undefined
  if (props.controls.sortKeys[column.name] === undefined) {
    if (titleIcon === undefined) {
      return title
    }
    return () =>
      h('span', { class: 'flex items-center gap-1.5' }, [
        h(UIcon, { name: titleIcon, class: 'size-4 shrink-0 text-muted', 'aria-hidden': 'true', 'data-xk': 'column-title-icon' }),
        title,
      ])
  }
  return () => {
    const current = direction(column.name)
    // asc → desc → the table default: a chosen descending sort is cleared next. Not when it is the
    // default itself, nor when the default sorts this column (clearing would only flip it).
    const defaultKey = props.controls.sortDefault.split(',')[0]?.replace(/^-/, '')
    const clears = current === 'desc' && props.query.sort !== '' && props.query.sort !== props.controls.sortDefault && defaultKey !== props.controls.sortKeys[column.name]
    return h(UButton, {
      color: 'neutral',
      variant: 'ghost',
      size: 'xs',
      label: title,
      ...(titleIcon === undefined ? {} : { leadingIcon: titleIcon }),
      trailingIcon: current ? SORT_ICONS[current] : 'i-lucide-arrow-up-down',
      // Same quiet type as a plain title; only the column sorted now stands out.
      class: ['-mx-2.5 text-sm font-medium', current ? 'text-highlighted' : 'text-muted hover:text-highlighted'],
      ui: { trailingIcon: current ? 'text-highlighted' : 'text-dimmed opacity-60' },
      'aria-label': `${title}: ${t(clears ? 'ui.table.sort_clear' : current === 'asc' ? 'ui.table.sort_desc' : 'ui.table.sort_asc')}`,
      'data-xk-sort': column.name,
      'data-xk-sort-dir': current ?? '',
      onClick: () => (clears ? emit('change', next({ page: 1, sort: '' })) : toggleSort(column.name)),
    })
  }
}

const columns = computed<TableColumn<Row>[]>(() =>
  viewColumns(props.table).map((column) => {
    const th = flagClass(column, 'th')
    const td = flagClass(column, 'td')
    return {
      id: column.name,
      header: header(column),
      cell: ({ row }) => {
        switch (column.type) {
          case 'actions':
            return renderCommands(row.original)
          case 'checkbox':
            return renderCheckbox(row.original)
          case 'drag_handle':
            return renderHandle(row.index)
          default:
            return renderCell(column, row.original)
        }
      },
      meta:
        pinning.value.right.includes(column.name)
          ? { class: { th: [th, PINNED_TH].filter(Boolean).join(' '), td: (cell: { row: { original: Row; index: number } }) => [td, pinnedCellClass(cell.row)].filter(Boolean).join(' ') } }
          : th || td
            ? { class: { th: th ?? '', td: td ?? '' } }
            : undefined,
    }
  }),
)

/**
 * The actions column stays in view on wide tables (pinned right, sticky, from `sm` up).
 * A sticky cell needs an opaque background: the row's stripe, mixed in.
 */
const pinning = computed(() => {
  // Only a trailing actions column: pinning moves a column to the end, which must not reorder the table.
  const last = viewColumns(props.table).at(-1)
  return { left: [], right: last?.type === 'actions' ? [last.name] : [] }
})
// Phones scroll the whole row: a pinned column would take a third of the screen.
const PINNED_TH = 'bg-default shadow-[inset_1px_0_0_var(--ui-border)] max-sm:static max-sm:shadow-none'

function pinnedCellClass(row: { original: Row; index: number }): string {
  const border = 'shadow-[inset_1px_0_0_var(--ui-border)] max-sm:static max-sm:shadow-none'
  if (cssClass((row.original as { class?: unknown }).class) !== undefined) {
    // A row the server colours keeps its own background (Nuxt UI's translucent pinned cell).
    return border
  }
  const base = row.index % 2 === 0 ? 'bg-[color-mix(in_oklab,var(--ui-bg-elevated)_40%,var(--ui-bg))]' : 'bg-default'
  return [base, 'in-data-[selected=true]:bg-[color-mix(in_oklab,var(--ui-bg-elevated)_50%,var(--ui-bg))]', border].join(' ')
}

// A row's server `class` (`cssClass`) goes on its `<tr>`.
const tableMeta = {
  // Odd body rows are striped, unless the server colours the row itself.
  class: {
    tr: (row: { original: Row; index: number }) => {
      const own = cssClass((row.original as { class?: unknown }).class) ?? ''
      return [own === '' && row.index % 2 === 0 ? 'bg-elevated/40' : '', own, rowMotion(row.original)].filter(Boolean).join(' ')
    },
  },
}

// ---- pagination -----------------------------------------------------------
function positive(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1 ? value : undefined
}

/** Page numbers of `meta`, when they are usable. */
const paging = computed(() => {
  const meta = props.data.meta as unknown as Record<string, unknown>
  const page = positive(meta.page)
  const lastPage = positive(meta.lastPage)
  const perPage = positive(meta.perPage)
  const total = typeof meta.total === 'number' && Number.isSafeInteger(meta.total) && meta.total >= 0 ? meta.total : undefined
  if (page === undefined || lastPage === undefined || perPage === undefined || total === undefined) {
    return undefined
  }
  return { page, lastPage, perPage, total }
})

/**
 * "26–50 of 57" as parts, the numbers locale-formatted and marked for
 * emphasis. The dictionary text is split at stand-in markers, so its wording
 * and order stay the translation's own.
 */
const numberFormat = computed(() => {
  try {
    return new Intl.NumberFormat(locale.value)
  } catch {
    return new Intl.NumberFormat('en')
  }
})

const range = computed(() => {
  const paged = paging.value
  if (!paged || paged.total === 0) {
    return undefined
  }
  const from = (paged.page - 1) * paged.perPage + 1
  const to = Math.min(paged.page * paged.perPage, paged.total)
  if (from > to) {
    return undefined
  }
  const format = numberFormat.value
  const values = new Map([['\uE001', format.format(from)], ['\uE002', format.format(to)], ['\uE003', format.format(paged.total)]])
  const text = t('ui.pagination.range', { from: '\uE001', to: '\uE002', total: '\uE003' })
  return text
    .split(/([\uE001-\uE003])/)
    .filter((part) => part !== '')
    .map((part) => (values.has(part) ? { text: values.get(part)!, strong: true } : { text: part, strong: false }))
})

const rangeText = computed(() => range.value?.map((part) => part.text).join('') ?? '')

/** The current page pill of the phone pager: focus lands there when the button just used disappears at an end. */
const currentPageEl = ref<HTMLElement | null>(null)
function goToNeighbour(page: number): void {
  const paged = paging.value
  goTo(page)
  if (paged && (page === 1 || page === paged.lastPage)) {
    void nextTick(() => currentPageEl.value?.focus())
  }
}

function goTo(page: number): void {
  const paged = paging.value
  // Compared with the base, not `meta`: while page 2 is on its way, page 1 is a change.
  if (!paged || !Number.isSafeInteger(page) || page < 1 || page > paged.lastPage || page === shownQuery.value.page) {
    return
  }
  emitChange(next({ page }))
}

const perPageItems = computed(() => {
  const sizes = [...props.controls.perPageOptions]
  if (props.controls.perPage !== undefined && !sizes.includes(props.controls.perPage)) {
    sizes.unshift(props.controls.perPage)
  }
  return sizes.sort((a, b) => a - b).map((size) => ({ label: String(size), value: size }))
})

function changePerPage(value: unknown): void {
  if (typeof value !== 'number' || !perPageItems.value.some((item) => item.value === value)) {
    return
  }
  emitChange(next({ page: 1, perPage: value === props.controls.perPage ? undefined : value }))
}

// ---- states ---------------------------------------------------------------
const hasFilterBar = computed(
  () => props.controls.search || props.controls.filters.length > 0 || bulkButtonShown.value || exportControl.value !== undefined || viewsControl.value !== undefined,
)
/** Anything above the table inside the card (the table then needs no top padding of its own). */
const hasToolbar = computed(() => hasFilterBar.value || (toolbarCommands.value.length > 0 && !commandsInPageNav.value))
const empty = computed(() => (isNarrowed(shownQuery.value) ? t('ui.state.no_results') : t('ui.state.empty')))

// ---- export (D245) and saved views (D246) ---------------------------------
const exportControl = computed(() => (props.exportable === true ? readExport(props.table) : undefined))
const viewsControl = computed(() => (props.views === true ? readViews(props.table) : undefined))

/**
 * Export and save take the query the table shows (the owner's base), not a
 * search draft that was typed but not sent: the file and the view hold what
 * the server has answered for.
 */
function currentPairs(): [string, string][] {
  return queryPairs(shownQuery.value, props.controls)
}

function currentViewState(): ViewPair[] {
  return viewStateOf(shownQuery.value, props.controls)
}

/** A view is applied as the table's usual request: its state as a query on page 1 (D246 item 6). */
function applyView(state: readonly ViewPair[]): void {
  clearTimeout(searchTimer)
  typedWhilePending = false
  emitChange(queryFromViewState(state, props.controls))
}

onMounted(() => {
  const state = viewsControl.value?.defaultState
  if (props.applyDefaultView === true && state !== undefined) {
    applyView(state)
  }
})

// ---- meta.ignored -----------------------------------------------------------
/**
 * Query parameters the server dropped (`meta.ignored`, Q13), shown in a
 * small notice the user can close. Closing hides exactly that list: an
 * answer with other ignored parameters shows the notice again.
 */
const ignored = computed(() => readIgnored(props.data.meta))
const ignoredKey = computed(() => JSON.stringify(ignored.value))
const dismissedIgnored = ref<string>()
const showIgnored = computed(() => ignored.value.length > 0 && dismissedIgnored.value !== ignoredKey.value)
</script>

<template>
  <div
    class="space-y-3"
    data-xk="table-view"
  >
    <!-- One provider for the row commands' tooltips, so the table works without an outer UApp too. -->
    <TooltipProvider :delay-duration="300">
      <SelectionBar
        v-if="selectionOn"
        :selection="selection.state.value"
        :progress="bulk.progress.value"
      />
      <Teleport
        :to="actionsTarget ?? 'body'"
        :disabled="!commandsInPageNav"
      >
        <div
          v-if="toolbarCommands.length > 0"
          :class="['flex flex-wrap items-center justify-end gap-2', commandsInPageNav ? undefined : 'px-4 pt-4']"
          data-xk="table-toolbar"
        >
          <CommandsMenu
            v-if="phone && toolbarCommands.length > 2"
            :commands="toolbarCommands"
            :disabled="busy"
            :running="runner.running.value"
            @activate="runner.activate($event)"
          />
          <template v-else>
            <template
              v-for="item in toolbarCommands"
              :key="`${item.kind}:${item.command.key}`"
            >
              <!-- An action, or a link with confirm, is a button: nothing can open a confirmed link without the confirmation. -->
              <UButton
                v-if="item.kind !== 'link' || item.command.confirm"
                type="button"
                :label="phone ? undefined : item.command.title"
                :icon="phone ? commandIcon(item) : item.command.icon"
                :title="item.command.description"
                :class="[item.command.className, phone ? commandIconRtlClass(item) : undefined]"
                :color="item.command.color ?? 'primary'"
                :disabled="busy"
                :loading="item.kind === 'action' && runner.running.value === commandId(item)"
                :aria-label="commandsInPageNav || phone ? item.command.title : undefined"
                :ui="commandsInPageNav && item.command.icon ? { label: 'hidden sm:inline' } : undefined"
                size="sm"
                class="max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center"
                :data-xk-command="item.command.key"
                :data-xk-command-kind="item.kind"
                @click="runner.activate(item)"
              />
              <UButton
                v-else
                :to="item.href"
                :target="item.command.newTab ? '_blank' : undefined"
                :rel="item.command.newTab ? 'noopener noreferrer' : undefined"
                :label="phone ? undefined : item.command.title"
                :icon="phone ? commandIcon(item) : item.command.icon"
                :title="item.command.description"
                :class="[item.command.className, phone ? commandIconRtlClass(item) : undefined]"
                :color="item.command.color ?? 'primary'"
                :disabled="busy"
                :aria-label="commandsInPageNav || phone ? item.command.title : undefined"
                :ui="commandsInPageNav && item.command.icon ? { label: 'hidden sm:inline' } : undefined"
                size="sm"
                class="max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center"
                :data-xk-command="item.command.key"
                data-xk-command-kind="link"
              />
            </template>
          </template>
        </div>
      </Teleport>
      <div
        v-if="hasFilterBar"
        :class="['space-y-3 px-4', toolbarCommands.length > 0 && !commandsInPageNav ? undefined : 'pt-4']"
      >
        <div
          v-if="controls.search || controls.filters.length > 0 || bulkButtonShown || exportControl || viewsControl"
          ref="toolbarEl"
          class="flex flex-wrap items-center gap-2"
        >
          <form
            v-if="controls.search"
            class="min-w-40 flex-1 sm:min-w-56"
            role="search"
            data-xk="table-search-form"
            @submit.prevent="applySearch"
          >
            <UFieldGroup class="w-full">
              <UInput
                v-model="term"
                type="search"
                name="search"
                icon="i-lucide-search"
                :placeholder="controls.searchPlaceholder ?? t('ui.search.placeholder')"
                :aria-label="t('ui.action.search')"
                class="flex-1"
                data-xk="table-search"
                @update:model-value="scheduleSearch"
              />
              <UButton
                v-if="controls.strict"
                type="button"
                icon="i-lucide-whole-word"
                :label="t('ui.search.strict')"
                :color="strict ? 'primary' : 'neutral'"
                :variant="strict ? 'soft' : 'outline'"
                :aria-pressed="strict"
                :title="t('ui.search.strict')"
                :aria-label="t('ui.search.strict')"
                :ui="{ label: 'hidden sm:inline' }"
                data-xk="table-strict"
                @click="toggleStrict"
              />
            </UFieldGroup>
          </form>
          <UButton
            v-if="controls.filters.length > 0"
            type="button"
            icon="i-lucide-sliders-horizontal"
            :label="t('ui.action.filters')"
            :aria-label="activeFilterCount > 0 ? `${t('ui.action.filters')} (${activeFilterCount})` : t('ui.action.filters')"
            :ui="{ label: 'hidden sm:inline' }"
            color="neutral"
            :variant="filtersOpen ? 'soft' : 'outline'"
            :aria-expanded="filtersOpen"
            :aria-controls="filtersPanelId"
            data-xk="table-filters-toggle"
            @click="filtersOpen = !filtersOpen"
          >
            <template
              v-if="activeFilterCount > 0"
              #trailing
            >
              <UBadge
                :label="String(activeFilterCount)"
                size="sm"
                data-xk="table-filters-count"
              />
            </template>
          </UButton>
          <UButton
            v-if="bulkButtonShown"
            type="button"
            icon="i-lucide-list-checks"
            :label="t('ui.table.bulk_actions')"
            :aria-label="selection.state.value.count > 0 ? `${t('ui.table.bulk_actions')} (${selection.state.value.count})` : t('ui.table.bulk_actions')"
            :ui="{ label: 'hidden sm:inline' }"
            color="primary"
            variant="soft"
            :loading="bulk.progress.value !== undefined && !bulk.progress.value.finished"
            aria-haspopup="dialog"
            :aria-expanded="asideOpen"
            data-xk="table-bulk-open"
            @click="asideOpen = true"
          >
            <template
              v-if="selection.state.value.count > 0"
              #trailing
            >
              <UBadge
                :label="String(selection.state.value.count)"
                size="sm"
                variant="solid"
                data-xk="table-bulk-count"
              />
            </template>
          </UButton>
          <TableViewsMenu
            v-if="viewsControl"
            :endpoint="table.endpoint"
            :control="viewsControl"
            :state="currentViewState"
            :disabled="busy"
            @apply="applyView"
          />
          <TableExportButton
            v-if="exportControl"
            :endpoint="table.endpoint"
            :control="exportControl"
            :fallback-name="table.id"
            :pairs="currentPairs"
            :disabled="busy"
          />
        </div>
        <TableFilters
          v-if="controls.filters.length > 0 || searchChips.length > 0"
          :filters="controls.filters"
          :values="shownQuery.filters"
          :endpoint="table.endpoint"
          :open="filtersOpen"
          :extra="searchChips"
          :panel-id="filtersPanelId"
          :hints="filterHints"
          @emptied="focusToolbar"
          @change="changeFilter"
          @clear="clearAllNarrowing"
          @remove-extra="removeSearchField"
        />
      </div>
      <div
        v-if="showIgnored"
        class="px-4"
        :class="hasToolbar ? undefined : 'pt-4'"
      >
        <UAlert
          color="neutral"
          variant="subtle"
          icon="i-lucide-info"
          :title="t('ui.table.ignored.title')"
          :close="{ 'aria-label': t('ui.action.close') }"
          data-xk="table-ignored"
          @update:open="(open: boolean) => { if (!open) dismissedIgnored = ignoredKey }"
        >
          <template #description>
            <ul class="list-disc ps-4">
              <li
                v-for="(entry, index) in ignored"
                :key="index"
                :data-xk-ignored-reason="entry.reason"
              >
                {{ t(`ui.table.ignored.${entry.reason}`, { param: entry.label }) }}
              </li>
            </ul>
          </template>
        </UAlert>
      </div>
      <div
        v-if="messages && messages.length > 0"
        class="px-4"
      >
        <UAlert
          color="error"
          variant="subtle"
          icon="i-lucide-triangle-alert"
          :title="t('ui.state.error')"
          role="alert"
          data-xk="table-messages"
        >
          <template #description>
            <ul class="list-disc ps-4">
              <li
                v-for="(message, index) in messages"
                :key="index"
              >
                {{ message }}
              </li>
            </ul>
          </template>
        </UAlert>
      </div>
      <span
        v-if="reorderHint"
        :id="reorderHintId"
        class="sr-only"
        data-xk="reorder-hint"
      >{{ reorderHint }}</span>
      <UTable
        :data="rows"
        :columns="columns"
        :empty="empty"
        :loading="loading"
        :ui="{ th: 'font-medium text-muted', tbody: [motion(MOTION.dim), loading ? 'opacity-60 delay-150' : ''].filter(Boolean).join(' ') }"
        :meta="tableMeta"
        :column-pinning="pinning"
        :data-xk-table="table.id"
        @dragover="onDragOver"
        @drop="onDrop"
      >
        <template #empty>
          <div
            class="flex flex-col items-center gap-2 py-6 text-muted"
            data-xk="table-empty"
          >
            <UIcon
              :name="isNarrowed(shownQuery) ? 'i-lucide-search-x' : 'i-lucide-inbox'"
              class="size-8 text-dimmed"
              aria-hidden="true"
            />
            <span class="text-sm">{{ empty }}</span>
          </div>
        </template>
      </UTable>
      <CommandConfirm
        :confirm="runner.confirming.value?.command.confirm"
        :icon="runner.confirming.value?.command.icon"
        :command="runner.confirming.value?.command.title"
        @confirm="runner.confirm"
        @cancel="runner.cancel"
      />
      <ModalCommandDialog
        :request="modalRequest"
        @close="runner.closeModal"
        @refresh="modalSaved"
      />
      <BulkAside
        v-if="selectionOn"
        v-model:open="asideOpen"
        :selection="selection.state.value"
        :total="paging?.total"
        :commands="bulkList"
        :busy="selectionBusy"
        :running="bulk.running.value"
        :progress="bulk.progress.value"
        :asking="asking"
        :ask-errors="askErrors"
        :endpoint="table.endpoint"
        :blocked="fieldsBlocked"
        @select-all="selection.selectAll"
        @clear="selection.clear"
        @toggle-show-selected="selection.toggleShowSelected"
        @run="startBulk"
        @submit-fields="submitFields"
        @back="asking = undefined"
      />
      <CommandConfirm
        v-if="selectionOn"
        :confirm="confirmingRun?.command.confirm"
        :icon="confirmingRun?.command.icon"
        :command="confirmingRun?.command.title"
        :selected="selection.state.value.count"
        @confirm="confirmRun"
        @cancel="confirmingRun = undefined"
      />
      <div
        v-if="controls.pagination && paging"
        class="-mt-3 flex items-center justify-between gap-x-4 gap-y-3 rounded-b-[inherit] sm:flex-wrap border-t border-default bg-elevated/40 px-4 py-3"
        data-xk="table-pagination"
        :data-xk-page="paging.page"
        :data-xk-last-page="paging.lastPage"
      >
        <div class="flex min-w-0 items-center gap-x-4 gap-y-2 sm:flex-wrap">
          <!-- One string for screen readers (announced on page changes); the emphasised parts are visual only. -->
          <span
            class="truncate text-sm text-muted tabular-nums"
            data-xk="table-range"
          ><span
            class="sr-only"
            aria-live="polite"
          >{{ rangeText }}</span><span aria-hidden="true"><template
            v-for="(part, index) in range ?? []"
            :key="index"
          ><bdi
            v-if="part.strong"
            class="font-semibold text-highlighted"
          >{{ part.text }}</bdi><template v-else>{{ part.text }}</template></template></span></span>
          <!-- Phones keep the footer to one row: the page size is a desktop control. -->
          <label
            v-if="perPageItems.length > 1"
            class="flex items-center gap-2 text-sm text-muted max-sm:hidden"
          >
            <span>{{ t('ui.pagination.per_page') }}</span>
            <USelect
              :model-value="paging.perPage"
              :items="perPageItems"
              size="sm"
              variant="soft"
              class="w-20 tabular-nums"
              data-xk="table-per-page"
              @update:model-value="changePerPage"
            />
          </label>
        </div>
        <!-- The neighbouring pages around the current one: the whole pager of `simple` tables, and the phone pager of full ones. -->
        <nav
          v-if="paging.lastPage > 1"
          :aria-label="t('ui.a11y.pagination')"
          :class="['flex shrink-0 items-center gap-1.5', controls.simple ? undefined : 'sm:hidden']"
          data-xk="table-pager-compact"
        >
          <UButton
            v-if="paging.page > 1"
            :label="numberFormat.format(paging.page - 1)"
            :aria-label="t('ui.pagination.go_to', { page: paging.page - 1 })"
            color="neutral"
            variant="ghost"
            class="h-11 min-w-11 justify-center px-2 tabular-nums"
            data-xk="table-prev"
            @click="goToNeighbour(paging.page - 1)"
          />
          <span
            ref="currentPageEl"
            tabindex="-1"
            aria-current="page"
            class="inline-flex h-11 min-w-11 items-center justify-center rounded-md bg-primary px-2 text-sm font-medium text-inverted tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            data-xk="table-page-current"
          ><span class="sr-only">{{ t('ui.pagination.page', { page: paging.page, pages: paging.lastPage }) }}</span><span aria-hidden="true">{{ numberFormat.format(paging.page) }}</span></span>
          <UButton
            v-if="paging.page < paging.lastPage"
            :label="numberFormat.format(paging.page + 1)"
            :aria-label="t('ui.pagination.go_to', { page: paging.page + 1 })"
            color="neutral"
            variant="ghost"
            class="h-11 min-w-11 justify-center px-2 tabular-nums"
            data-xk="table-next"
            @click="goToNeighbour(paging.page + 1)"
          />
        </nav>
        <UPagination
          v-if="!controls.simple && paging.lastPage > 1"
          :page="paging.page"
          :total="paging.total"
          :items-per-page="paging.perPage"
          :sibling-count="1"
          show-edges
          size="sm"
          variant="ghost"
          active-variant="solid"
          active-color="primary"
          class="max-sm:hidden"
          :aria-label="t('ui.a11y.pagination')"
          :ui="{ list: 'gap-0.5', item: 'tabular-nums min-w-8 justify-center' }"
          data-xk="table-pages"
          @update:page="goTo"
        />
      </div>
    </TooltipProvider>
  </div>
</template>
