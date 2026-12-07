<script setup lang="ts">
import UBadge from '@nuxt/ui/components/Badge.vue'
import UFieldGroup from '@nuxt/ui/components/FieldGroup.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelectMenu from '@nuxt/ui/components/SelectMenu.vue'
import { computed, ref, watch } from 'vue'
import { useXitekitI18n } from '../../context'
import { fieldAttrs } from '../../security/attrs'
import { isMasked } from '../../security/masked'
import type { Field } from '../../spec'
import FieldShell from '../FieldShell.vue'
import NumberInput from '../NumberInput.vue'
import { useShownNumber } from '../numberInput'
import { amountBound, currencyScale, isCurrency, isPartialAmount, maxScale, normalizeAmount, readMoney } from '../money'
import type { FieldComponentEmits, FieldComponentProps } from '../types'

/**
 * `type: "money"` (`field.schema.json#/$defs/money`, §8.13): an amount input
 * and, with `currencies`, a currency picker (else `currency` is fixed and
 * shown next to the amount). The value is `{amount, currency}` with `amount`
 * a plain decimal string at the canonical scale (`money.ts`), or `null`
 * when the input is empty. The input refuses what cannot become an amount
 * (letters, a second separator, more decimals than `precision` or the
 * currency allows), so nothing invalid is sent and nothing is rounded.
 * `lazy` sends the value when the input is left instead of on each
 * keystroke. An amount outside `min` / `max`, or off `step`, gets an
 * announced hint (still sent: the server decides). A field
 * without any currency it could send is disabled. A masked field shows its
 * mask, readonly.
 */
type MoneyFieldSpec = Extract<Field, { type: 'money' }>

const props = defineProps<FieldComponentProps<MoneyFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()
const { t, locale } = useXitekitI18n()

const masked = computed(() => isMasked(props.field.masked))
const extraAttrs = computed(() => fieldAttrs(props.field))
const value = computed(() => readMoney(props.values[props.field.name]))

/** Currencies the user may pick: `currencies`, else the fixed `currency`. */
const choices = computed<string[]>(() => {
  const list = Array.isArray(props.field.currencies) ? props.field.currencies.filter(isCurrency) : []
  if (list.length > 0) {
    return [...new Set(list)]
  }
  return isCurrency(props.field.currency) ? [props.field.currency] : []
})
const picked = ref<string>()
const currency = computed(() => {
  if (picked.value !== undefined && choices.value.includes(picked.value)) {
    return picked.value
  }
  const current = value.value?.currency
  if (current !== undefined && choices.value.includes(current)) {
    return current
  }
  return choices.value[0]
})
const scale = computed(() => (currency.value === undefined ? 0 : maxScale(currency.value, props.field.precision)))
const canonical = computed(() => (currency.value === undefined ? 0 : currencyScale(currency.value)))
const unusable = computed(() => currency.value === undefined)

const text = ref('')
watch(
  value,
  (next) => {
    // The server's (or our own) value replaces the text unless it already means the same.
    if (next === undefined) {
      if (props.values[props.field.name] === null || props.values[props.field.name] === undefined) {
        text.value = ''
      }
      return
    }
    if (normalizeAmount(text.value, canonical.value, scale.value) !== next.amount) {
      text.value = next.amount
    }
  },
  { immediate: true },
)

// The amount as typed, checked against the bounds (the value may lag with `lazy`).
const bound = computed(() => {
  if (props.field.readonly === true || props.field.disabled === true || unusable.value) {
    return undefined
  }
  const amount = normalizeAmount(text.value, canonical.value, scale.value)
  return typeof amount === 'string' ? amountBound(amount, props.field) : undefined
})
const boundHint = computed(() => {
  switch (bound.value) {
    case 'min':
      return t('ui.money.min', { min: String(props.field.min) })
    case 'max':
      return t('ui.money.max', { max: String(props.field.max) })
    case 'step':
      return t('ui.money.step', { step: String(props.field.step) })
    default:
      return undefined
  }
})

const maskText = computed(() => {
  const raw = props.values[props.field.name]
  return typeof raw === 'string' ? raw : ''
})

