<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelectMenu from '@nuxt/ui/components/SelectMenu.vue'
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useXitekit, useXitekitI18n } from '../context'
import { loadFilterOptions } from './options'
import { canonicalNumberText } from '../number'
import { formatDateValue } from '../dashboard/cells'
import type { FilterChoice, FilterControl, FilterInput } from './query'

/**
 * The filters of a table, one control per declared filter type: text,
 * number and date inputs, `{from, to}` ranges, select and boolean choices,
 * and async selects whose choices load from `GET {endpoint}/options/{name}`
 * (plain JSON with `X-Xitekit: 1`, URL computed and checked by
 * `optionsTarget`). A change emits the new value of one filter; the table
 * clears the filters it lists in `resetOnChange` and goes back to page 1.
 */
const props = withDefaults(
  defineProps<{
    filters: FilterControl[]
    values: Readonly<Record<string, FilterInput>>
    /** Table `endpoint`, for async options. */
    endpoint: string
    /** The panel with the controls is shown; active filters show as chips either way. */
    open?: boolean
    /** More chips to show before the filters' own (`search[key]` values), each removable. */
    extra?: readonly FilterChip[]
    /** `id` of the panel, for the toggle's `aria-controls`. */
    panelId?: string
    /** Labels of async values a cell applied (D90), per filter, used until the options load. */
    hints?: Readonly<Record<string, Readonly<Record<string, string>>>>
  }>(),
  { open: true, extra: () => [], panelId: undefined, hints: () => ({}) },
)

const emit = defineEmits<{
  change: [name: string, value: FilterInput | undefined]
  clear: []
  removeExtra: [id: string]
  /** The last chip went away while it had focus: the table puts focus back on its toolbar. */
  emptied: []
}>()

export interface FilterChip {
  id: string
  label: string
  value: string
}

const { t, locale } = useXitekitI18n()
const { options } = useXitekit()

type Draft = string | string[] | { from: string; to: string }

const drafts = reactive<Record<string, Draft>>({})

function draftOf(control: FilterControl, value: FilterInput | undefined): Draft {
  if (control.shape === 'range') {
    return typeof value === 'object' && !Array.isArray(value) ? { from: value.from, to: value.to } : { from: '', to: '' }
  }
  if (control.shape === 'list') {
    return Array.isArray(value) ? [...value] : []
  }
  return typeof value === 'string' ? value : ''
}

function sameValue(a: FilterInput | undefined, b: FilterInput | undefined): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
}

// New state (new controls, the server's answer, a pending change) replaces
// the drafts of the filters whose value changed. The others keep what is
// typed in them: text, number and date inputs only emit on `change`, so a
// value typed while a visit is on its way survives that visit's answer.
watch(
  () => [props.filters, props.values] as const,
  ([filters, values], old) => {
    const [oldFilters, oldValues] = old ?? [undefined, undefined]
    const names = new Set(filters.map((control) => control.name))
    for (const key of Object.keys(drafts)) {
      if (!names.has(key)) {
        delete drafts[key]
      }
    }
    for (const control of filters) {
      const before = oldFilters?.find((item) => item.name === control.name)
      if (
        !(control.name in drafts) ||
        before === undefined ||
        before.type !== control.type ||
        before.shape !== control.shape ||
        oldValues === undefined ||
        !sameValue(oldValues[control.name], values[control.name])
      ) {
        drafts[control.name] = draftOf(control, values[control.name])
      }
    }
  },
  { immediate: true, deep: true },
)

/**
 * An input's value as URL text. Number filters are text inputs (D68: no
 * float on the way), sent in canonical form when the text is a number.
 */
function inputText(value: unknown, control: FilterControl): string {
  const text = typeof value === 'string' ? value.trim() : ''
  return isNumberFilter(control) ? (canonicalNumberText(text) ?? text) : text
}

function isNumberFilter(control: FilterControl): boolean {
  return control.type === 'number' || control.type === 'number_range'
}

function emitValue(control: FilterControl): void {
  const draft = drafts[control.name]
  let value: FilterInput | undefined
  if (control.shape === 'range') {
    const range = draft as { from: unknown; to: unknown }
    const from = inputText(range.from, control)
    const to = inputText(range.to, control)
    value = from === '' && to === '' ? undefined : { from, to }
  } else if (control.shape === 'list') {
    const list = (draft as string[]).filter((item) => item !== '')
    value = list.length > 0 ? list : undefined
  } else {
    const scalar = inputText(draft, control)
    value = scalar === '' ? undefined : scalar
  }
  // The table clears the filters this one resets: text typed in them goes too.
  for (const reset of control.resetOnChange) {
    dropTyped(reset)
  }
  emit('change', control.name, value)
}

