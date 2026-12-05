<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import { computed, ref } from 'vue'
import { useXitekitI18n } from '../../context'
import type { Field } from '../../spec'
import { fieldAttrs } from '../../security/attrs'
import { numberInputValue } from '../model'
import { isMasked } from '../../security/masked'
import FieldShell from '../FieldShell.vue'
import { confirmationName, hasConfirmation, inputAutocomplete, isPasswordField } from '../model'
import type { FieldComponentEmits, FieldComponentProps } from '../types'

type TextFieldSpec = Extract<Field, { type: 'text' }>

const props = defineProps<FieldComponentProps<TextFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()
const { t } = useXitekitI18n()

// `currentPassword: true` is a password input whatever `inputType` says.
const isPassword = computed(() => isPasswordField(props.field))
const inputType = computed(() => (isPassword.value ? 'password' : (props.field.inputType ?? 'text')))
const autocomplete = computed(() => inputAutocomplete(props.field))
const revealed = ref(false)
const readonly = computed(() => props.field.readonly === true || isMasked(props.field.masked))

// Server attrs: only allowlisted plain input attributes (`fieldAttrs`), never
// a UInput prop, none on a masked field. Bound before the explicit
// bindings, which therefore win.
const extraAttrs = computed(() => fieldAttrs(props.field))

function stringValue(value: unknown): string {
  return typeof value === 'number' ? String(value) : typeof value === 'string' ? value : ''
}

// D68: a number input sends a safe integer as a JSON number and anything
// else (a fraction, a huge integer, text the browser let through) as the
// typed string, never through a binary float. Other inputs go as typed
// (never trimmed).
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
    >
      <UInput
        v-bind="extraAttrs"
        :id="`xk-${form.id}-${field.name}`"
        :model-value="stringValue(values[field.name])"
        :name="field.name"
        :type="isPassword && revealed ? 'text' : inputType"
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
        :ui="{ trailing: isPassword ? 'pe-1' : undefined }"
        class="w-full"
        @update:model-value="onInput(field.name, $event)"
      >
        <template
          v-if="field.prepend"
          #leading
        >
          <span class="text-sm text-muted">{{ field.prepend }}</span>
        </template>
        <template
          v-if="isPassword || field.append"
          #trailing
        >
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
            v-else
            class="text-sm text-muted"
          >{{ field.append }}</span>
        </template>
      </UInput>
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
        :type="isPassword && revealed ? 'text' : inputType"
        :autocomplete="autocomplete"
        :required="field.required"
        :disabled="field.disabled"
        :readonly="readonly || undefined"
        :aria-invalid="invalid || undefined"
        class="w-full"
        @update:model-value="onInput(confirmationName(field.name), $event)"
      />
    </FieldShell>
  </template>
</template>