function currencySymbol(code: string): string | undefined {
  try {
    const symbol = new Intl.NumberFormat(locale.value, { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' })
      .formatToParts(0)
      .find((part) => part.type === 'currency')?.value
    return symbol && symbol !== code ? symbol : undefined
  } catch {
    // An unknown code has no symbol.
    return undefined
  }
}

const currencyItems = computed(() =>
  choices.value.map((code) => {
    const symbol = currencySymbol(code)
    return { label: symbol ? `${code} (${symbol})` : code, symbol, value: code }
  }),
)
const fixedCurrency = computed(() => {
  const code = currency.value
  if (code === undefined) {
    return undefined
  }
  const symbol = currencySymbol(code)
  return symbol ? `${symbol} ${code}` : code
})

// The amount in Nuxt UI's number input when the float spells it back exactly
// (amounts up to about 15 digits); a longer one stays a decimal text input.
const shownAmount = useShownNumber(
  () => (value.value === undefined ? null : value.value.amount),
  () => scale.value,
  () => `xk-${props.form.id}-${props.field.name}`,
)

function onAmount(next: string | null): void {
  text.value = next ?? ''
  commit()
}

function commit(): void {
  if (currency.value === undefined) {
    return
  }
  const amount = normalizeAmount(text.value, canonical.value, scale.value)
  if (amount === undefined) {
    return
  }
  emit('update', props.field.name, amount === null ? null : { amount, currency: currency.value })
}

function onInput(next: unknown): void {
  const raw = typeof next === 'string' ? next : String(next ?? '')
  if (!isPartialAmount(raw.trim(), scale.value)) {
    // Refused: the input goes back to the last accepted text.
    const input = document.getElementById(`xk-${props.form.id}-${props.field.name}`)
    if (input instanceof HTMLInputElement) {
      input.value = text.value
    }
    return
  }
  text.value = raw
  if (props.field.lazy !== true) {
    commit()
  }
}

function onCurrency(next: unknown): void {
  if (typeof next !== 'string' || !choices.value.includes(next)) {
    return
  }
  picked.value = next
  const decimals = text.value.split(/[.,]/)[1]
  if (decimals !== undefined && decimals.length > scale.value) {
    // The new currency allows fewer decimals: the amount waits for the user.
    return
  }
  commit()
}
</script>

<template>
  <FieldShell
    v-slot="{ invalid }"
    :field="field"
    :label="label"
    :errors="errors"
    :error-keys="[field.name, `${field.name}.amount`, `${field.name}.currency`]"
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
    <UFieldGroup
      v-else-if="shownAmount !== undefined"
      class="w-full"
      :data-xk-money="field.name"
      :data-xk-currency="currency"
    >
      <UBadge
        v-if="field.prepend"
        color="neutral"
        variant="outline"
        size="lg"
        :label="field.prepend"
      />
      <NumberInput
        v-bind="extraAttrs"
        :id="`xk-${form.id}-${field.name}`"
        :aria-label="label ? `${label}: ${t('ui.money.amount')}` : t('ui.money.amount')"
        :value="shownAmount"
        :min-fraction="canonical"
        :max-fraction="scale"
        :lazy="field.lazy === true"
        :placeholder="field.placeholder ?? undefined"
        :disabled="field.disabled || unusable"
        :readonly="field.readonly || undefined"
        :required="field.required"
        :invalid="invalid"
        class="min-w-0 flex-1"
        data-xk="money-amount"
        @commit="onAmount"
      />
      <USelectMenu
        v-if="choices.length > 1"
        :model-value="currency"
        :items="currencyItems"
        value-key="value"
        label-key="label"
        :search-input="false"
        :name="`${field.name}[currency]`"
        :disabled="field.disabled || field.readonly"
        :aria-label="`${label}: ${t('ui.money.currency')}`"
        class="w-28 shrink-0 sm:w-36"
        data-xk="money-currency"
        @update:model-value="onCurrency"
      >
        <template #default>
          <span class="truncate">{{ fixedCurrency }}</span>
        </template>
      </USelectMenu>
      <UBadge
        v-else-if="field.append || fixedCurrency"
        color="neutral"
        variant="outline"
        size="lg"
        :label="field.append ?? fixedCurrency"
        data-xk="money-fixed-currency"
      />
    </UFieldGroup>
    <div
      v-else
      class="flex w-full items-center gap-2"
      :data-xk-money="field.name"
      :data-xk-currency="currency"
    >
      <UInput
        v-bind="extraAttrs"
        :id="`xk-${form.id}-${field.name}`"
        :aria-label="label ? `${label}: ${t('ui.money.amount')}` : t('ui.money.amount')"
        :model-value="text"
        :name="`${field.name}[amount]`"
        type="text"
        inputmode="decimal"
        autocomplete="off"
        :placeholder="field.placeholder ?? undefined"
        :disabled="field.disabled || unusable"
        :readonly="field.readonly || undefined"
        :required="field.required"
        :aria-invalid="invalid || undefined"
        class="min-w-0 flex-1"
        @update:model-value="onInput"
        @change="commit"
        @blur="commit"
      >
        <template
          v-if="field.prepend"
          #leading
        >
          <span class="text-sm text-muted">{{ field.prepend }}</span>
        </template>
        <template
          v-if="choices.length === 1 || field.append"
          #trailing
        >
          <span class="text-sm text-muted">{{ field.append ?? currency }}</span>
        </template>
      </UInput>
      <USelectMenu
        v-if="choices.length > 1"
        :model-value="currency"
        :items="currencyItems"
        value-key="value"
        label-key="label"
        :search-input="false"
        :name="`${field.name}[currency]`"
        :disabled="field.disabled || field.readonly"
        :aria-label="`${label}: ${t('ui.money.currency')}`"
        class="w-32"
        data-xk="money-currency"
        @update:model-value="onCurrency"
      />
    </div>
    <!-- Nuxt UI's form field owns the input's aria-invalid / aria-describedby: the hint is announced instead, from a live region that is always there. -->
    <p
      v-if="!masked"
      role="status"
      :class="boundHint ? 'mt-1 text-sm text-warning' : 'sr-only'"
      data-xk="money-bound"
    >
      {{ boundHint }}
    </p>
  </FieldShell>
</template>
