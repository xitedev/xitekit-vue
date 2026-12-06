<script setup lang="ts">
import UInputNumber from '@nuxt/ui/components/InputNumber.vue'
import { computed, ref, watch } from 'vue'
import { useXitekitI18n } from '../context'
import { exactNumberText, localeNumberText, typedFractionDigits } from './numberInput'

/**
 * Nuxt UI's number input (locale grouping and decimal symbol, optional
 * steppers, arrow keys) with an exact value path: `commit` gets the canonical
 * decimal text of what was typed (`numberInput.ts`), on each keystroke and
 * when the input is left (only then with `lazy`), or `null` when it is
 * emptied. Keystrokes that
 * would type more than `maxFraction` decimals are refused. The shown value
 * follows `value` only while the user is not typing in it.
 */
const props = withDefaults(defineProps<{
  id: string
  value: number | null
  name?: string
  minFraction?: number
  maxFraction?: number
  step?: number
  steppers?: boolean
  placeholder?: string
  disabled?: boolean
  readonly?: boolean
  required?: boolean
  invalid?: boolean
  /** Commit only when the input is left (or on Enter), not on each keystroke. */
  lazy?: boolean
}>(), {
  name: undefined,
  minFraction: 0,
  maxFraction: 10,
  step: undefined,
  steppers: false,
  placeholder: undefined,
})
const emit = defineEmits<{ commit: [text: string | null] }>()
const { locale } = useXitekitI18n()

const focused = ref(false)
const shown = ref<number | null>(props.value)
watch(
  () => props.value,
  (next) => {
    if (!focused.value) {
      shown.value = next
    }
  },
)
const formatOptions = computed(() => ({
  minimumFractionDigits: Math.min(props.minFraction, props.maxFraction),
  maximumFractionDigits: props.maxFraction,
}))

function input(event: Event): HTMLInputElement | undefined {
  return event.target instanceof HTMLInputElement ? event.target : undefined
}

function onBeforeInput(event: Event): void {
  const element = input(event)
  const data = (event as InputEvent).data ?? ''
  if (!element || !(event as InputEvent).inputType?.startsWith('insert')) {
    return
  }
  const next = element.value.slice(0, element.selectionStart ?? element.value.length) + data + element.value.slice(element.selectionEnd ?? element.value.length)
  if (typedFractionDigits(next, locale.value) > props.maxFraction) {
    event.preventDefault()
  }
}

function onInput(event: Event): void {
  const element = input(event)
  if (!element || props.lazy) {
    return
  }
  if (element.value.trim() === '') {
    emit('commit', null)
    return
  }
  const text = localeNumberText(element.value, locale.value)
  if (text !== undefined) {
    emit('commit', text)
  }
}

// The input settled (left, Enter, a stepper): keep the typed digits when they mean the same number.
function onUpdate(next: number | null | undefined, element: HTMLInputElement | null | undefined): void {
  shown.value = next ?? null
  emit('commit', exactNumberText(next, element?.value ?? '', locale.value))
}

const field = ref<{ inputRef?: HTMLInputElement | null } | null>(null)
</script>

<template>
  <UInputNumber
    :id="id"
    ref="field"
    :model-value="shown"
    :name="name"
    :locale="locale"
    :format-options="formatOptions"
    :step="step"
    :step-snapping="false"
    :increment="steppers"
    :decrement="steppers"
    orientation="vertical"
    :placeholder="placeholder"
    :disabled="disabled"
    :readonly="readonly"
    :required="required"
    :aria-invalid="invalid || undefined"
    :ui="{ base: 'tabular-nums' }"
    class="w-full"
    @update:model-value="onUpdate($event, field?.inputRef)"
    @beforeinput="onBeforeInput"
    @input="onInput"
    @focus="focused = true"
    @blur="focused = false"
  />
</template>