/**
 * Drops text typed (not applied) in a filter without a value. A filter with
 * a value gets its draft back from the new value when the change is sent,
 * and keeps it if the change is refused.
 */
function dropTyped(name: string): void {
  const control = props.filters.find((item) => item.name === name)
  if (control && props.values[name] === undefined) {
    drafts[name] = draftOf(control, undefined)
  }
}

function clearAll(): void {
  refocusAt.value = 0
  for (const control of props.filters) {
    dropTyped(control.name)
  }
  emit('clear')
}

function inputType(control: FilterControl): 'text' | 'date' {
  return control.type === 'date' || control.type === 'date_range' ? 'date' : 'text'
}

function isChoice(control: FilterControl): boolean {
  return control.type === 'select' || control.type === 'boolean' || control.type === 'async_select'
}

// Async choices: what each async filter loaded, plus labels seen so far.
const loaded = reactive<Record<string, FilterChoice[]>>({})
const labels = reactive<Record<string, Record<string, string>>>({})
const loading = reactive<Record<string, boolean>>({})
const failed = reactive<Record<string, boolean>>({})
/** A 429 per filter (D50): the server's message (escaped text), and no new request before `notBefore`. */
const throttled = reactive<Record<string, { message?: string; notBefore: number }>>({})
const searchTerms = reactive<Record<string, string>>({})
/** `cursor` of the next page while the last answer said `hasMore`. */
const cursors = reactive<Record<string, string | undefined>>({})
/** Why the last "Load more" failed (escaped text); the loaded options stay. */
const moreFailed = reactive<Record<string, string>>({})
const controllers = new Map<string, AbortController>()
const timers = new Map<string, ReturnType<typeof setTimeout>>()

/** Loads the first page for the current search, or (`more`) the next page by `cursor`, appended. */
async function loadChoices(control: FilterControl, more = false): Promise<void> {
  if (control.type !== 'async_select') {
    return
  }
  const wait = throttled[control.name]
  if (wait !== undefined && Date.now() < wait.notBefore) {
    return
  }
  controllers.get(control.name)?.abort()
  const controller = new AbortController()
  controllers.set(control.name, controller)
  loading[control.name] = true
  try {
    const result = await loadFilterOptions(props.endpoint, control.source, { search: searchTerms[control.name] ?? '', limit: 25, cursor: more ? cursors[control.name] : undefined }, { signal: controller.signal })
    if (controller.signal.aborted) {
      return
    }
    loading[control.name] = false
    if (result.state === 'throttled') {
      throttled[control.name] = { message: result.message, notBefore: result.notBefore }
    } else {
      delete throttled[control.name]
    }
    if (result.state === 'ready') {
      failed[control.name] = false
      delete moreFailed[control.name]
      if (more) {
        const list = [...(loaded[control.name] ?? [])]
        const known = new Set(list.map((item) => item.value))
        for (const item of result.items) {
          if (!known.has(item.value)) {
            known.add(item.value)
            list.push(item)
          }
        }
        loaded[control.name] = list
      } else {
        loaded[control.name] = result.items
      }
      cursors[control.name] = result.hasMore ? result.cursor : undefined
      const seen = (labels[control.name] ??= {})
      for (const item of result.items) {
        seen[item.value] = item.label
      }
    } else if (more) {
      // A failed next page keeps what is loaded and its cursor: "Load more" can try again.
      moreFailed[control.name] = result.state === 'throttled' ? (result.message ?? t('ui.state.error')) : t('ui.state.error')
      if (result.state === 'expired') {
        options.onSessionExpired(result.status)
      }
    } else {
      // Nothing loaded: the next open tries again.
      failed[control.name] = true
      delete loaded[control.name]
      delete cursors[control.name]
      if (result.state === 'expired') {
        options.onSessionExpired(result.status)
      }
    }
  } catch {
    // Aborted by a newer search or by unmount; anything else is a failure
    // and must not leave the spinner running.
    if (!controller.signal.aborted) {
      loading[control.name] = false
      failed[control.name] = true
      delete loaded[control.name]
      delete cursors[control.name]
    }
  }
}

function onSearchTerm(control: FilterControl, term: string): void {
  if (term !== (searchTerms[control.name] ?? '')) {
    // The cursor belongs to the previous search: never send it with this one.
    delete cursors[control.name]
    delete moreFailed[control.name]
  }
  searchTerms[control.name] = term
  clearTimeout(timers.get(control.name))
  timers.set(
    control.name,
    setTimeout(() => void loadChoices(control), 250),
  )
}

/** Opening loads the choices once; after a failure, every open tries again. */
function onOpen(control: FilterControl, open: boolean): void {
  if (open && control.type === 'async_select' && (loaded[control.name] === undefined || failed[control.name] === true)) {
    void loadChoices(control)
  }
}

