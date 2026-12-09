<script setup lang="ts">
import { TOAST_ICONS } from '../icons/defaults'
import { router, usePage } from '@inertiajs/vue3'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UCard from '@nuxt/ui/components/Card.vue'
import USkeleton from '@nuxt/ui/components/Skeleton.vue'
import { computed, onBeforeUnmount, onMounted, provide, shallowRef, watch } from 'vue'
import { useXitekit, useXitekitI18n } from '../context'
import type { Table, TableData } from '../spec'
import { blankPairs, featureGates, NO_FEATURES, queryFromMeta, queryPairs, tableControls, widgetQueryTarget, type TableControls, type TableQuery } from '../table/query'
import { historyState, pageQuery, readWidgetQuery, replacePageUrl, writePageUrl } from './history'
import TableView from '../table/TableView.vue'
import { loadTableWidget, type LazyWidgetResult } from './lazy'
import { MEDIA_REFRESH, onMediaError as reloadPageMedia, throttledMediaRefresh } from '../mediaRefresh'
import type { WidgetView } from './model'

/**
 * A `table` widget: an embedded table (`table` + `data`) or a lazy one,
 * loaded after the page renders with a plain JSON `GET` of its `url`
 * (`loadTableWidget`). Loading, error (with retry), forbidden, not found and
 * empty states are shown in place of the widget; one failing widget never
 * blanks the page. The widget's table has its own `table.id` (D17), exposed
 * as `data-xk-table-id`.
 *
 * Controls are opt-in (`features`, D14): a lazy widget shows search, sort,
 * filters and pagination only for the flags that are `true` (and only what
 * its table offers), and each change reloads the widget with the table
 * parameters on its `url` (`widgetQueryTarget`: the widget URL is checked,
 * then the whole URL with the query). Embedded widgets may only enable
 * `selection`: the checkboxes, the selection toolbar and the bulk commands
 * (D14), shown for `features.selection: true` on either source. A lazy
 * widget with `features.reorder: true` reorders rows like a page (D92).
 * Row and global actions are plain-JSON calls
 * (D40), so an action never leaves the dashboard; after one, the widget
 * refreshes (`commanded`).
 *
 * A query reload that fails keeps the rows and controls on screen and shows
 * the failure above them, like the table page: a 422 shows its messages
 * (D20, no retry: the same query gets the same answer), a refused URL
 * (nothing was sent) shows a refusal, a 5xx, a network error, an invalid
 * answer or 401/419 an error with a retry of that request. The controls go
 * back to the state of the rows shown (the last query that loaded), so the
 * user can change the query that failed; a retry from the error state uses
 * that last good query, never the failed one. While a reload is on its way
 * its query is the base of the next change (`pending`), because a newer
 * reload aborts it and must carry everything changed so far.
 *
 * The widget stays mounted across preserve-state visits to the same
 * dashboard (`router.reload()`, polling), so it follows `view`: an embedded
 * table shows the new `table`/`data` at once (no request); a lazy widget
 * loads again only when its `url` changes. An unchanged URL is never fetched
 * again on its own: after a 401/419 the default session handling reloads the
 * page, and a refetch would loop. A user retry is offered instead.
 */
const props = defineProps<{
  view: Extract<WidgetView, { type: 'table' }>
  title?: string
  /** The widget `id`: the namespace of its state in the page URL (D72). */
  id?: string
}>()

const { options } = useXitekit()
const { t } = useXitekitI18n()
const page = usePage()

type State =
  | { state: 'loading' }
  | { state: 'ready'; table: Table; data: TableData }
  | Exclude<LazyWidgetResult, { state: 'ready' }>

function initial(): State {
  if (props.view.source === 'embedded') {
    return { state: 'ready', table: props.view.table, data: props.view.data }
  }
  if (props.view.source === 'invalid') {
    return { state: 'error', reason: 'invalid', retry: false }
  }
  return { state: 'loading' }
}

