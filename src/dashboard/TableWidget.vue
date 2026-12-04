<script setup lang="ts">
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UCard from '@nuxt/ui/components/Card.vue'
import USkeleton from '@nuxt/ui/components/Skeleton.vue'
import { computed, onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import { useXitekit, useXitekitI18n } from '../context'
import type { Table, TableData } from '../spec'
import { featureGates, NO_FEATURES, queryFromMeta, queryPairs, tableControls, type TableQuery } from '../table/query'
import TableView from '../table/TableView.vue'
import { loadTableWidget, type LazyWidgetResult } from './lazy'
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
 * `selection` (not built yet), so they show no controls.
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
}>()

const { options } = useXitekit()
const { t } = useXitekitI18n()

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
/** Table parameters of the last load (a lazy widget with `features`). */
let lastQuery: [string, string][] = []
let controller: AbortController | undefined

async function load(): Promise<void> {
  if (props.view.source !== 'lazy') {
    return
  }
  controller?.abort()
  const current = new AbortController()
  controller = current
  if (state.value.state === 'ready' && lastQuery.length > 0) {
    refreshing.value = true
  } else {
    state.value = { state: 'loading' }
  }
  try {
    const result = await loadTableWidget(props.view.url, { signal: current.signal, query: lastQuery })
    if (current.signal.aborted) {
      return
    }
    refreshing.value = false
    state.value = result
    if (result.state === 'expired') {
      options.onSessionExpired(result.status)
    }
  } catch {
    // Aborted: the widget was unmounted or reloaded.
  }
}

onMounted(() => {
  void load()
})

watch(
  () => props.view,
  (view, previous) => {
    if (view.source === 'lazy') {
      if (previous?.source !== 'lazy' || previous.url !== view.url) {
        lastQuery = []
        void load()
      }
      return
    }
    controller?.abort()
    controller = undefined
    refreshing.value = false
    lastQuery = []
    state.value = initial()
  },
)

onBeforeUnmount(() => {
  controller?.abort()
})

const gates = computed(() => (props.view.source === 'lazy' ? featureGates(props.view.features) : NO_FEATURES))
const controls = computed(() =>
  state.value.state === 'ready' ? tableControls(state.value.table, gates.value, [t('ui.common.yes'), t('ui.common.no')]) : undefined,
)
const query = computed(() => (state.value.state === 'ready' && controls.value ? queryFromMeta(state.value.data.meta, controls.value) : undefined))

/** A control changed: reload the lazy widget with the new table parameters. */
function change(next: TableQuery): void {
  if (props.view.source !== 'lazy' || !controls.value) {
    return
  }
  lastQuery = queryPairs(next, controls.value)
  void load()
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
    <TableView
      v-if="state.state === 'ready' && controls && query"
      :table="state.table"
      :data="state.data"
      :controls="controls"
      :query="query"
      :loading="refreshing"
      @change="change"
    />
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
        variant="subtle"
        :title="message"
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
            @click="load"
          />
        </template>
      </UAlert>
    </div>
  </UCard>
</template>
