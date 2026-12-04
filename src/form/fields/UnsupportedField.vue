<script setup lang="ts">
import UAlert from '@nuxt/ui/components/Alert.vue'
import { computed } from 'vue'
import FieldShell from '../FieldShell.vue'
import type { FieldComponentProps } from '../types'

const props = defineProps<FieldComponentProps>()

const title = computed(() => `xitekit: no component registered for field type "${props.field.type}"`)
</script>

<template>
  <FieldShell
    :field="field"
    :label="label"
    :errors="errors"
  >
    <UAlert
      color="warning"
      variant="subtle"
      icon="i-lucide-puzzle"
      :title="title"
      description="Register one with createXitekit({ registry: defineRegistry({ fields: { ... } }) })."
      data-xk="unsupported-field"
      :data-xk-field-type="field.type"
    />
  </FieldShell>
</template>
