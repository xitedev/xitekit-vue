<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UBadge from '@nuxt/ui/components/Badge.vue'
import UFieldGroup from '@nuxt/ui/components/FieldGroup.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import { computed, inject, onBeforeUnmount, ref, watch } from 'vue'
import { useXitekitI18n } from '../../context'
import type { Field } from '../../spec'
import { fieldAttrs } from '../../security/attrs'
import { numberInputValue } from '../../number'
import { isMasked } from '../../security/masked'
import FieldShell from '../FieldShell.vue'
import NumberInput from '../NumberInput.vue'
import OtpInput from '../OtpInput.vue'
import { useShownNumber } from '../numberInput'
import { FORM_GENERATE, canGenerate } from '../generate'
import { confirmationName, hasConfirmation, inputAutocomplete, isOneTimeCodeInput, isPasswordField } from '../model'
import { REPLAY_PRIVATE, REPLAY_PRIVATE_CLASS } from '../replay'
import type { FieldComponentEmits, FieldComponentProps } from '../types'

type TextFieldSpec = Extract<Field, { type: 'text' }>

const props = defineProps<FieldComponentProps<TextFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()
const { t } = useXitekitI18n()

// `currentPassword: true` is a password input whatever `inputType` says.
const isPassword = computed(() => isPasswordField(props.field))
const inputType = computed(() => (isPassword.value ? 'password' : (props.field.inputType ?? 'text')))
const domType = computed(() => (inputType.value === 'number' ? 'text' : inputType.value))
const inputMode = computed(() => (inputType.value === 'number' ? 'decimal' : undefined))
const autocomplete = computed(() => inputAutocomplete(props.field, props.form.preset))
const revealed = ref(false)
// D76 sign-in challenge: the TOTP code as one box per digit; a full code submits the form.
const otp = computed(() => props.form.preset === 'auth.twofactor' && props.field.name === 'code')
// D109 phone codes (6 to 8 digits, so not one box per digit): one wide input, digits spaced out.
const codeInput = computed(() => !otp.value && isOneTimeCodeInput(props.form, props.field) && inputType.value === 'text')
function submitCode(event: string): void {
  if (event.length > 0) {
    document.getElementById(`xk-${props.form.id}-${props.field.name}`)?.closest('form')?.requestSubmit()
  }
}
const readonly = computed(() => props.field.readonly === true || isMasked(props.field.masked))

// D81: a generate button inside the input; a generated password is shown (reveal on).
const generator = inject(FORM_GENERATE, undefined)
// D256: the field also takes an operator's pass, which has letters and is longer than a mailed code.
const browserCode = computed(() => codeInput.value && props.form.preset === 'auth.browser')
const generates = computed(() => generator !== undefined && !otp.value && !codeInput.value && canGenerate(props.form, props.field))
const generatingNow = computed(() => generator?.busy.value.has(props.field.name) === true)
const now = ref(Date.now())
let waitTimer: ReturnType<typeof setTimeout> | undefined
const waiting = computed(() => (generator?.waitUntil.value[props.field.name] ?? 0) > now.value)
watch(
  () => generator?.waitUntil.value[props.field.name],
  (until) => {
    clearTimeout(waitTimer)
    now.value = Date.now()
    if (until !== undefined && until > now.value) {
      waitTimer = setTimeout(() => (now.value = Date.now()), until - now.value + 10)
    }
  },
)
onBeforeUnmount(() => clearTimeout(waitTimer))
function generate(): void {
  generator?.generate(props.field.name)
}
// Shown only for a value the generator put in, and hidden again once the field is emptied (a save clears passwords).
let revealedByGenerator = false
watch(
  () => generator?.applied.value[props.field.name],
  (count) => {
    if (count !== undefined && isPassword.value) {
      revealed.value = true
      revealedByGenerator = true
    }
  },
)
watch(
  () => props.values[props.field.name],
  (value) => {
    if (revealedByGenerator && (value === '' || value === null || value === undefined)) {
      revealed.value = false
      revealedByGenerator = false
    }
  },
)

