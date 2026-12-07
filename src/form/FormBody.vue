<script setup lang="ts">
import { MOTION, useMotion } from '../motion'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UForm from '@nuxt/ui/components/Form.vue'
import { computed, nextTick, ref, watch } from 'vue'
import { useXitekit, useXitekitI18n } from '../context'
import { isDevBuild } from '../dev'
import { resolveField } from '../registry'
import { isSafeKey } from '../security/href'
import { isMasked } from '../security/masked'
import { revealedText } from '../table/protocol'
import { useReveal } from '../table/useReveal'
import type { Field, Form, NormalizedErrors } from '../spec'
import { isAuthPreset } from '../spec'
import { isBuiltInField } from './fields/builtin'
import TranslatableField from './fields/TranslatableField.vue'
import UnsupportedField from './fields/UnsupportedField.vue'
import { wizardSteps } from './nested'
import { fieldLabel, isHiddenInput, isRendered, submitLabel, supportsTranslatable, translatableLocales, unlabelledPresetFields, unshownErrorMessages } from './model'
import { waitsForDependencies } from './resolve'
import { ALERT_ICONS, submitIcon } from '../icons/defaults'
import type { FormAlert } from './useSchemaForm'

const props = withDefaults(defineProps<{
  schema: Form
  values: Record<string, unknown>
  errors: NormalizedErrors
  processing: boolean
  alert?: FormAlert
  /** Render the submit button (dialogs put it in their footer instead). */
  actions?: boolean
  /** Seconds before a throttled save may be sent again (D50): the submit button waits. */
  wait?: number
  /** A page form's action bar sticks to the bottom of the viewport, with a Cancel link to `cancelHref`. */
  sticky?: boolean
  cancelHref?: string
  /** Fields kept in the values but not shown (the D76 code / recovery-code toggle). */
  hidden?: readonly string[]
  /** D123: checks a wizard step's fields before moving on; true when one has an error. */
  checkStep?: (names: readonly string[]) => boolean | Promise<boolean>
  /** Counts refused saves: each one opens the first step with an error (D123). */
  refused?: number
}>(), {
  checkStep: undefined,
  refused: 0,
  hidden: () => [],
  alert: undefined,
  cancelHref: undefined,
  wait: 0,
  actions: true,
})

const emit = defineEmits<{
  update: [name: string, value: unknown]
  /** Focus left a field (not moving inside it): its client rules run (D84). */
  blur: [name: string]
  submit: []
}>()

function leftField(event: FocusEvent, name: string): void {
  const next = event.relatedTarget
  if (next instanceof Node && (event.currentTarget as HTMLElement).contains(next)) {
    return
  }
  emit('blur', name)
}

const { registry } = useXitekit()

// --- D123 wizard: one step at a time, all values in memory, one submit ----
const steps = computed(() => {
  const all = wizardSteps(props.schema) ?? []
  const visible = (name: string) => props.schema.fields.some((field) => field.name === name && isRendered(field) && !isHiddenInput(field) && !props.hidden.includes(name))
  // A step with no visible input is skipped.
  return all.filter((step) => step.fields.some(visible))
})
const wizard = computed(() => steps.value.length > 0)
const stepIndex = ref(0)
const step = computed(() => steps.value[Math.min(stepIndex.value, steps.value.length - 1)])
const lastStep = computed(() => stepIndex.value >= steps.value.length - 1)
const shownHidden = computed(() => {
  const names = new Set(props.hidden)
  const current = step.value
  if (current !== undefined) {
    for (const field of props.schema.fields) {
      if (!current.fields.includes(field.name)) {
        names.add(field.name)
      }
    }
  }
  return names
})
const stepHeading = ref<HTMLElement | null>(null)

function goTo(index: number, focus = true): void {
  stepIndex.value = Math.max(0, Math.min(index, steps.value.length - 1))
  if (focus) {
    void nextTick(() => stepHeading.value?.focus())
  }
}

let checking = false

async function nextStep(): Promise<void> {
  const current = step.value
  if (current === undefined || checking) {
    return
  }
  checking = true
  try {
    if ((await props.checkStep?.(current.fields)) === true || step.value !== current) {
      return
    }
  } finally {
    checking = false
  }
  // Only this step's inputs are in the form, so the browser's own checks
  // (`required`, input types) cover the step, as they cover the last submit.
  if (stepHeading.value?.closest('form')?.reportValidity() === false) {
    return
  }
  goTo(stepIndex.value + 1)
}

