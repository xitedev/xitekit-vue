<script setup lang="ts">
import UAlert from '@nuxt/ui/components/Alert.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import { computed } from 'vue'
import { useXitekit } from '../../context'
import { resolveFieldComponent } from '../../registry'
import type { Field } from '../../spec'
import { isMasked } from '../../security/masked'
import FieldShell from '../FieldShell.vue'
import type { FieldComponentEmits, FieldComponentProps } from '../types'

/**
 * `type: "component"`: the host component registered under the field's
 * `component` name (`defineRegistry({ fieldComponents })`), inside the
 * field's label, help and errors (`<name>` and every `<name>.*` key). It
 * gets the value as `modelValue` and the field's JSON `props` as `props`,
 * and every `update:modelValue` it emits becomes the field's value. A
 * readonly or disabled field passes `readonly` / `disabled` and drops its
 * updates. A masked field never reaches the component: its mask shows in a
 * readonly input. An unregistered name shows a visible notice and the value
 * goes back unchanged. `props` is a copy, so the component cannot change
 * the page props.
 */
type ComponentFieldSpec = Extract<Field, { type: 'component' }>

const props = defineProps<FieldComponentProps<ComponentFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()
const { registry } = useXitekit()

const component = computed(() => resolveFieldComponent(registry, props.field.component))
const masked = computed(() => isMasked(props.field.masked))
const locked = computed(() => props.field.disabled === true || props.field.readonly === true || masked.value)
const maskText = computed(() => {
  const value = props.values[props.field.name]
  return typeof value === 'string' ? value : ''
})
const errorKeys = computed(() => [props.field.name, ...Object.keys(props.errors).filter((key) => key.startsWith(`${props.field.name}.`))])
const componentProps = computed(() => {
  const value = props.field.props
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (JSON.parse(JSON.stringify(value)) as Record<string, unknown>) : {}
})

const missingTitle = computed(() => `xitekit: no component registered under the name ${JSON.stringify(String(props.field.component))}`)

function update(value: unknown): void {
  if (!locked.value) {
    emit('update', props.field.name, value)
  }
}
</script>

<template>
  <FieldShell
    v-slot="{ invalid }"
    :field="field"
    :label="label"
    :errors="errors"
    :error-keys="errorKeys"
  >
    <UInput
      v-if="masked"
      :id="`xk-${form.id}-${field.name}`"
      :model-value="maskText"
      :name="field.name"
      readonly
      class="w-full"
      data-xk-masked=""
    />
    <component
      :is="component"
      v-else-if="component"
      :id="`xk-${form.id}-${field.name}`"
      :model-value="values[field.name]"
      :field="field"
      :props="componentProps"
      :values="values"
      :form="form"
      :invalid="invalid"
      :readonly="locked"
      :disabled="field.disabled === true"
      :data-xk-component="field.component"
      @update:model-value="update"
    />
    <UAlert
      v-else
      color="warning"
      variant="subtle"
      icon="i-lucide-puzzle"
      :title="missingTitle"
      description="The value is sent back unchanged. Register one with createXitekit({ registry: defineRegistry({ fieldComponents: { ... } }) })."
      data-xk="unsupported-field"
      data-xk-field-type="component"
      data-xk-reason="component"
    />
  </FieldShell>
</template>
