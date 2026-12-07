<script setup lang="ts">
import UBadge from '@nuxt/ui/components/Badge.vue'
import UFieldGroup from '@nuxt/ui/components/FieldGroup.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelectMenu from '@nuxt/ui/components/SelectMenu.vue'
import { computed, ref, watch } from 'vue'
import { useXitekitI18n } from '../../context'
import { fieldAttrs } from '../../security/attrs'
import { isMasked } from '../../security/masked'
import type { Field } from '../../spec'
import FieldShell from '../FieldShell.vue'
import { callingCode, isRegion, localNumber, parsePhone, readPhone } from '../phone'
import type { FieldComponentEmits, FieldComponentProps } from '../types'

/**
 * `type: "phone"` (`field.schema.json#/$defs/phone`, §8.13, Q11): one input
 * for the number and, with `countries`, a picker of the default region for
 * national input (else the field's `country` is the default). What is typed
 * is parsed with libphonenumber metadata (`phone.ts`): a valid number sends
 * `{number, country}` with the region of the number itself; empty input
 * sends `null`; text that is not a valid phone number (or a non-geographic
 * one on a field without `nonGeographic`, D114) sends `null` too and the
 * field says so (`ui.phone.invalid`), so an old number is never kept behind
 * new text. A non-geographic number shows in full international form; the
 * picker keeps naming the default region for national input. The region picker (or the fixed
 * region's calling code) and the number are one input group; the number is
 * shown without the calling code the group already shows (`localNumber`),
 * and a valid number gets a check mark. A masked field shows its mask,
 * readonly.
 */
type PhoneFieldSpec = Extract<Field, { type: 'phone' }>

const props = defineProps<FieldComponentProps<PhoneFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()
const { t, locale } = useXitekitI18n()

const masked = computed(() => isMasked(props.field.masked))
const extraAttrs = computed(() => fieldAttrs(props.field))
// A phone account needs a number with a region (D114 item 3), whatever an auth or profile form says.
const accountForm = computed(() => typeof props.form.preset === 'string' && /^(auth|profile)\./.test(props.form.preset))
const phoneOptions = computed(() => ({ nonGeographic: props.field.nonGeographic === true && !accountForm.value }))
const value = computed(() => readPhone(props.values[props.field.name], phoneOptions.value))

const regions = computed<string[]>(() => (Array.isArray(props.field.countries) ? [...new Set(props.field.countries.filter(isRegion))] : []))
const picked = ref<string>()
const region = computed(() => {
  if (picked.value !== undefined) {
    return picked.value
  }
  const own = value.value?.country
  if (typeof own === 'string' && regions.value.includes(own)) {
    return own
  }
  if (isRegion(props.field.country)) {
    return props.field.country
  }
  return regions.value[0]
})

const text = ref('')
const invalid = ref(false)
/** The invalid hint waits until the input is left, so typing is not interrupted. */
const left = ref(false)
watch(
  value,
  (next) => {
    if (next === undefined) {
      const raw = props.values[props.field.name]
      // A `country: null` value the field no longer accepts (the option dropped by a resolve patch) is not shown.
      const refused = typeof raw === 'object' && raw !== null && (raw as Record<string, unknown>).country === null
      if (raw === null || raw === undefined || refused) {
        if (!invalid.value) {
          text.value = ''
        }
      }
      return
    }
    const parsed = parsePhone(text.value, region.value, phoneOptions.value)
    if (!parsed.ok || parsed.value.number !== next.number) {
      // A new number from outside: its own region wins over an earlier pick.
      picked.value = undefined
      text.value = localNumber(next.number, region.value, phoneOptions.value)
    }
    invalid.value = false
  },
  { immediate: true },
)

const valid = computed(() => props.field.disabled !== true && props.field.readonly !== true && text.value.trim() !== '' && parsePhone(text.value, region.value, phoneOptions.value).ok)
// A number of another calling code is shown in full, so the fixed prefix would mislead.
const prefix = computed(() => (regions.value.length > 1 || region.value === undefined || text.value.trim().startsWith('+') ? undefined : callingCode(region.value)))

// Once the input is left, a valid number moves the picker to its own region
// (when offered) and drops the calling code the group shows.
function onLeave(): void {
  left.value = true
  const parsed = parsePhone(text.value, region.value, phoneOptions.value)
  if (!parsed.ok) {
    return
  }
  const own = parsed.value.country
  if (own !== null && regions.value.includes(own) && own !== region.value) {
    picked.value = own
  }
  text.value = localNumber(parsed.value.number, region.value, phoneOptions.value)
}

