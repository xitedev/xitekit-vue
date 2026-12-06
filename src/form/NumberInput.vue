<script setup lang="ts">
import UInputNumber from '@nuxt/ui/components/InputNumber.vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useXitekitI18n } from '../context'
import { exactNumberText, localeNumberText, numberSymbols, typedFractionDigits } from './numberInput'

/**
 * Nuxt UI's number input (locale grouping and decimal symbol, optional
 * steppers, arrow keys) with an exact value path: `commit` gets the canonical
 * decimal text of what was typed (`numberInput.ts`), on each keystroke and
 * when the input is left (only then with `lazy`), or `null` when it is
 * emptied (or holds no number yet). Keystrokes that would type more than
 * `maxFraction` decimals are refused; `.` and `,` both type the locale's
 * decimal symbol (grouping is shown, never typed). The wheel never changes
 * the value; without steppers neither do the arrow keys. The shown value
 * follows `value` only while the user is not typing in it.
 */
const props = withDefaults(defineProps<{
  id: string
  value: number | null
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
  minFraction: 0,
  maxFraction: 10,
  step: undefined,
  steppers: false,
  placeholder: undefined,
})
defineOptions({ inheritAttrs: false })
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
  if (!element || (event as InputEvent).isComposing || !(event as InputEvent).inputType?.startsWith('insert')) {
    return
  }
  const { decimal } = numberSymbols(locale.value)
  if ((data === '.' || data === ',') && data !== decimal) {
    // Either separator types the decimal symbol, once, where decimals are allowed.
    event.preventDefault()
    if (props.maxFraction > 0 && !element.value.includes(decimal)) {
      element.setRangeText(decimal, element.selectionStart ?? element.value.length, element.selectionEnd ?? element.value.length, 'end')
      element.dispatchEvent(new Event('input', { bubbles: true }))
    }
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
  // Text that is no number yet (`-`, a lone separator) holds no value.
  emit('commit', localeNumberText(element.value, locale.value) ?? null)
}

const STEP_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'])

// Without steppers (money) the keys keep their text meaning: the field's own
// stepping handler on the input never sees them.
function onKeydownCapture(event: KeyboardEvent): void {
  if (!props.steppers && STEP_KEYS.has(event.key)) {
    event.stopPropagation()
  }
}

function onBlur(): void {
  focused.value = false
  // After the input settled: show what the form holds now (it may have changed while focused).
  void nextTick(() => {
    shown.value = props.value
  })
}

// The input settled (left, Enter, a stepper): keep the typed digits when they mean the same number.
function onUpdate(next: number | null | undefined, element: HTMLInputElement | null | undefined): void {
  shown.value = next ?? null
  emit('commit', exactNumberText(next, element?.value ?? '', locale.value))
}

const field = ref<{ inputRef?: HTMLInputElement | null; $el?: Element } | null>(null)

function onKeydown(event: Event): void {
  if (event instanceof KeyboardEvent) {
    onKeydownCapture(event)
  }
}

// A capturing listener on the field's root runs before the input's own
// stepping handler (a wrapper element would break the input group's corners).
onMounted(() => field.value?.$el?.addEventListener('keydown', onKeydown, true))
onBeforeUnmount(() => field.value?.$el?.removeEventListener('keydown', onKeydown, true))
</script>

<template>
  <UInputNumber
    v-bind="$attrs"
    :id="id"
    ref="field"
    :model-value="shown"
    :locale="locale"
    :format-options="formatOptions"
    :step="step"
    :step-snapping="false"
    disable-wheel-change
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
    @blur="onBlur"
  />
</template>