const state = shallowRef<State>(initial())
/** A query reload is running: the current rows stay, marked busy. */
const refreshing = shallowRef(false)
/** Table parameters of the rows on screen: the last query that loaded (a lazy widget with `features`). */
let lastQuery: [string, string][] = []
let controller: AbortController | undefined
/** False once the widget is unmounted: nothing loads any more. */
let alive = true

/** A request sent by a control change, kept for a retry. */
interface QueryRequest {
  pairs: [string, string][]
  query?: TableQuery
  /** D72 422 retry: the messages to keep showing, and no second retry. */
  messages?: string[]
  /** D72 422 retry on the first load: filters it dropped before the table was known. */
  dropped?: string[]
}

/**
 * D72: with `features.history` the widget keeps its state in the page URL
 * under `{id}[`. It reads it on mount and whenever the page URL's own keys
 * change (a visit, back/forward), and writes it after each current answer.
 * `urlState` is what the URL holds for this widget (JSON of bare pairs), so
 * the widget's own write is not read back as a change.
 */
const history = computed(() => props.view.source === 'lazy' && props.view.features.history === true && typeof props.id === 'string' && props.id !== '')
let urlState = '[]'

function urlPairs(): [string, string][] {
  return props.view.source === 'lazy' && history.value ? readWidgetQuery(pageQuery(page.url), props.id!, props.view.features) : []
}

