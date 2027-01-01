<script setup lang="ts">
import UPinInput from '@nuxt/ui/components/PinInput.vue'
import { computed, onMounted, ref, watch } from 'vue'
import { REPLAY_PRIVATE, REPLAY_PRIVATE_CLASS } from './replay'

/**
 * A one-time code as one large box per digit (Nuxt UI PinInput, `otp`, so
 * the browser and phone keyboards offer the code from an app or a message).
 * Typing moves to the next box, Backspace back; a pasted code fills them all.
 * The value is the digits as one string; `complete` fires when every box is
 * filled.
 */
const props = withDefaults(defineProps<{
  modelValue: string
  length?: number
  id?: string
  invalid?: boolean
  disabled?: boolean
  autofocus?: boolean
}>(), {
  length: 6,
  id: undefined,
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  complete: [value: string]
}>()

const cells = computed(() => [...props.modelValue.replace(/\D/g, '').slice(0, props.length)].map(Number))

// The label's `for` names `id`: give it to the first box (PinInput keeps it on none).
const pin = ref<{ $el?: Element }>()
function labelFirstBox(): void {
  const first = pin.value?.$el?.querySelector?.('input')
  if (first && props.id !== undefined) {
    first.id = props.id
  }
}
onMounted(labelFirstBox)
watch(() => props.id, labelFirstBox)

// PinInput reports a full code twice (its own event and the root's): pass it on once.
let completed = ''
function onComplete(value: unknown): void {
  const code = join(value)
  if (code !== completed) {
    completed = code
    emit('complete', code)
  }
}
watch(() => props.modelValue, (value) => {
  if (value !== completed) {
    completed = ''
  }
})

function join(value: unknown): string {
  return Array.isArray(value) ? value.map((cell) => String(cell ?? '')).join('').replace(/\D/g, '') : ''
}
</script>

<template>
  <UPinInput
    v-bind="REPLAY_PRIVATE"
    ref="pin"
    :class="REPLAY_PRIVATE_CLASS"
    :model-value="cells"
    :length="length"
    :disabled="disabled"
    :autofocus="autofocus"
    :highlight="invalid"
    :color="invalid ? 'error' : 'primary'"
    otp
    type="number"
    size="xl"
    :aria-invalid="invalid || undefined"
    :ui="{ root: 'gap-1.5 sm:gap-2', base: 'size-11 sm:size-14 text-xl sm:text-2xl font-semibold tabular-nums' }"
    data-xk="otp-input"
    @update:model-value="emit('update:modelValue', join($event))"
    @complete="onComplete"
  />
</template>
