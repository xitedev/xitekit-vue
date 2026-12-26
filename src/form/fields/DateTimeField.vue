<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import { computed, reactive, watch } from 'vue'
import { useXitekitI18n } from '../../context'
import { DATE_LETTERS, TIME_LETTERS, formatPattern } from '../../dashboard/pattern'
import { dateLocale, dateOptions, datetimeView, formatInstant, zoneShortName } from '../../datetime'
import { fieldAttrs } from '../../security/attrs'
import { isMasked } from '../../security/masked'
import type { Field } from '../../spec'
import FieldShell from '../FieldShell.vue'
import { fromInput, isDate, isInstant, rangeParts, toInput } from '../temporal'
import type { FieldComponentEmits, FieldComponentProps } from '../types'

/**
 * `type: "datetime"` (`field.schema.json#/$defs/datetime`): a native date
 * input (`YYYY-MM-DD` on the wire), or with `time: true` a
 * `datetime-local` input in `xk.datetime.timeZone` (D88), else the
 * browser's time zone, sent as a canonical UTC instant (`temporal.ts`);
 * whenever the server sends a zone, the input names the zone it uses. `mode: "range"` edits `{from, to}` with two
 * inputs. `min` / `max` (dates) bound the inputs; `allowClear` adds a clear
 * button (the value becomes `null`). A native input always shows the
 * browser's own locale format, so the CLDR display patterns `format` (the
 * date) and `timeFormat` (the time of day) are applied to a line under the
 * input that shows the current value (`dashboard/pattern.ts`, in the
 * display locale; `format` alone may hold both halves; a half without a
 * pattern uses the locale's medium date or short time; an unsupported
 * pattern in either half hides the whole line, as does text that does not
 * parse). Text that does not parse is not sent: the last valid value stays
 * and the input says it is invalid. A masked field shows its mask,
 * readonly.
 */
type DateTimeFieldSpec = Extract<Field, { type: 'datetime' }>

const props = defineProps<FieldComponentProps<DateTimeFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()
const { t, locale } = useXitekitI18n()

const withTime = computed(() => props.field.time === true)
const range = computed(() => props.field.mode === 'range')
const masked = computed(() => isMasked(props.field.masked))
const locked = computed(() => props.field.disabled === true || props.field.readonly === true)
const extraAttrs = computed(() => fieldAttrs(props.field))
const inputType = computed(() => (withTime.value ? 'datetime-local' : 'date'))
const bound = (value: unknown, end = false): string | undefined => (isDate(value) ? (withTime.value ? `${value}T${end ? '23:59:59' : '00:00'}` : value) : undefined)

/** Text in each input that did not parse (kept on screen, not sent). */
const invalidText = reactive<{ single?: string; from?: string; to?: string }>({})
watch(
  () => props.values[props.field.name],
  () => {
    delete invalidText.single
    delete invalidText.from
    delete invalidText.to
  },
)

const view = computed(() => datetimeView())
/** D88: the zone wall times are edited in (absent: the browser's). */
const zone = computed(() => (withTime.value ? view.value.timeZone : undefined))
/**
 * The zone's short name at the edited value (else now), shown whenever the
 * server sent a zone (its own, or the browser's when it could not be resolved).
 */
function zoneNameAt(value: unknown): string | undefined {
  if (!withTime.value || !view.value.zoneSent) {
    return undefined
  }
  return zoneShortName(zone.value, locale.value, isInstant(value) ? new Date(value) : new Date())
}
const zoneName = computed(() => zoneNameAt(range.value ? (parts.value.from ?? parts.value.to) : props.values[props.field.name]))

const single = computed(() => invalidText.single ?? toInput(props.values[props.field.name], withTime.value, zone.value))
const parts = computed(() => rangeParts(props.values[props.field.name]))
const from = computed(() => invalidText.from ?? toInput(parts.value.from, withTime.value, zone.value))
const to = computed(() => invalidText.to ?? toInput(parts.value.to, withTime.value, zone.value))
const maskText = computed(() => {
  const value = props.values[props.field.name]
  return typeof value === 'string' ? value : ''
})

