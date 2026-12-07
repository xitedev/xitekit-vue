<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import { computed, nextTick, ref, watch } from 'vue'
import InlineText from '../../components/InlineText.vue'
import { useXitekitI18n } from '../../context'
import type { Field } from '../../spec'
import { isRendered } from '../model'
import { emptyRow, repeaterBounds, strayNestedErrors, type NestedField } from '../nested'
import type { FieldComponentEmits, FieldComponentProps } from '../types'
import NestedFields from './NestedFields.vue'

/**
 * `type: "repeater"` (D122): a list of rows, each a set of child fields;
 * the value is the whole list (a save replaces it). Add (`addLabel`, else
 * `ui.form.add_item`) until `max`, remove down to `min`, and with
 * `sortable` move up and down. Each change is announced to assistive
 * technology, and focus follows the row. Errors: `lines.0.sku` on the
 * child, list-level ones (`min`, `max`) on `lines`.
 */
const props = defineProps<FieldComponentProps<Field>>()
const emit = defineEmits<FieldComponentEmits>()
const { t } = useXitekitI18n()

const repeater = computed(() => props.field as unknown as NestedField)
const bounds = computed(() => repeaterBounds(repeater.value))
const rows = computed<Record<string, unknown>[]>(() => {
  const current = props.values[props.field.name]
  return Array.isArray(current) ? current.map((row) => (typeof row === 'object' && row !== null && !Array.isArray(row) ? (row as Record<string, unknown>) : {})) : []
})
const editable = computed(() => props.field.readonly !== true && props.field.disabled !== true)
const canAdd = computed(() => editable.value && rows.value.length < bounds.value.max)
const canRemove = computed(() => editable.value && rows.value.length > bounds.value.min)
const sortable = computed(() => editable.value && repeater.value.sortable === true)
const addLabel = computed(() => (typeof repeater.value.addLabel === 'string' && repeater.value.addLabel !== '' ? repeater.value.addLabel : t('ui.form.add_item')))
// Its own message, plus nested ones no child input shows (`lines.0`, a gone row).
const ownError = computed(() => {
  const messages = [...(props.errors[props.field.name] ?? []), ...strayNestedErrors(props.field as unknown as NestedField, props.values[props.field.name], props.errors, isRendered)]
  return messages.length > 0 ? [...new Set(messages)].join(' ') : undefined
})
const errorId = computed(() => `xk-${props.form.id}-${props.field.name}-error`)

// Stable row identities for rendering (rows carry no identity on the wire, D122 item 2).
let nextId = 0
const ids = ref<number[]>([])
watch(
  () => rows.value.length,
  (length) => {
    while (ids.value.length < length) {
      ids.value.push(nextId++)
    }
    ids.value.length = length
  },
  { immediate: true },
)

const announcement = ref('')
const list = ref<HTMLElement | null>(null)

function announce(text: string): void {
  announcement.value = ''
  void nextTick(() => {
    announcement.value = text
  })
}

/** Focuses the first match of the selectors, tried in order, in row `index`. */
function focusRow(index: number, ...selectors: string[]): void {
  void nextTick(() => {
    const row = list.value?.querySelectorAll<HTMLElement>('[data-xk="repeater-row"]')[index]
    for (const selector of [...selectors, 'input, textarea, button:not([disabled]), [tabindex="0"]']) {
      const target = row?.querySelector<HTMLElement>(selector)
      if (target) {
        target.focus()
        return
      }
    }
  })
}

function setRow(index: number, child: string, value: unknown): void {
  const next = rows.value.map((row) => ({ ...row }))
  next[index] = { ...next[index], [child]: value }
  emit('update', props.field.name, next)
}

function add(): void {
  if (!canAdd.value) {
    return
  }
  const index = rows.value.length
  emit('update', props.field.name, [...rows.value, emptyRow(repeater.value)])
  announce(t('ui.form.item_added', { index: index + 1 }))
  focusRow(index, 'input, textarea, select, [role="combobox"]')
}

