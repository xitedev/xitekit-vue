<script setup lang="ts">
import UAlert from '@nuxt/ui/components/Alert.vue'
import { computed } from 'vue'

const props = defineProps<{
  /** The schema `kind`, or undefined when the page props carry no schema. */
  kind?: string
  /** Kinds that do have a component. */
  registered: readonly string[]
}>()

const title = computed(() =>
  props.kind === undefined
    ? 'xitekit: this page has no schema'
    : `xitekit: no component registered for kind "${props.kind}"`,
)
const description = computed(() => {
  const known = props.registered.length > 0 ? props.registered.map((kind) => `"${kind}"`).join(', ') : 'none'
  if (props.kind === undefined) {
    return `Expected an object with a string "kind" in the Inertia page prop "schema". Registered kinds: ${known}.`
  }
  return `Register one with createXitekit({ registry: defineRegistry({ kinds: { "${props.kind}": Component } }) }). Registered kinds: ${known}.`
})
</script>

<template>
  <UAlert
    color="error"
    variant="subtle"
    icon="i-lucide-triangle-alert"
    :title="title"
    :description="description"
    role="alert"
    data-xk="unknown-kind"
    :data-xk-kind="kind"
  />
</template>