// D88/D252: with a server zone, hour cycle, formatting locale or numeric style the line also shows the value as the app formats it (a native input follows the browser).
const hasPattern = computed(
  () =>
    typeof props.field.format === 'string' ||
    view.value.locale !== undefined ||
    view.value.dateStyle === 'numeric' ||
    (withTime.value && (typeof props.field.timeFormat === 'string' || view.value.zoneSent || view.value.hourCycle !== undefined)),
)
/** D252: the locale dates are formatted in. */
const formatLocale = computed(() => dateLocale(locale.value, view.value))

/** One stored value by the field's patterns, or `undefined` (no value, or a pattern that cannot be applied). */
function display(value: unknown): string | undefined {
  if (typeof value !== 'string' || value === '') {
    return undefined
  }
  if (!withTime.value) {
    if (!isDate(value)) {
      return undefined
    }
    const day = new Date(`${value}T00:00:00Z`)
    return typeof props.field.format === 'string' ? formatPattern(day, props.field.format, formatLocale.value, 'UTC', DATE_LETTERS) : formatInstant(day, false, formatLocale.value, 'UTC', view.value)
  }
  if (!isInstant(value)) {
    return undefined
  }
  const date = new Date(value)
  // One pattern for both halves (`dd.MM.yyyy HH:mm`), as in table cells.
  if (typeof props.field.format === 'string' && typeof props.field.timeFormat !== 'string' && /[Hhmsa]/.test(props.field.format.replace(/'(?:[^']|'')*'/g, ''))) {
    return formatPattern(date, props.field.format, formatLocale.value, zone.value)
  }
  const timeZone = zone.value
  const hourCycle = view.value.hourCycle
  const day = typeof props.field.format === 'string' ? formatPattern(date, props.field.format, formatLocale.value, timeZone, DATE_LETTERS) : safeFormat({ ...dateOptions(view.value), timeZone }, date)
  const time =
    typeof props.field.timeFormat === 'string'
      ? formatPattern(date, props.field.timeFormat, formatLocale.value, timeZone, TIME_LETTERS)
      : safeFormat({ timeStyle: 'short', timeZone, ...(hourCycle ? { hourCycle } : {}) }, date)
  // D252: the numeric style joins the time with `, `, as cells do.
  const joint = view.value.dateStyle === 'numeric' && typeof props.field.format !== 'string' ? ', ' : ' '
  return day === undefined || time === undefined ? undefined : `${day}${joint}${time}`
}

function safeFormat(options: Intl.DateTimeFormatOptions, date: Date): string {
  try {
    return new Intl.DateTimeFormat(formatLocale.value, { ...options, calendar: 'gregory', numberingSystem: 'latn' }).format(date)
  } catch {
    return new Intl.DateTimeFormat('en', { ...options, calendar: 'gregory' }).format(date)
  }
}

const formatted = computed(() => {
  if (!hasPattern.value || masked.value) {
    return undefined
  }
  // Text that did not parse is on screen: the line must not claim another value.
  if (!range.value) {
    return invalidText.single !== undefined ? undefined : display(props.values[props.field.name])
  }
  const start = invalidText.from !== undefined ? undefined : display(parts.value.from)
  const end = invalidText.to !== undefined ? undefined : display(parts.value.to)
  return start === undefined && end === undefined ? undefined : `${start ?? '…'} – ${end ?? '…'}`
})

const hasValue = computed(() => {
  const value = props.values[props.field.name]
  return range.value ? parts.value.from != null || parts.value.to != null : value !== null && value !== undefined && value !== ''
})
const clearable = computed(() => props.field.allowClear === true && !locked.value && hasValue.value)

function onSingle(text: unknown): void {
  const value = fromInput(text, withTime.value, zone.value)
  if (value === undefined) {
    invalidText.single = String(text)
    return
  }
  emit('update', props.field.name, value)
}