const maskText = computed(() => {
  const raw = props.values[props.field.name]
  return typeof raw === 'string' ? raw : ''
})

const regionItems = computed(() => {
  let names: Intl.DisplayNames | undefined
  try {
    names = new Intl.DisplayNames([locale.value], { type: 'region' })
  } catch {
    names = undefined
  }
  return regions.value.map((code) => ({ value: code, label: `${names?.of(code) ?? code} (${callingCode(code) ?? ''})` }))
})

// The trigger's name carries the chosen country, as its visible text does (WCAG 2.5.3).
const regionName = computed(() => regionItems.value.find((item) => item.value === region.value)?.label ?? region.value)

function commit(): void {
  if (text.value.trim() === '') {
    invalid.value = false
    emit('update', props.field.name, null)
    return
  }
  const parsed = parsePhone(text.value, region.value, phoneOptions.value)
  invalid.value = !parsed.ok
  emit('update', props.field.name, parsed.ok ? parsed.value : null)
}

function onInput(next: unknown): void {
  left.value = false
  text.value = typeof next === 'string' ? next : String(next ?? '')
  commit()
}

function onRegion(next: unknown): void {
  if (typeof next === 'string' && regions.value.includes(next)) {
    picked.value = next
    if (text.value.trim() !== '') {
      commit()
    }
  }
}
</script>

<template>
  <FieldShell
    v-slot="{ invalid: serverInvalid }"
    :field="field"
    :label="label"
    :errors="errors"
    :error-keys="[field.name, `${field.name}.number`, `${field.name}.country`]"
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
      class="w-full"
    >
      <UFieldGroup
        class="w-full"
        :data-xk-phone="field.name"
        :data-xk-region="region"
      >
        <USelectMenu
          v-if="regions.length > 1"
          :model-value="region"
          :items="regionItems"
          value-key="value"
          label-key="label"
          :search-input="{ placeholder: t('ui.phone.search_country') }"
          :disabled="field.disabled || field.readonly"
          :aria-label="`${label}: ${t('ui.phone.country')}, ${regionName}`"
          class="w-[7.5rem] shrink-0 sm:w-56"
          data-xk="phone-country"
          @update:model-value="onRegion"
        >
          <!-- On phones the trigger shows the region and calling code only; the list keeps the full names. -->
          <template #default="{ item }">
            <span
              class="truncate sm:hidden"
              aria-hidden="true"
            >{{ region }} {{ callingCode(region) }}</span>
            <span class="hidden truncate sm:inline">{{ (item as { label?: string } | undefined)?.label ?? region }}</span>
          </template>
        </USelectMenu>
        <UBadge
          v-else-if="prefix"
          color="neutral"
          variant="outline"
          size="lg"
          :label="prefix"
          data-xk="phone-prefix"
        />
        <UInput
          v-bind="extraAttrs"
          :id="`xk-${form.id}-${field.name}`"
          :aria-label="label ? `${label}: ${t('ui.phone.number')}` : t('ui.phone.number')"
          :model-value="text"
          :name="`${field.name}[number]`"
          type="tel"
          inputmode="tel"
          :autocomplete="(regions.length > 1 && !text.trim().startsWith('+')) || prefix ? 'tel-national' : 'tel'"
          :placeholder="field.placeholder ?? undefined"
          :disabled="field.disabled"
          :readonly="field.readonly || undefined"
          :required="field.required"
          :aria-invalid="serverInvalid || (invalid && left) || undefined"
          class="min-w-0 flex-1"
          @update:model-value="onInput"
          @blur="onLeave"
        >
          <template
            v-if="valid"
            #trailing
          >
            <UIcon
              name="i-lucide-check"
              class="size-4 text-success"
              data-xk="phone-valid"
            />
            <span class="sr-only">{{ t('ui.phone.valid') }}</span>
          </template>
        </UInput>
      </UFieldGroup>
      <p
        v-if="invalid && left"
        class="mt-1 text-sm text-error"
        data-xk="phone-invalid"
      >
        {{ t('ui.phone.invalid') }}
      </p>
    </div>
  </FieldShell>
</template>
