<script setup lang="ts">
import { router, usePage } from '@inertiajs/vue3'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UCard from '@nuxt/ui/components/Card.vue'
import { computed, inject, ref, shallowRef, watch } from 'vue'
import { LAYOUT_HEADING_KEY, useXitekit, useXitekitI18n } from '../context'
import { isTableData, isTableSchema } from '../dashboard/model'
import { normalizeErrors } from '../spec'
import type { Table } from '../spec'
import { ALL_FEATURES, emptyQuery, queryFromMeta, queryPairs, tableControls, tableVisitTarget, type TableQuery } from './query'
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
 * A schema or data that breaks the contract (a row key that is not a spec
 * key, rows that are not objects, no columns) shows `ui.state.error` and no
 * rows at all: no URL is ever built from a bad row key.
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
const query = computed<TableQuery>(() => (controls.value ? queryFromMeta(tableData.value?.meta, controls.value) : emptyQuery()))
const title = computed(() => (typeof table.value?.title === 'string' && table.value.title !== '' ? table.value.title : undefined))

const loading = ref(false)
/** The last visit failed (`error`) or its URL was refused (`refused`, nothing was sent). */
const failure = ref<'error' | 'refused'>()
/** Messages of a 422 answer to the last visit. */
const answerMessages = shallowRef<string[]>([])
let lastTarget: string | undefined

// New rows (a partial reload's answer, back/forward, a full reload) are the
// server's state: earlier failures and messages no longer apply.
watch(
  () => props.data,
  () => {
    failure.value = undefined
    answerMessages.value = []
  },
)

const messages = computed(() => {
  const fromProps = Object.values(normalizeErrors(props.errors ?? {})).flat()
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

function send(target: string): void {
  lastTarget = target
  failure.value = undefined
  answerMessages.value = []
  router.get(
    target,
    {},
    {
      only: ['data'],
      preserveState: true,
      preserveScroll: true,
      replace: true,
      onStart: () => {
        loading.value = true
      },
      onFinish: () => {
        loading.value = false
      },
      onNetworkError: () => {
        failure.value = 'error'
        return false
      },
      onHttpException: (response) => {
        // An Inertia error page (XitekitError 403/500, ...): Inertia renders it.
        if (response.headers['x-inertia'] !== undefined) {
          return true
        }
        if (response.status === 401 || response.status === 419) {
          failure.value = 'error'
          options.onSessionExpired(response.status)
          return false
        }
        if (response.status === 422) {
          const list = Object.values(normalizeErrors(parseBody(response.data))).flat()
          if (list.length > 0) {
            answerMessages.value = list
            return false
          }
        }
        failure.value = 'error'
        return false
      },
    },
  )
}

function change(next: TableQuery): void {
  if (!controls.value) {
    return
  }
  const target = tableVisitTarget(page.url, queryPairs(next, controls.value))
  if (target === undefined) {
    failure.value = 'refused'
    return
  }
  send(target)
}

function retry(): void {
  if (lastTarget !== undefined) {
    send(lastTarget)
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
          @change="change"
        />
      </UCard>
    </template>
  </div>
</template>