// A number the float spells back exactly goes in Nuxt UI's number input;
// anything else (a long integer, a masked value) stays a decimal text input.
const stepNumber = computed(() => {
  const step = Number(props.field.step)
  return Number.isFinite(step) && step > 0 ? step : undefined
})
const stepDecimals = computed(() => {
  const step = props.field.step
  const text = typeof step === 'number' || typeof step === 'string' ? String(step) : ''
  if (/^[0-9]+$/.test(text)) {
    return 0
  }
  return /^[0-9]*\.([0-9]+)$/.exec(text)?.[1]?.length
})

// Not shown as a number: other input types and readonly or masked fields.
const NOT_A_NUMBER = Symbol('not a number')
const numberId = computed(() => `xk-${props.form.id}-${props.field.name}`)
const shownNumber = useShownNumber(
  () => (inputType.value === 'number' && !readonly.value ? props.values[props.field.name] : NOT_A_NUMBER),
  () => stepDecimals.value ?? 10,
  () => numberId.value,
)
function onNumber(text: string | null): void {
  emit('update', props.field.name, text === null ? null : numberInputValue(text))
}

// Server attrs: only allowlisted plain input attributes (`fieldAttrs`), never
// a UInput prop, none on a masked field. Bound before the explicit
// bindings, which therefore win.
const extraAttrs = computed(() => fieldAttrs(props.field))

// Caps Lock is read from key events while a password input has focus; it never leaves the page.
const capsLockIn = ref<string>()
function onCapsLock(name: string, event: KeyboardEvent): void {
  if (!isPassword.value || typeof event.getModifierState !== 'function') {
    return
  }
  capsLockIn.value = event.getModifierState('CapsLock') ? name : undefined
}
function capsLockText(name: string): string {
  return capsLockIn.value === name ? t('ui.password.caps_lock') : ''
}

/** "Characters left" once a text input with `maxLength` is within a fifth of it. */
const charactersLeft = computed(() => {
  const max = props.field.maxLength
  if (typeof max !== 'number' || max <= 0 || readonly.value || otp.value || codeInput.value || isPassword.value || inputType.value === 'number' || inputType.value === 'hidden') {
    return undefined
  }
  // UTF-16 units, as the input's own `maxlength` counts them.
  const left = Math.max(0, max - stringValue(props.values[props.field.name]).length)
  return left <= Math.max(1, Math.floor(max / 5)) ? t('ui.form.characters_left', { count: left }) : undefined
})

function stringValue(value: unknown): string {
  return typeof value === 'number' ? String(value) : typeof value === 'string' ? value : ''
}

// D68: a number input is a text input with a decimal keyboard, so its value
// arrives as typed (UInput would parse `type="number"` into a float). It is
// sent as a safe integer or a canonical decimal string (`numberInputValue`).
// Other inputs go as typed (never trimmed).
function onInput(name: string, value: unknown): void {
  if (inputType.value === 'number' && typeof value === 'string') {
    emit('update', name, numberInputValue(value))
    return
  }
  emit('update', name, value)
}
</script>