// An applied async value shows as a chip, so its label is wanted before the
// select is ever opened: the first page of options is loaded once for it.
const labelTried = new Set<string>()
watch(
  () => [props.filters, props.values] as const,
  ([filters, values]) => {
    for (const control of filters) {
      const value = values[control.name]
      if (control.type !== 'async_select' || value === undefined || labelTried.has(control.name) || loaded[control.name] !== undefined) {
        continue
      }
      const wanted = Array.isArray(value) ? value : typeof value === 'string' ? [value] : []
      if (wanted.some((item) => labels[control.name]?.[item] === undefined)) {
        labelTried.add(control.name)
        void loadChoices(control)
      }
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  for (const controller of controllers.values()) {
    controller.abort()
  }
  for (const timer of timers.values()) {
    clearTimeout(timer)
  }
})

/** Choices of a choice filter: declared ones, or loaded ones plus the selected values not among them. */
function choicesOf(control: FilterControl): FilterChoice[] {
  if (control.type !== 'async_select') {
    return control.choices
  }
  const items = [...(loaded[control.name] ?? [])]
  const draft = drafts[control.name]
  const selected = Array.isArray(draft) ? draft : typeof draft === 'string' && draft !== '' ? [draft] : []
  for (const value of selected) {
    if (!items.some((item) => item.value === value)) {
      items.push({ value, label: labels[control.name]?.[value] ?? props.hints[control.name]?.[value] ?? value })
    }
  }
  return items
}

function onChoice(control: FilterControl, value: unknown): void {
  if (control.shape === 'list') {
    drafts[control.name] = Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
  } else {
    drafts[control.name] = typeof value === 'string' ? value : ''
  }
  emitValue(control)
}

const active = computed(() => props.filters.some((control) => props.values[control.name] !== undefined))

function labelOf(control: FilterControl, value: string): string {
  return choicesOf(control).find((item) => item.value === value)?.label ?? labels[control.name]?.[value] ?? props.hints[control.name]?.[value] ?? value
}

/** A calendar day of a date filter as the app formats dates (D88, D252); anything else as typed. */
function dayText(control: FilterControl, value: string): string {
  return control.type === 'date' || control.type === 'date_range' ? (formatDateValue(value, 'date', locale.value) ?? value) : value
}

/** The applied value as chip text: choice labels, `from – to`, formatted days, lists joined. */
function chipText(control: FilterControl, value: FilterInput): string {
  if (Array.isArray(value)) {
    return value.map((item) => (isChoice(control) ? labelOf(control, item) : dayText(control, item))).join(', ')
  }
  if (typeof value === 'object') {
    if (value.from !== '' && value.to !== '') {
      return `${dayText(control, value.from)} – ${dayText(control, value.to)}`
    }
    return value.from !== '' ? `≥ ${dayText(control, value.from)}` : `≤ ${dayText(control, value.to)}`
  }
  return isChoice(control) ? labelOf(control, value) : dayText(control, value)
}

interface ShownChip extends FilterChip {
  /** `search[key]` chips and filter chips may share a name: the key keeps them apart. */
  key: string
  extra: boolean
}

const chips = computed<ShownChip[]>(() => [
  ...props.extra.map((chip) => ({ ...chip, key: `extra:${chip.id}`, extra: true })),
  ...props.filters.flatMap((control) => {
    const value = props.values[control.name]
    return value === undefined ? [] : [{ id: control.name, key: `filter:${control.name}`, extra: false, label: control.label, value: chipText(control, value) }]
  }),
])

function removeChip(chip: ShownChip, index: number): void {
  refocusAt.value = index
  if (chip.extra) {
    emit('removeExtra', chip.id)
    return
  }
  const control = props.filters.find((item) => item.name === chip.id)
  if (control) {
    for (const reset of control.resetOnChange) {
      dropTyped(reset)
    }
    emit('change', control.name, undefined)
  }
}

// A chip goes when the table's answer comes, which takes its focused
// button with it: focus moves to the chip now at that place (or the one
// before), or back to the toolbar when none is left.
const chipList = ref<HTMLElement | null>(null)
const refocusAt = ref<number | undefined>(undefined)
watch(
  () => chips.value.map((chip) => chip.key).join('\n'),
  async () => {
    const index = refocusAt.value
    refocusAt.value = undefined
    if (index === undefined) {
      return
    }
    await nextTick()
    const focused = document.activeElement
    if (focused !== null && focused !== document.body && focused.isConnected) {
      return
    }
    const buttons = chipList.value?.querySelectorAll<HTMLElement>('[data-xk="table-filter-chip-remove"]') ?? []
    const target = buttons[Math.min(index, buttons.length - 1)]
    if (target) {
      target.focus()
    } else {
      emit('emptied')
    }
  },
)
</script>

<template>
  <div class="space-y-3">
    <div
      v-show="open && filters.length > 0"
      :id="panelId"
      class="grid grid-cols-1 gap-x-4 gap-y-3 rounded-lg bg-elevated/40 p-4 ring ring-default sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      data-xk="table-filters"
    >
      <UFormField
        v-for="control in filters"
        :key="control.name"
        :label="control.label"
        size="sm"
        :data-xk-filter="control.name"
        :data-xk-filter-type="control.type"
      >
        <USelectMenu
          v-if="isChoice(control)"
          :model-value="drafts[control.name] as never"
          :items="choicesOf(control)"
          value-key="value"
          label-key="label"
          :multiple="control.shape === 'list'"
          :placeholder="control.placeholder ?? t('ui.filter.any')"
          :search-input="control.type === 'async_select' ? { placeholder: t('ui.search.placeholder') } : false"
          :ignore-filter="control.type === 'async_select'"
          :loading="loading[control.name] === true"
          :clear="true"
          class="w-full"
          :aria-label="control.label"
          @update:search-term="(term: string) => onSearchTerm(control, term)"
          @update:open="(open: boolean) => onOpen(control, open)"
          @update:model-value="(value: unknown) => onChoice(control, value)"
        >
          <template
            v-if="cursors[control.name] !== undefined"
            #content-bottom
          >
            <p
              v-if="moreFailed[control.name]"
              class="px-2 pt-1 text-xs text-error"
              role="status"
              data-xk="filter-options-more-error"
            >
              {{ moreFailed[control.name] }}
            </p>
            <UButton
              color="neutral"
              variant="ghost"
              size="sm"
              block
              :loading="loading[control.name] === true"
              :disabled="loading[control.name] === true"
              data-xk="filter-options-more"
              @click="loadChoices(control, true)"
            >
              {{ t('ui.form.load_more') }}
            </UButton>
          </template>
          <template
            v-if="failed[control.name]"
            #empty
          >
            {{ throttled[control.name]?.message ?? t('ui.state.error') }}
          </template>
        </USelectMenu>
        <div
          v-else-if="control.shape === 'range'"
          class="flex items-center gap-2"
          role="group"
          :aria-label="control.label"
        >
          <UInput
            v-model="(drafts[control.name] as { from: string; to: string }).from"
            :type="inputType(control)"
            :inputmode="isNumberFilter(control) ? 'decimal' : undefined"
            :placeholder="t('ui.filter.from')"
            :aria-label="`${control.label}: ${t('ui.filter.from')}`"
            class="min-w-0 flex-1"
            data-xk-range="from"
            size="sm"
            @change="emitValue(control)"
          />
          <UInput
            v-model="(drafts[control.name] as { from: string; to: string }).to"
            :type="inputType(control)"
            :inputmode="isNumberFilter(control) ? 'decimal' : undefined"
            :placeholder="t('ui.filter.to')"
            :aria-label="`${control.label}: ${t('ui.filter.to')}`"
            class="min-w-0 flex-1"
            data-xk-range="to"
            size="sm"
            @change="emitValue(control)"
          />
        </div>
        <UInput
          v-else
          v-model="drafts[control.name] as string"
          :type="inputType(control)"
          :inputmode="isNumberFilter(control) ? 'decimal' : undefined"
          :placeholder="control.placeholder"
          :aria-label="control.label"
          size="sm"
          @change="emitValue(control)"
        />
      </UFormField>
    </div>
    <ul
      v-if="chips.length > 0"
      ref="chipList"
      class="flex flex-wrap items-center gap-2"
      :aria-label="t('ui.filter.active')"
      data-xk="table-filter-chips"
    >
      <li
        v-for="(chip, index) in chips"
        :key="chip.key"
        class="inline-flex max-w-full items-center gap-1 rounded-full bg-primary/10 py-0.5 ps-3 pe-1 text-sm text-highlighted ring ring-primary/25"
        :data-xk-chip="chip.id"
      >
        <span class="truncate"><span class="text-muted">{{ chip.label }}:</span> {{ chip.value }}</span>
        <UButton
          icon="i-lucide-x"
          color="neutral"
          variant="link"
          size="xs"
          class="rounded-full"
          :aria-label="t('ui.filter.remove', { label: chip.label })"
          data-xk="table-filter-chip-remove"
          @click="removeChip(chip, index)"
        />
      </li>
      <!-- One "clear all" for filters and chips: it sits after the chips, so it is there whether the panel is open or not. -->
      <li v-if="active || chips.length > 1">
        <UButton
          :label="t('ui.filter.clear_all')"
          color="neutral"
          variant="link"
          size="xs"
          data-xk="table-filters-clear"
          @click="clearAll"
        />
      </li>
    </ul>
  </div>
</template>
