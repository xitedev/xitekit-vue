<script setup lang="ts">
import { computed } from 'vue'
import { useXitekit } from '../context'
import { pageChrome, pickLayout } from '../layouts/chrome'
import { resolveKind } from '../registry'
import { isPageSchema, readSharedProps, schemaValue } from '../spec'
import UnknownKind from './UnknownKind.vue'
import XitekitShell from './XitekitShell.vue'

/**
 * Inertia page component for every xitekit schema page.
 *
 * Page props: `schema` (a page schema with `kind`), `xk` (shared props,
 * `shared-props.schema.json`) and the Inertia `errors` bag.
 */
const props = defineProps<{
  schema?: unknown
  xk?: unknown
  errors?: Record<string, string | string[]>
}>()

const { registry } = useXitekit()

const schema = computed(() => (isPageSchema(props.schema) ? props.schema : undefined))
const shared = computed(() => readSharedProps(props.xk))
const component = computed(() => resolveKind(registry, schema.value?.kind))
const layout = computed(() => pickLayout(schema.value, shared.value))
const chrome = computed(() => pageChrome(schema.value, shared.value))
const title = computed(() => {
  const value = schemaValue(schema.value, 'title')
  return typeof value === 'string' ? value : undefined
})
const registered = computed(() => Object.keys(registry.kinds))
</script>

<template>
  <XitekitShell
    :layout="layout"
    :shared="shared"
    :chrome="chrome"
    :title="title"
  >
    <component
      :is="component"
      v-if="component && schema"
      :schema="schema"
      :errors="errors"
    />
    <UnknownKind
      v-else
      :kind="schema?.kind"
      :registered="registered"
    />
  </XitekitShell>
</template>
