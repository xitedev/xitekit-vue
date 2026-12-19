<script setup lang="ts">
import { safeLocalHref } from '../security/href'
import { router, usePage } from '@inertiajs/vue3'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UCard from '@nuxt/ui/components/Card.vue'
import { computed, inject, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { LAYOUT_HEADING_KEY, useXitekit, useXitekitI18n } from '../context'
import { isTableData, isTableSchema } from '../dashboard/model'
import { normalizeErrors } from '../spec'
import { interceptAbsentErrors } from './absentErrors'
import type { Table } from '../spec'
import { ALL_FEATURES, emptyQuery, hasTableParams, queryFromMeta, queryPairs, tableControls, tableVisitTarget, type TableQuery } from './query'
import TableView from './TableView.vue'

/**
 * Page component for `kind: "table"` (D16): the schema in `schema`, the
 * first page of rows in `data`. Search, sort, filters and pagination are
 * Inertia visits of the page URL with the Spatie query of §8.1, as partial
 * reloads (`only: ["data"]`, `preserveState`, `preserveScroll`, `replace`,
 * §3 / D16). The visit URL keeps the page path and its own non-table
 * parameters, gets the table parameters from `queryPairs` (keys the schema
 * offers only), and is checked as a whole (`localHref`) before anything is
 * sent.
 *
 * The state shown is always the server's: the controls are read from
 * `data.meta` (the effective state after the server cleaned the query), and
 * every new `data` prop (the partial reload's answer, back/forward, a
 * reload) replaces it. A visit that fails keeps the last rows and shows an
 * error with a retry; a 422 on a filter (§8.1) shows its messages; 401/419
 * go to `onSessionExpired`; an Inertia error page is left to Inertia.
 *
 * While a visit is on its way its query is the base of the next change
 * (`pending`): Inertia cancels the earlier visit when a new one starts, so
 * the new one must carry everything the user changed so far. The base goes
 * back to the server's state when the answer arrives or the visit fails.
 *
 * A schema or data that breaks the contract (a row key that is not a spec
 * key, rows that are not objects, no columns) shows `ui.state.error` and no
 * rows at all: no URL is ever built from a bad row key.
 *
 * D33: the error area shows only what the latest answer carried. While the
 * table is mounted, every answer to a partial reload of this page (its own
 * visits and a host's `router.reload({only: ["data"]})` alike) that leaves
 * `errors` out gets `errors: {}` before Inertia merges it into the current
 * props (`interceptAbsentErrors`): the props, the history entry and
 * Inertia's `onError`/`error` event then see what the server sent, and a bag
 * the server sends again (equal to the one on the page) is shown again.
 * Identity cannot tell these apart: after the merge an absent bag and an
 * equal one are both the old object.
 */
const props = defineProps<{
  schema: Table
  data?: unknown
  errors?: Record<string, string | string[]>
}>()

const page = usePage()
const { t } = useXitekitI18n()
const { options } = useXitekit()
const layoutHeading = inject(LAYOUT_HEADING_KEY, false)

const table = computed(() => (isTableSchema(props.schema) ? props.schema : undefined))
const tableData = computed(() => (isTableData(props.data) ? props.data : undefined))
const controls = computed(() =>
  table.value ? tableControls(table.value, ALL_FEATURES, [t('ui.common.yes'), t('ui.common.no')]) : undefined,
)
const serverQuery = computed<TableQuery>(() => (controls.value ? queryFromMeta(tableData.value?.meta, controls.value) : emptyQuery()))
/** The query of the visit on its way, if any. */
const pending = shallowRef<TableQuery>()
/** What the controls build on: the pending query, else the server's state. */
const query = computed<TableQuery>(() => pending.value ?? serverQuery.value)
/**
 * D246 item 6: the default view is applied once, only while the page URL
 * holds no table key; any table change (the default view's own visit
 * included) ends that chance, so a remount of the view never applies it again.
 */
const defaultViewPending = ref(!hasTableParams(page.url))
const applyDefaultView = computed(() => defaultViewPending.value && !hasTableParams(page.url))
const title = computed(() => (typeof table.value?.title === 'string' && table.value.title !== '' ? table.value.title : undefined))

const loading = ref(false)
/** The last visit failed (`error`) or its URL was refused (`refused`, nothing was sent). */
const failure = ref<'error' | 'refused'>()
/** Messages of a 422 answer to the last visit. */
const answerMessages = shallowRef<string[]>([])
let lastSent: { target: string; query: TableQuery } | undefined
/** Number of the latest visit: callbacks of an older (cancelled) one change nothing. */
let visit = 0

// D33: a partial answer without `errors` counts as `{}` (see above).
let stopIntercepting: (() => void) | undefined
onMounted(() => {
  stopIntercepting = interceptAbsentErrors(() => page.component)
})
onBeforeUnmount(() => {
  stopIntercepting?.()
  stopIntercepting = undefined
})

// New rows (a partial reload's answer, back/forward, a full reload) are the
// server's state: earlier failures, messages and the pending base no longer apply.
watch(
  () => props.data,
  () => {
    failure.value = undefined
    answerMessages.value = []
    pending.value = undefined
  },
)

const messages = computed(() => {
  const fromProps = props.errors === undefined ? [] : Object.values(normalizeErrors(props.errors)).flat()
  return [...fromProps, ...answerMessages.value]
})

function parseBody(data: unknown): unknown {
  if (typeof data !== 'string') {
    return data
  }
  try {
    return JSON.parse(data)
  } catch {
    return undefined
  }
}

function send(target: string, next: TableQuery): void {
  const id = ++visit
  lastSent = { target, query: next }
  pending.value = next
  failure.value = undefined
  answerMessages.value = []
  /** The visit failed: the base goes back to the rows on screen. */
  const failed = (reason: 'error' | undefined, messages: string[] = []): void => {
    if (id !== visit) {
      return
    }
    pending.value = undefined
    failure.value = reason
    answerMessages.value = messages
  }
  router.get(
    target,
    {},
    {
      only: ['data'],
      preserveState: true,
      preserveScroll: true,
      replace: true,
      onStart: () => {
        if (id === visit) {
          loading.value = true
        }
      },
      onSuccess: () => {
        if (id === visit) {
          pending.value = undefined
        }
      },
      // Cancelled by something other than a newer table visit (that one
      // has a newer id): nothing is on its way any more.
      onCancel: () => {
        if (id === visit) {
          pending.value = undefined
        }
      },
      onFinish: () => {
        if (id === visit) {
          loading.value = false
        }
      },
      onNetworkError: () => {
        failed('error')
        return false
      },
      onHttpException: (response) => {
        // An Inertia error page (XitekitError 403/500, ...): Inertia renders it.
        if (response.headers['x-inertia'] !== undefined) {
          return true
        }
        if (response.status === 401 || response.status === 419) {
          failed('error')
          options.onSessionExpired(response.status)
          return false
        }
        if (response.status === 422) {
          const list = Object.values(normalizeErrors(parseBody(response.data))).flat()
          if (list.length > 0) {
            failed(undefined, list)
            return false
          }
        }
        failed('error')
        return false
      },
    },
  )
}

function change(next: TableQuery): void {
  defaultViewPending.value = false
  if (!controls.value) {
    return
  }
  const target = tableVisitTarget(page.url, queryPairs(next, controls.value))
  if (target === undefined) {
    // Nothing is sent; a visit still on its way stays the base.
    failure.value = 'refused'
    return
  }
  send(target, next)
}

/**
 * Rows changed on the server (a bulk run, a reorder, "show selected only"):
 * load them again with a partial visit of the current URL and its query
 * (D93 item 4), tracked like a table visit, so the controls wait for it and
 * a failure shows as any failed table visit.
 */
function refresh(): void {
  const target = safeLocalHref(page.url)
  if (target === undefined) {
    router.reload({ only: ['data'] })
    return
  }
  send(target, serverQuery.value)
}

function retry(): void {
  if (lastSent !== undefined) {
    send(lastSent.target, lastSent.query)
  }
}

const state = computed(() => (!table.value || !tableData.value ? 'error' : loading.value ? 'loading' : 'ready'))
</script>

<template>
  <div
    class="space-y-4"
    data-xk="table-page"
    :data-xk-state="state"
    :data-xk-table-id="table?.id"
    :aria-busy="loading ? 'true' : undefined"
  >
    <h1
      v-if="!layoutHeading && title"
      class="text-xl font-semibold text-highlighted"
    >
      {{ title }}
    </h1>
    <UAlert
      v-if="!table || !tableData"
      color="error"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      :title="t('ui.state.error')"
      role="alert"
      data-xk="table-invalid"
    />
    <template v-else-if="controls">
      <UAlert
        v-if="failure"
        color="error"
        variant="subtle"
        icon="i-lucide-triangle-alert"
        :title="t('ui.state.error')"
        role="alert"
        data-xk="table-failure"
        :data-xk-reason="failure"
      >
        <template
          v-if="failure === 'error'"
          #actions
        >
          <UButton
            :label="t('ui.action.retry')"
            color="neutral"
            variant="outline"
            size="sm"
            icon="i-lucide-rotate-cw"
            data-xk="table-retry"
            @click="retry"
          />
        </template>
      </UAlert>
      <UCard :ui="{ body: 'p-0 sm:p-0' }">
        <TableView
          :table="table"
          :data="tableData"
          :controls="controls"
          :query="query"
          :loading="loading"
          :messages="messages"
          :pending="pending !== undefined"
          selection
          reorder
          page-actions
          exportable
          views
          :apply-default-view="applyDefaultView"
          @change="change"
          @refresh="refresh"
        />
      </UCard>
    </template>
  </div>
</template>
