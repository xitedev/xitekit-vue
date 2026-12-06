<script setup lang="ts">
/** A host field component for the `component` field type: a row of colour swatches. */
const props = defineProps<{
  modelValue?: unknown
  props?: { swatches?: string[] }
  invalid?: boolean
  readonly?: boolean
  disabled?: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const swatches = (props.props?.swatches ?? []).filter((color) => /^#[0-9a-f]{6}$/i.test(color))
</script>

<template>
  <div
    class="flex flex-wrap gap-2"
    role="radiogroup"
  >
    <button
      v-for="color in swatches"
      :key="color"
      type="button"
      role="radio"
      :aria-checked="modelValue === color"
      :aria-label="color"
      :disabled="disabled || readonly"
      class="size-8 rounded-full ring-offset-2 ring-offset-default transition focus-visible:outline-2 focus-visible:outline-primary"
      :class="modelValue === color ? 'ring-2 ring-primary' : 'ring-1 ring-default'"
      :style="{ backgroundColor: color }"
      @click="emit('update:modelValue', color)"
    />
  </div>
</template>