function onSubmit(): void {
  if (wizard.value && !lastStep.value) {
    void nextStep()
    return
  }
  emit('submit')
}

function errorStep(bag: NormalizedErrors): number {
  return steps.value.findIndex((candidate) => Object.keys(bag).some((key) => candidate.fields.some((name) => key === name || key.startsWith(`${name}.`))))
}

// A host that draws its own buttons (the modal footer) steps through these.
defineExpose({
  wizard,
  firstStep: computed(() => stepIndex.value === 0),
  lastStep,
  back: () => goTo(stepIndex.value - 1),
  next: nextStep,
})

// A refused save (422) opens the first step with an error; so does a page
// that arrives with errors. Only then: errors changing while the user types
// never move the wizard. Focus goes to the invalid field (useSchemaForm).
function openErrorStep(): void {
  const index = errorStep(props.errors)
  if (wizard.value && index >= 0) {
    goTo(index, false)
  }
}
openErrorStep()
watch(() => props.refused, openErrorStep)

// A resolve patch can hide or show a step: stay on the same step by id.
watch(steps, (next, previous) => {
  const id = previous[stepIndex.value]?.id
  const at = next.findIndex((candidate) => candidate.id === id)
  stepIndex.value = at >= 0 ? at : Math.min(stepIndex.value, Math.max(next.length - 1, 0))
})
const { t, translator, locale } = useXitekitI18n()

// Tailwind needs literal class names.
const SPANS: Record<number, string> = {
  1: 'sm:col-span-1',
  2: 'sm:col-span-2',
  3: 'sm:col-span-3',
  4: 'sm:col-span-4',
  5: 'sm:col-span-5',
  6: 'sm:col-span-6',
  7: 'sm:col-span-7',
  8: 'sm:col-span-8',
  9: 'sm:col-span-9',
  10: 'sm:col-span-10',
  11: 'sm:col-span-11',
  12: 'sm:col-span-12',
}

const readonly = computed(() => props.schema.can?.save === false)

const fields = computed(() =>
  props.schema.fields.filter((field) => isRendered(field) && !shownHidden.value.has(field.name)).map((field: Field) => {
    const registered = resolveField(registry, field.type)
    const builtIn = isBuiltInField(registered)
    // Built-in components of the D71 types edit a translatable value
    // (`{locale: value}`) one locale at a time. Other built-in components edit
    // plain values only: their translatable fields are shown as unsupported
    // and sent back untouched, as is a translatable value that is not an
    // object, instead of an input whose first keystroke replaces it.
    // D71: a masked translatable field carries its mask string and shows masked as a whole.
    const translatable = builtIn && !isMasked(field.masked) && translatableLocales(field).length > 0
    const value = props.values[field.name]
    const editable = translatable && supportsTranslatable(field) && (value === undefined || value === null || (typeof value === 'object' && !Array.isArray(value)))
    const reason = registered === undefined
      ? 'unregistered'
      : translatable && !editable ? 'translatable' : undefined
    // Without `can.save` nothing can be saved, so nothing is editable
    // either. A masked field is readonly (spec `masked`), whatever the
    // component: a toggle that is silently not saved is worse than none.
    // A field that waits for its dependencies (`disableUntilDependenciesSet`)
    // is disabled until each of them has a value.
    let shown: Field = readonly.value || isMasked(field.masked) ? ({ ...field, readonly: true } as Field) : field
    if (waitsForDependencies(field, props.values)) {
      shown = { ...shown, disabled: true } as Field
    }
    return {
      field: shown,
      component: reason ? UnsupportedField : editable ? TranslatableField : registered!,
      extra: reason ? { reason } : editable ? { inner: registered } : {},
      rendering: reason ? 'unsupported' as const : builtIn ? 'builtin' as const : 'host' as const,
      label: fieldLabel(field, translator.value),
      span: SPANS[field.size ?? 12] ?? SPANS[12],
    }
  }),
)
// §6a.5: a masked `revealable` field of a stored record can show its value
// on demand (`POST {endpoint}/reveal {key, column: name}`, audited by the
// server). The value is display-only: the field stays masked and unsent.
const reveal = useReveal(() => props.schema.endpoint)
const recordKey = computed(() => (isSafeKey(props.schema.model?.key) ? props.schema.model.key : undefined))
// A new record, or a new state of it (a save, a reload), drops what was revealed.
watch(() => [props.schema.id, recordKey.value, props.schema.model?.updatedAt, props.schema.model?.version].map(String).join('\n'), reveal.clear)