function remove(index: number): void {
  if (!canRemove.value) {
    return
  }
  ids.value.splice(index, 1)
  emit('update', props.field.name, rows.value.filter((_, at) => at !== index))
  announce(t('ui.form.item_removed', { index: index + 1 }))
  void nextTick(() => {
    const remaining = list.value?.querySelectorAll<HTMLElement>('[data-xk="repeater-row"]')
    if (remaining && remaining.length > 0) {
      focusRow(Math.min(index, remaining.length - 1), '[data-xk="repeater-remove"]:not([disabled])', 'input, textarea, select, [role="combobox"]')
    } else {
      list.value?.parentElement?.querySelector<HTMLElement>('[data-xk="repeater-add"]')?.focus()
    }
  })
}

function move(index: number, by: -1 | 1): void {
  const to = index + by
  if (!sortable.value || to < 0 || to >= rows.value.length) {
    return
  }
  const next = [...rows.value]
  ;[next[index], next[to]] = [next[to]!, next[index]!]
  const order = [...ids.value]
  ;[order[index], order[to]] = [order[to]!, order[index]!]
  ids.value = order
  emit('update', props.field.name, next)
  announce(t('ui.form.item_moved', { index: to + 1, total: rows.value.length }))
  focusRow(to, `[data-xk="repeater-move-${by < 0 ? 'up' : 'down'}"]:not([disabled])`, `[data-xk="repeater-move-${by < 0 ? 'down' : 'up'}"]`)
}
</script>

<template>
  <fieldset
    class="space-y-3"
    :data-xk-field="field.name"
    data-xk-field-type="repeater"
    :aria-describedby="ownError ? errorId : undefined"
  >
    <legend
      v-if="label"
      class="text-sm font-medium text-highlighted"
    >
      {{ label }}
    </legend>
    <p
      v-if="field.help"
      class="text-sm text-muted"
    >
      <InlineText :text="field.help" />
    </p>
    <ol
      ref="list"
      role="list"
      class="space-y-3"
    >
      <li
        v-for="(row, index) in rows"
        :key="ids[index]"
        class="rounded-lg border border-default p-4"
        data-xk="repeater-row"
      >
        <div
          role="group"
          :aria-label="t('ui.form.item', { index: index + 1 })"
        >
          <div class="mb-3 flex items-center gap-2">
            <span class="flex-1 text-sm font-medium text-muted">{{ t('ui.form.item', { index: index + 1 }) }}</span>
            <template v-if="sortable">
              <UButton
                icon="i-lucide-arrow-up"
                color="neutral"
                variant="ghost"
                size="xs"
                :disabled="index === 0"
                :aria-label="`${t('ui.table.move_up')}: ${t('ui.form.item', { index: index + 1 })}`"
                data-xk="repeater-move-up"
                @click="move(index, -1)"
              />
              <UButton
                icon="i-lucide-arrow-down"
                color="neutral"
                variant="ghost"
                size="xs"
                :disabled="index === rows.length - 1"
                :aria-label="`${t('ui.table.move_down')}: ${t('ui.form.item', { index: index + 1 })}`"
                data-xk="repeater-move-down"
                @click="move(index, 1)"
              />
            </template>
            <UButton
              v-if="editable"
              icon="i-lucide-trash-2"
              color="neutral"
              variant="ghost"
              size="xs"
              :disabled="!canRemove"
              :aria-label="`${t('ui.form.remove_item')}: ${t('ui.form.item', { index: index + 1 })}`"
              data-xk="repeater-remove"
              @click="remove(index)"
            />
          </div>
          <NestedFields
            :fields="repeater.fields"
            :path="`${field.name}.${index}`"
            :value="row"
            :errors="errors"
            :form="form"
            :readonly="field.readonly === true"
            :disabled="field.disabled === true"
            @update="(child: string, value: unknown) => setRow(index, child, value)"
          />
        </div>
      </li>
    </ol>
    <UButton
      v-if="editable"
      icon="i-lucide-plus"
      color="neutral"
      variant="outline"
      :label="addLabel"
      :disabled="!canAdd"
      data-xk="repeater-add"
      @click="add"
    />
    <p
      v-if="ownError"
      :id="errorId"
      class="text-sm text-error"
      data-xk="field-error"
    >
      {{ ownError }}
    </p>
    <span
      class="sr-only"
      aria-live="polite"
      data-xk="repeater-status"
    >{{ announcement }}</span>
  </fieldset>
</template>
