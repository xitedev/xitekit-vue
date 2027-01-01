<script setup lang="ts">
import { usePage } from '@inertiajs/vue3'
import { computed, ref, watch } from 'vue'
import { useXitekit } from '../context'
import { pageChrome, pickLayout } from '../layouts/chrome'
import { forgetCodeTrail } from '../form/codeTrail'
import { actorKey } from '../layouts/actor'
import { forgetRecent } from '../layouts/palette'
import { resolveKind } from '../registry'
import { isPageSchema, readSharedProps, schemaIdentity, schemaValue } from '../spec'
import UnknownKind from './UnknownKind.vue'
import XitekitShell from './XitekitShell.vue'

/**
 * Inertia page component `Xitekit` for every xitekit schema page (D16).
 *
 * Page props (`page.schema.json`): `schema` (the page payload, told apart by
 * `kind`), `xk` (shared props), the Inertia `errors` bag (one string per key,
 * D23) and, on table pages only, `data` (the first page of rows).
 */
// Page props other than the declared ones (`old`, `values`, a payload under
// another name) are not part of the contract: never fall through to the DOM.
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  schema?: unknown
  xk?: unknown
  errors?: Record<string, string | string[]>
  data?: unknown
}>()

const { registry } = useXitekit()

const schema = computed(() => (isPageSchema(props.schema) ? props.schema : undefined))
const shared = computed(() => readSharedProps(props.xk))
const component = computed(() => resolveKind(registry, schema.value?.kind))
const layout = computed(() => pickLayout(schema.value, shared.value))
// An auth page (sign-in, reset, 2FA) means the account may change: on a
// shared device the next person must not see what the previous one opened.
watch(layout, (name) => name === 'auth' && forgetRecent(), { immediate: true })
// Another person (or nobody) is signed in now, or the server marks the first
// page after an actor change (`clearHistory`, docs/security.md §7). The
// plugin's listener (`listenForActor`) has already forgotten the previous
// actor before the page rendered; a visit that keeps the page component
// (`preserveState`, a client-side replace) also mounts the shell and the kind
// afresh here, so no form value, revealed value, open dialog, palette or
// inbox of the previous actor carries over.
const actor = computed(() => actorKey(props.xk))
const actorEpoch = ref(0)
function actorChanged(): void {
  actorEpoch.value += 1
  forgetRecent()
  forgetCodeTrail()
}
watch(actor, (now, before) => now !== before && actorChanged())
const page = usePage()
watch(
  () => page?.props,
  (now, before) => {
    if (before !== undefined && now !== before && page?.clearHistory === true) {
      actorChanged()
    }
  },
)
const chrome = computed(() => pageChrome(schema.value, shared.value))
// An empty title counts as none, so the layout falls back to `titleKey`.
const title = computed(() => {
  // D256: that page has a fixed title; a layout of the host gets no other.
  if (schemaValue(schema.value, 'preset') === 'auth.browser') {
    return undefined
  }
  const value = schemaValue(schema.value, 'title')
  return typeof value === 'string' && value !== '' ? value : undefined
})
// Without `title` a dashboard shows `ui.dashboard.title` (D14).
const titleKey = computed(() => (schema.value?.kind === 'dashboard' ? 'ui.dashboard.title' : undefined))
// `data` belongs to table pages only; other kinds never receive it.
const kindProps = computed(() => (schema.value?.kind === 'table' && props.data !== undefined ? { data: props.data } : {}))
const registered = computed(() => Object.keys(registry.kinds))
// A new schema, record or page path mounts a fresh kind component, so no form
// state (values, open dialogs, revealed passwords) carries over between pages.
// The query is left out: it is page state (table filters, pagination), not a
// different page.
const pagePath = computed(() => (page?.url ?? '').split(/[?#]/)[0])
const kindKey = computed(() => `${schemaIdentity(schema.value)}@${pagePath.value}#${actorEpoch.value}`)
</script>

<template>
  <XitekitShell
    :key="actorEpoch"
    :layout="layout"
    :shared="shared"
    :chrome="chrome"
    :title="title"
    :title-key="titleKey"
  >
    <component
      :is="component"
      v-if="component && schema"
      :key="kindKey"
      :schema="schema"
      :errors="errors"
      v-bind="kindProps"
    />
    <UnknownKind
      v-else
      :kind="schema?.kind"
      :registered="registered"
    />
  </XitekitShell>
</template>