function revealable(field: Field): boolean {
  return recordKey.value !== undefined && isMasked(field.masked) && (field as { revealable?: unknown }).revealable === true
}

function revealedValue(field: Field): string | undefined {
  const shown = recordKey.value === undefined ? undefined : reveal.value(recordKey.value, field.name)
  if (shown === undefined) {
    return undefined
  }
  const text = revealedText({ name: field.name, format: (field as { format?: unknown }).format } as never, shown.value, locale.value, { yes: t('ui.common.yes'), no: t('ui.common.no') })
  return text === '' ? '—' : text
}

function toggleReveal(field: Field): void {
  const key = recordKey.value
  if (key === undefined) {
    return
  }
  if (reveal.value(key, field.name)) {
    reveal.hide(key, field.name)
  } else {
    void reveal.reveal(key, field.name)
  }
}

const submitText = computed(() => submitLabel(props.schema, translator.value))

// D29: an application field on a preset form without `label` and without a
// dictionary row is labelled with its humanized name; development builds
// say so, once per form and set of names (the page still renders).
const unlabelled = computed(() => unlabelledPresetFields(props.schema, translator.value).join('\u0000'))
watch(
  unlabelled,
  (joined) => {
    if (joined !== '' && isDevBuild()) {
      const names = joined.split('\u0000').map((name) => JSON.stringify(name)).join(', ')
      console.warn(
        `xitekit: preset form ${JSON.stringify(String(props.schema.id))} has field(s) ${names} without \`label\` ` +
          `and without a dictionary row (auth.field.<name>, ui.password.*); labelled with the field name (D29).`,
      )
    }
  },
  { immediate: true },
)

// Errors no rendered field shows (a hidden `token` input, a field the server
// hid, `values.email`, an unknown key) would otherwise vanish: the form would
// just look reset. Their messages go into the form alert, as escaped text.
const unshown = computed(() => unshownErrorMessages(fields.value, props.errors))
const alerts = computed<(FormAlert & { messages?: string[] })[]>(() => {
  const messages = unshown.value
  if (messages.length === 0) {
    return props.alert ? [props.alert] : []
  }
  if (props.alert?.color === 'error') {
    return [{ ...props.alert, messages }]
  }
  // A warning (conflict, saved but not redirected) stays as it is.
  return [...(props.alert ? [props.alert] : []), { color: 'error', title: t('ui.state.error'), messages }]
})
const motion = useMotion()
</script>