<template>
  <template v-if="inputType !== 'hidden'">
    <FieldShell
      v-slot="{ invalid }"
      :field="field"
      :label="label"
      :errors="errors"
      :hint="charactersLeft"
    >
      <OtpInput
        v-if="otp"
        :id="`xk-${form.id}-${field.name}`"
        :model-value="stringValue(values[field.name])"
        :invalid="invalid"
        :disabled="field.disabled"
        @update:model-value="onInput(field.name, $event)"
        @complete="submitCode"
      />
      <UFieldGroup
        v-else-if="shownNumber !== undefined"
        class="w-full"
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
          :value="shownNumber"
          :step="stepNumber"
          :max-fraction="stepDecimals ?? 10"
          steppers
          :placeholder="field.placeholder ?? undefined"
          :required="field.required"
          :disabled="field.disabled"
          :invalid="invalid"
          class="min-w-0 flex-1"
          data-xk="number-input"
          @commit="onNumber"
        />
        <UBadge
          v-if="field.append"
          color="neutral"
          variant="outline"
          size="lg"
          :label="field.append"
        />
      </UFieldGroup>
      <UInput
        v-else
        v-bind="{ ...extraAttrs, ...(codeInput ? REPLAY_PRIVATE : {}) }"
        :id="`xk-${form.id}-${field.name}`"
        :model-value="stringValue(values[field.name])"
        :name="field.name"
        :type="isPassword && revealed ? 'text' : domType"
        :inputmode="inputMode ?? extraAttrs.inputmode ?? (codeInput && !browserCode ? 'numeric' : undefined)"
        :autocomplete="autocomplete"
        :placeholder="field.placeholder ?? undefined"
        :required="field.required"
        :disabled="field.disabled"
        :readonly="readonly || undefined"
        :minlength="field.minLength"
        :maxlength="field.maxLength"
        :min="field.min"
        :max="field.max"
        :step="field.step"
        :aria-invalid="invalid || undefined"
        :size="codeInput ? 'xl' : undefined"
        :autofocus="codeInput && (form.preset === 'auth.otp' || browserCode)"
        :autocapitalize="browserCode ? 'none' : undefined"
        :spellcheck="codeInput ? false : undefined"
        :ui="{
          trailing: isPassword || generates ? 'pe-1' : undefined,
          base: browserCode
            ? 'h-14 text-center font-mono text-xl font-semibold tracking-widest tabular-nums'
            : codeInput ? 'h-14 text-center font-mono text-2xl font-semibold tracking-[0.4em] indent-[0.4em] tabular-nums' : undefined,
        }"
        :data-xk="codeInput ? 'code-input' : undefined"
        :class="['w-full', codeInput ? REPLAY_PRIVATE_CLASS : undefined]"
        @update:model-value="onInput(field.name, $event)"
        @keydown="onCapsLock(field.name, $event)"
        @keyup="onCapsLock(field.name, $event)"
        @blur="capsLockIn = undefined"
      >
        <template
          v-if="field.prepend"
          #leading
        >
          <span class="text-sm text-muted">{{ field.prepend }}</span>
        </template>
        <template
          v-if="isPassword || field.append || generates"
          #trailing
        >
          <UButton
            v-if="generates"
            color="neutral"
            variant="link"
            size="sm"
            icon="i-lucide-wand-sparkles"
            :loading="generatingNow"
            :disabled="waiting || generatingNow"
            :aria-label="t('ui.form.generate')"
            :title="t('ui.form.generate')"
            data-xk="generate"
            @click="generate"
          />
          <UButton
            v-if="isPassword"
            color="neutral"
            variant="link"
            size="sm"
            :icon="revealed ? 'i-lucide-eye-off' : 'i-lucide-eye'"
            :aria-label="revealed ? t('ui.password.hide') : t('ui.password.show')"
            :aria-pressed="revealed"
            @click="revealed = !revealed"
          />
          <span
            v-else-if="field.append"
            class="text-sm text-muted"
          >{{ field.append }}</span>
        </template>
      </UInput>
      <p
        v-if="isPassword"
        :class="['text-xs text-warning', capsLockIn === field.name ? 'mt-1' : '']"
        role="status"
        data-xk="caps-lock"
      >
        {{ capsLockText(field.name) }}
      </p>
    </FieldShell>
    <FieldShell
      v-if="hasConfirmation(field)"
      v-slot="{ invalid }"
      :field="{ ...field, name: confirmationName(field.name), help: undefined }"
      :label="isPassword ? t('ui.password.confirm') : label"
      :errors="errors"
    >
      <UInput
        :id="`xk-${form.id}-${confirmationName(field.name)}`"
        :model-value="stringValue(values[confirmationName(field.name)])"
        :name="confirmationName(field.name)"
        :type="isPassword && revealed ? 'text' : domType"
        :inputmode="inputMode"
        :autocomplete="autocomplete"
        :required="field.required"
        :disabled="field.disabled"
        :readonly="readonly || undefined"
        :aria-invalid="invalid || undefined"
        class="w-full"
        @update:model-value="onInput(confirmationName(field.name), $event)"
        @keydown="onCapsLock(confirmationName(field.name), $event)"
        @keyup="onCapsLock(confirmationName(field.name), $event)"
        @blur="capsLockIn = undefined"
      />
      <p
        v-if="isPassword"
        :class="['text-xs text-warning', capsLockIn === confirmationName(field.name) ? 'mt-1' : '']"
        role="status"
        data-xk="caps-lock"
      >
        {{ capsLockText(confirmationName(field.name)) }}
      </p>
    </FieldShell>
  </template>
</template>