function onRange(side: 'from' | 'to', text: unknown): void {
  const value = fromInput(text, withTime.value, zone.value)
  if (value === undefined) {
    invalidText[side] = String(text)
    return
  }
  const next: Record<string, unknown> = {}
  const other = side === 'from' ? 'to' : 'from'
  // The side the user did not change keeps its original value (an ambiguous wall time would read back as the earlier instant).
  const original = parts.value[other]
  const otherValue = invalidText[other] === undefined && (withTime.value ? isInstant(original) : isDate(original)) ? original : fromInput(other === 'from' ? from.value : to.value, withTime.value, zone.value)
  if (value !== null) {
    next[side] = value
  }
  if (otherValue !== null && otherValue !== undefined) {
    next[other] = otherValue
  }
  emit('update', props.field.name, Object.keys(next).length === 0 ? null : next)
}

function onClear(): void {
  emit('update', props.field.name, null)
}
</script>

<template>
  <FieldShell
    v-slot="{ invalid }"
    :field="field"
    :label="label"
    :errors="errors"
    :error-keys="range ? [field.name, `${field.name}.from`, `${field.name}.to`] : undefined"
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
    <div
      v-else
      class="flex w-full flex-wrap items-center gap-2"
      :data-xk-datetime="field.name"
    >
      <template v-if="range">
        <UInput
          v-bind="extraAttrs"
          :id="`xk-${form.id}-${field.name}`"
          :model-value="from"
          :name="`${field.name}[from]`"
          :type="inputType"
          :min="bound(field.min)"
          :max="bound(field.max, true)"
          :disabled="field.disabled"
          :readonly="field.readonly || undefined"
          :required="field.required"
          :aria-label="`${label}: ${t('ui.filter.from')}`"
          :aria-invalid="invalid || invalidText.from !== undefined || undefined"
          class="min-w-40 flex-1"
          data-xk-range="from"
          @update:model-value="onRange('from', $event)"
        />
        <UInput
          :model-value="to"
          :name="`${field.name}[to]`"
          :type="inputType"
          :min="bound(field.min)"
          :max="bound(field.max, true)"
          :disabled="field.disabled"
          :readonly="field.readonly || undefined"
          :aria-label="`${label}: ${t('ui.filter.to')}`"
          :aria-invalid="invalid || invalidText.to !== undefined || undefined"
          class="min-w-40 flex-1"
          data-xk-range="to"
          @update:model-value="onRange('to', $event)"
        />
      </template>
      <UInput
        v-else
        v-bind="extraAttrs"
        :id="`xk-${form.id}-${field.name}`"
        :model-value="single"
        :name="field.name"
        :type="inputType"
        :min="bound(field.min)"
        :max="bound(field.max, true)"
        :step="withTime ? 1 : undefined"
        :placeholder="field.placeholder ?? undefined"
        :disabled="field.disabled"
        :readonly="field.readonly || undefined"
        :required="field.required"
        :aria-invalid="invalid || invalidText.single !== undefined || undefined"
        class="min-w-0 flex-1"
        :ui="clearable ? { trailing: 'pe-1' } : undefined"
        @update:model-value="onSingle"
      >
        <template
          v-if="clearable"
          #trailing
        >
          <UButton
            icon="i-lucide-x"
            color="neutral"
            variant="link"
            size="sm"
            :aria-label="t('ui.action.clear')"
            data-xk="datetime-clear"
            @click="onClear"
          />
        </template>
      </UInput>
      <span
        v-if="zoneName"
        class="shrink-0 text-xs text-muted"
        data-xk="datetime-zone"
      >{{ zoneName }}</span>
      <UButton
        v-if="clearable && range"
        icon="i-lucide-x"
        color="neutral"
        variant="ghost"
        size="sm"
        :aria-label="t('ui.action.clear')"
        data-xk="datetime-clear"
        @click="onClear"
      />
      <p
        v-if="formatted !== undefined"
        class="basis-full text-xs text-muted"
        data-xk="datetime-formatted"
      >
        {{ formatted }}
      </p>
    </div>
  </FieldShell>
</template>