function pathOf(url: string): string {
  return url.split(/[?#]/)[0] ?? ''
}

/** Writes the applied state of an answer into the page URL (replace, no request). */
function writeHistory(table: Table, data: TableData, requestPath: string): void {
  if (!alive || props.view.source !== 'lazy' || !history.value || pathOf(page.url) !== requestPath) {
    return
  }
  const controls = tableControls(table, gates.value, [t('ui.common.yes'), t('ui.common.no')])
  const state = historyState(queryFromMeta(data.meta, controls), controls)
  const id = props.id!
  const features = props.view.features
  replacePageUrl(
    () => page.url,
    (current) => {
      // Never write after the page was left.
      if (!alive || pathOf(current) !== requestPath) {
        return undefined
      }
      const url = writePageUrl(current, id, features, state)
      if (url !== undefined) {
        urlState = JSON.stringify(state)
        return url
      }
      // Over 2048 characters: the state stays in memory, the URL drops the widget's keys.
      const without = writePageUrl(current, id, features, [])
      if (without !== undefined) {
        urlState = '[]'
      }
      return without
    },
  )
}

/**
 * D72 item 7: a 422 naming filters drops every key of those filters (the
 * blank form instead when the filter has a default), keeps the messages,
 * and requests once more.
 */
function retryWithoutFilters(request: QueryRequest, result: Extract<LazyWidgetResult, { state: 'error' }>, known: TableControls | undefined): boolean {
  if (!history.value || request.messages !== undefined || result.status !== 422) {
    return false
  }
  const named = new Set((result.fields ?? []).map((field) => /^filter\.([^.]+)/.exec(field)?.[1]).filter((name): name is string => name !== undefined))
  if (named.size === 0) {
    return false
  }
  const pairs = request.pairs.filter(([key]) => {
    const name = /^filter\[([^\]]+)\]/.exec(key)?.[1]
    return name === undefined || !named.has(name)
  })
  for (const control of known?.filters ?? []) {
    if (named.has(control.name) && control.hasDefault) {
      pairs.push(...blankPairs(control))
    }
  }
  void reload({ pairs, messages: (result.messages ?? []).filter((text) => text.trim() !== ''), dropped: known ? undefined : [...named] })
  return true
}

/** The query of the reload on its way, if any: the base of the next change. */
const pending = shallowRef<TableQuery>()
/**
 * The last query reload failed; the rows on screen stay. `reason` shows an
 * alert (`refused`: nothing was sent), `messages` the 422 messages, `retry`
 * the request a retry sends again.
 */
const failure = shallowRef<{ reason?: 'error' | 'refused'; messages: string[]; retry?: QueryRequest }>()

function reset(): void {
  controller?.abort()
  controller = undefined
  refreshing.value = false
  pending.value = undefined
  failure.value = undefined
  lastQuery = []
}

/**
 * The first load, a new `url`, or a retry from the error state: with the
 * last query that loaded. `keepRows`: the rows on screen stay while it loads
 * (after a row command).
 */
async function load(keepRows = false): Promise<void> {
  if (props.view.source !== 'lazy') {
    return
  }
  controller?.abort()
  const current = new AbortController()
  controller = current
  pending.value = undefined
  failure.value = undefined
  if (state.value.state === 'ready' && (keepRows || lastQuery.length > 0)) {
    refreshing.value = true
  } else {
    state.value = { state: 'loading' }
  }
  const requestPath = pathOf(page.url)
  const request: QueryRequest = { pairs: lastQuery }
  try {
    const result = await loadTableWidget(props.view.url, { signal: current.signal, query: lastQuery })
    if (current.signal.aborted) {
      return
    }
    if (result.state === 'error' && retryWithoutFilters(request, result, controls.value)) {
      return
    }
    refreshing.value = false
    state.value = result
    if (result.state === 'expired') {
      options.onSessionExpired(result.status)
    }
    if (result.state === 'ready') {
      writeHistory(result.table, result.data, requestPath)
    }
  } catch {
    // Aborted: the widget was unmounted or reloaded.
  }
}

// Rows of a lazy widget come from its own URL, not the page: a failed media image there (an expired signed URL, D171) refetches the widget in the background. Only a `ready` answer replaces the rows; anything else keeps them (the images stay broken until the next refresh), except 401/419, which go to session expiry as everywhere.
const refreshLazyMedia = throttledMediaRefresh(() => {
  if (!alive || props.view.source !== 'lazy' || state.value.state !== 'ready' || pending.value !== undefined || refreshing.value) {
    return false
  }
  controller?.abort()
  const current = new AbortController()
  controller = current
  const requestPath = pathOf(page.url)
  const url = props.view.url
  void loadTableWidget(url, { signal: current.signal, query: lastQuery })
    .then((result) => {
      if (current.signal.aborted || !alive) {
        return
      }
      if (result.state === 'expired') {
        options.onSessionExpired(result.status)
      } else if (result.state === 'ready') {
        state.value = result
        writeHistory(result.table, result.data, requestPath)
      }
    })
    .catch(() => {
      // Aborted: the widget was unmounted or reloaded.
    })
    .finally(() => {
      if (controller === current) {
        controller = undefined
      }
    })
  return true
})
provide(MEDIA_REFRESH, () => (props.view.source === 'lazy' ? refreshLazyMedia() : reloadPageMedia()))

/** A control change: reload with its query, keeping the rows on screen whatever the answer. */
async function reload(request: QueryRequest): Promise<void> {
  if (props.view.source !== 'lazy') {
    return
  }
  controller?.abort()
  const current = new AbortController()
  controller = current
  pending.value = request.query
  failure.value = undefined
  refreshing.value = true
  const requestPath = pathOf(page.url)
  try {
    const result = await loadTableWidget(props.view.url, { signal: current.signal, query: request.pairs })
    if (current.signal.aborted) {
      return
    }
    if (result.state === 'error' && retryWithoutFilters(request, result, controls.value)) {
      return
    }
    refreshing.value = false
    pending.value = undefined
    if (request.messages !== undefined && result.state === 'error') {
      // The D72 retry failed too: never again by itself; the user may retry
      // what can change (network, 5xx, 429), not a second 422.
      const retry = result.status === 422 ? undefined : result.retry ? request : undefined
      if (state.value.state === 'ready') {
        failure.value = { reason: 'error', messages: request.messages, retry }
      } else {
        state.value = { ...result, retry: retry !== undefined }
      }
      return
    }
    if (result.state === 'ready' && request.dropped !== undefined) {
      // The first load refused filters before the table was known: now it
      // is, send the blank form of those with a default, so it stays cleared.
      const known = tableControls(result.table, gates.value, [t('ui.common.yes'), t('ui.common.no')])
      const blanks = known.filters.filter((control) => request.dropped!.includes(control.name) && control.hasDefault).flatMap((control) => blankPairs(control))
      if (blanks.length > 0) {
        void reload({ pairs: [...request.pairs, ...blanks], messages: request.messages })
        return
      }
    }
    switch (result.state) {
      case 'ready':
        // New rows: an earlier refusal no longer applies (as on the page);
        // after a D72 retry its messages stay until the next change.
        lastQuery = request.pairs
        failure.value = request.messages !== undefined && request.messages.length > 0 ? { messages: request.messages } : undefined
        state.value = result
        writeHistory(result.table, result.data, requestPath)
        break
      case 'forbidden':
      case 'not_found':
        // The widget itself is gone for this user: its rows go too.
        state.value = result
        break
      case 'expired':
        failure.value = { reason: 'error', messages: [], retry: request }
        options.onSessionExpired(result.status)
        break
      default: {
        const messages = result.messages ?? []
        failure.value = {
          reason: messages.length > 0 ? undefined : result.reason === 'refused' ? 'refused' : 'error',
          messages,
          retry: result.retry ? request : undefined,
        }
      }
    }
  } catch {
    // Aborted: a newer change, a new url, or unmount.
  }
}

onMounted(() => {
  if (history.value) {
    lastQuery = urlPairs()
    urlState = JSON.stringify(lastQuery)
  }
  void load()
})

// A visit or back/forward changed this widget's keys in the page URL: load that state.
watch(
  () => page.url,
  () => {
    if (!alive || !history.value) {
      return
    }
    const pairs = urlPairs()
    const serialized = JSON.stringify(pairs)
    if (serialized === urlState) {
      return
    }
    urlState = serialized
    reset()
    lastQuery = pairs
    void load()
  },
)

watch(
  () => props.view,
  (view, previous) => {
    if (view.source === 'lazy') {
      if (previous?.source !== 'lazy' || previous.url !== view.url) {
        reset()
        if (history.value) {
          lastQuery = urlPairs()
          urlState = JSON.stringify(lastQuery)
        }
        void load()
      }
      return
    }
    reset()
    state.value = initial()
  },
)

onBeforeUnmount(() => {
  alive = false
  controller?.abort()
})

const gates = computed(() => (props.view.source === 'lazy' ? featureGates(props.view.features) : NO_FEATURES))
const controls = computed(() =>
  state.value.state === 'ready' ? tableControls(state.value.table, gates.value, [t('ui.common.yes'), t('ui.common.no')]) : undefined,
)
const query = computed(() =>
  state.value.state === 'ready' && controls.value ? (pending.value ?? queryFromMeta(state.value.data.meta, controls.value)) : undefined,
)

/** A control changed: reload the lazy widget with the new table parameters. */
function change(next: TableQuery): void {
  if (props.view.source !== 'lazy' || !controls.value) {
    return
  }
  const pairs = queryPairs(next, controls.value)
  if (widgetQueryTarget(props.view.url, pairs) === undefined) {
    // Nothing is sent; a reload still on its way stays the base.
    failure.value = { reason: 'refused', messages: [] }
    return
  }
  void reload({ pairs, query: next })
}

/**
 * An action succeeded without a `redirect` (a plain-JSON call, D40). A lazy
 * widget loads its rows again with the query on screen; an embedded widget
 * has no URL of its own, so the dashboard page is visited again (a reload
 * of the whole page props: a partial reload would carry no widget).
 */
function commanded(): void {
  if (!alive) {
    return
  }
  if (props.view.source === 'lazy' && state.value.state === 'ready') {
    void load(true)
  } else if (props.view.source === 'embedded') {
    router.reload()
  }
}

/**
 * Rows changed on the server (a bulk run, "show selected only"): a lazy
 * widget loads its rows again with the query on screen, an embedded one
 * reloads the page props.
 */
function refresh(): void {
  if (!alive) {
    return
  }
  if (props.view.source === 'lazy' && state.value.state === 'ready') {
    void load(true)
  } else if (props.view.source === 'embedded') {
    router.reload()
  }
}

/** Selection and bulk commands are used only with `features.selection: true` (D14). */
const selection = computed(() => props.view.source !== 'invalid' && props.view.features.selection === true)

/** D92: reorder in a lazy widget with `features.reorder: true` (the table must also have `sortableRows`). */
const reorderOn = computed(() => props.view.source === 'lazy' && props.view.features.reorder === true)

function retryFailed(): void {
  if (failure.value?.retry) {
    void reload(failure.value.retry)
  }
}

const heading = computed(() => {
  if (props.title) {
    return props.title
  }
  return state.value.state === 'ready' && typeof state.value.table.title === 'string' ? state.value.table.title : undefined
})

const message = computed(() => {
  switch (state.value.state) {
    case 'forbidden':
      return t('ui.state.forbidden')
    case 'not_found':
      return t('ui.state.not_found')
    case 'error':
    case 'expired':
      return t('ui.state.error')
    default:
      return undefined
  }
})

/** The server's messages of a failed load (a 422, a 429 `{message}`, D50): escaped text. */
const detail = computed(() => {
  const messages = state.value.state === 'error' ? (state.value.messages ?? []).filter((text) => text.trim() !== '') : []
  return messages.length > 0 ? messages.slice(0, 3).join(' ') : undefined
})

// A user retry after 401/419 is not a loop: it runs once per click.
const canRetry = computed(
  () =>
    props.view.source === 'lazy' &&
    ((state.value.state === 'error' && state.value.retry) || state.value.state === 'expired'),
)
</script>

<template>
  <UCard
    class="h-full"
    :ui="{ body: 'p-0 sm:p-0' }"
    data-xk="table-widget"
    :data-xk-source="view.source"
    :data-xk-state="state.state"
    :data-xk-table-id="state.state === 'ready' ? state.table.id : undefined"
    :aria-busy="state.state === 'loading' || refreshing ? 'true' : undefined"
  >
    <template
      v-if="heading"
      #header
    >
      <h2 class="text-base font-semibold text-highlighted">
        {{ heading }}
      </h2>
    </template>
    <template v-if="state.state === 'ready' && controls && query">
      <div
        v-if="failure?.reason"
        class="px-4 pt-4"
      >
        <UAlert
          color="error"
          variant="subtle"
          icon="i-lucide-triangle-alert"
          :title="t('ui.state.error')"
          role="alert"
          data-xk="widget-failure"
          :data-xk-reason="failure.reason"
        >
          <template
            v-if="failure.retry"
            #actions
          >
            <UButton
              :label="t('ui.action.retry')"
              color="neutral"
              variant="outline"
              size="sm"
              icon="i-lucide-rotate-cw"
              data-xk="widget-failure-retry"
              @click="retryFailed"
            />
          </template>
        </UAlert>
      </div>
      <TableView
        :table="state.table"
        :data="state.data"
        :controls="controls"
        :query="query"
        :loading="refreshing"
        :messages="failure?.messages"
        :pending="pending !== undefined"
        :selection="selection"
        :reorder="reorderOn"
        transport="json"
        @change="change"
        @commanded="commanded"
        @refresh="refresh"
      />
    </template>
    <div
      v-else-if="state.state === 'loading'"
      class="space-y-2 p-4"
      data-xk="widget-loading"
    >
      <span class="sr-only">{{ t('ui.state.loading') }}</span>
      <USkeleton
        v-for="line in 3"
        :key="line"
        class="h-6 w-full"
      />
    </div>
    <div
      v-else
      class="p-4"
    >
      <UAlert
        :color="state.state === 'forbidden' || state.state === 'not_found' ? 'neutral' : 'error'"
        :icon="state.state === 'forbidden' ? 'i-lucide-lock' : state.state === 'not_found' ? 'i-lucide-search-x' : TOAST_ICONS.error"
        variant="subtle"
        :title="message"
        :description="detail"
        role="alert"
        data-xk="widget-alert"
      >
        <template
          v-if="canRetry"
          #actions
        >
          <UButton
            :label="t('ui.action.retry')"
            color="neutral"
            variant="outline"
            size="sm"
            icon="i-lucide-rotate-cw"
            data-xk="widget-retry"
            @click="load()"
          />
        </template>
      </UAlert>
    </div>
  </UCard>
</template>