<template>
  <UForm
    :id="`xk-form-${schema.id}`"
    :state="values"
    :validate-on="[]"
    class="space-y-6"
    :data-xk-form="schema.id"
    @submit="onSubmit"
  >
    <!-- First child, out of flow: the form's space-y spacing does not change. -->
    <span
      class="sr-only"
      role="status"
      data-xk="form-saving"
    >{{ processing ? t('ui.state.saving') : '' }}</span>
    <UAlert
      v-for="(entry, index) in alerts"
      :key="index"
      :color="entry.color"
      :icon="ALERT_ICONS[entry.color]"
      :class="motion(MOTION.rise)"
      variant="subtle"
      :title="entry.title"
      :description="entry.description"
      role="alert"
      data-xk="form-alert"
      :data-xk-level="entry.color"
    >
      <template
        v-if="entry.messages"
        #description
      >
        <p v-if="entry.description">
          {{ entry.description }}
        </p>
        <ul
          class="list-disc ps-4"
          data-xk="form-alert-messages"
        >
          <li
            v-for="message in entry.messages"
            :key="message"
          >
            {{ message }}
          </li>
        </ul>
      </template>
    </UAlert>
    <div
      v-if="wizard && step"
      class="space-y-1"
      data-xk="wizard-step"
      :data-xk-step="step.id"
    >
      <p
        :id="`xk-${schema.id}-step-progress`"
        class="text-sm text-muted"
        data-xk="wizard-progress"
      >
        {{ t('ui.form.step_progress', { current: stepIndex + 1, total: steps.length }) }}
      </p>
      <h2
        ref="stepHeading"
        tabindex="-1"
        :aria-describedby="`xk-${schema.id}-step-progress`"
        class="text-base font-semibold text-highlighted outline-none"
      >
        {{ step.title }}
      </h2>
      <p
        v-if="step.description"
        class="text-sm text-muted"
      >
        {{ step.description }}
      </p>
    </div>
    <div class="grid grid-cols-12 gap-4">
      <div
        v-for="entry in fields"
        :key="entry.field.name"
        :class="['col-span-12', entry.span]"
        @focusout="leftField($event, entry.field.name)"
      >
        <component
          :is="entry.component"
          :field="entry.field"
          :values="values"
          :label="entry.label"
          :errors="errors"
          :form="schema"
          v-bind="entry.extra"
          @update="(name: string, value: unknown) => emit('update', name, value)"
        />
        <div
          v-if="revealable(entry.field)"
          class="mt-1 flex items-center gap-2 text-sm"
          aria-live="polite"
          data-xk="field-reveal"
          :data-xk-revealed="revealedValue(entry.field) !== undefined ? 'true' : 'false'"
        >
          <UButton
            :icon="revealedValue(entry.field) !== undefined ? 'i-lucide-eye-off' : 'i-lucide-eye'"
            color="neutral"
            variant="ghost"
            size="xs"
            :loading="recordKey !== undefined && reveal.isLoading(recordKey, entry.field.name)"
            :label="t(revealedValue(entry.field) !== undefined ? 'ui.action.hide' : 'ui.action.reveal')"
            :aria-label="`${t(revealedValue(entry.field) !== undefined ? 'ui.action.hide' : 'ui.action.reveal')}: ${entry.label}`"
            :aria-pressed="revealedValue(entry.field) !== undefined"
            data-xk="field-reveal-toggle"
            @click="toggleReveal(entry.field)"
          />
          <span
            v-if="revealedValue(entry.field) !== undefined"
            data-xk="field-revealed"
          >{{ revealedValue(entry.field) }}</span>
        </div>
      </div>
    </div>
    <div
      v-if="actions && (!readonly || wizard)"
      :class="
        sticky
          ? 'sticky -bottom-4 z-10 -mx-4 -mb-4 flex items-center justify-end gap-2 rounded-b-[calc(var(--ui-radius)*2)] border-t border-default bg-default/90 px-4 py-3 backdrop-blur sm:-bottom-6 sm:-mx-6 sm:-mb-6 sm:px-6 max-sm:[&>*]:flex-1 max-sm:[&>*]:justify-center'
          : 'flex justify-end gap-2'
      "
      data-xk="form-actions"
    >
      <UButton
        v-if="sticky && cancelHref"
        :to="cancelHref"
        color="neutral"
        variant="ghost"
        :label="t('ui.action.cancel')"
        :disabled="processing"
        data-xk="form-cancel"
      />
      <UButton
        v-if="wizard && stepIndex > 0"
        color="neutral"
        variant="outline"
        icon="i-lucide-arrow-left"
        :label="t('ui.form.step_back')"
        class="rtl:[&_svg]:-scale-x-100"
        data-xk="wizard-back"
        @click="goTo(stepIndex - 1)"
      />
      <UButton
        v-if="wizard && !lastStep"
        type="button"
        trailing-icon="i-lucide-arrow-right"
        :label="t('ui.form.step_next')"
        class="rtl:[&_svg]:-scale-x-100"
        data-xk="wizard-next"
        @click="nextStep()"
      />
      <UButton
        v-else-if="!readonly"
        type="submit"
        :label="wait > 0 ? t('ui.form.retry_in', { seconds: wait }) : submitText"
        :icon="submitIcon(schema)"
        :loading="processing"
        :aria-disabled="wait > 0 || undefined"
        :block="isAuthPreset(schema.preset)"
        data-xk="submit"
      />
    </div>
  </UForm>
</template>
