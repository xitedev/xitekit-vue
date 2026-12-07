<script setup lang="ts">
import UAlert from '@nuxt/ui/components/Alert.vue'
import { computed, watch } from 'vue'
import { useXitekitI18n } from '../context'
import type { CellLabels } from '../dashboard/cells'
import { gridCols } from '../dashboard/model'
import WidgetGrid from '../dashboard/WidgetGrid.vue'
import { isSafeKey } from '../security/href'
import { normalizeErrors, type Detail } from '../spec'
import { router } from '@inertiajs/vue3'
import ModalCommandDialog from '../form/ModalCommandDialog.vue'
import type { ModalRequest } from '../form/modal'
import CommandConfirm from '../table/CommandConfirm.vue'
import { detailCommands, globalCommands } from '../table/commands'
import { revealedText } from '../table/protocol'
import { useTableCommands } from '../table/useTableCommands'
import { useReveal } from '../table/useReveal'
import DetailHeader from './DetailHeader.vue'
import FieldsBlock from './FieldsBlock.vue'
import DetailBlocks from './DetailBlocks.vue'
import { detailBody, type DetailItemView, type FieldsReveal } from './model'

/**
 * Page component for `kind: "detail"` (D54): one record, read-only, composed
 * of the standard blocks (`DetailHeader`, `FieldsBlock`, `WidgetGrid`).
 *
 * - The header: the title (unless the layout shows it), the description,
 *   and the record's commands (next to the breadcrumbs when the layout
 *   offers the area). Back link and breadcrumbs come from the layout.
 * - Sections of labelled values. Each value is a table cell formatted with
 *   the table cell component (`cellView`), so it looks the same on the list
 *   and on the record. A masked value shows its mask and a reveal button:
 *   `POST {endpoint}/reveal` with `{key: model.key, column: item name}`,
 *   exactly as a table reveal (the value lives in memory only, until hidden,
 *   the record changes or the page unmounts).
 * - Commands (`scope: "global"`): a link navigates; an action is an Inertia
 *   visit to `endpoint/buttons/{key}` with `{return}` (D39, D40), confirmed
 *   first when it has `confirm`. A refusal comes back in `props.errors`
 *   under the command key and shows above the sections. A `modal` opens
 *   its form for `model.key` (D59) and, after a save without `redirect`,
 *   the page is visited again (a full reload).
 * - Widgets (stats and table widgets) below the sections, on the dashboard
 *   grid with every dashboard rule.
 *
 * The body is either sections with widgets below them (D54) or typed
 * blocks on the grid (D77); the header also shows the status badge and the
 * meta values. A payload with neither or both layouts, or with two items of
 * the same name (the reveal column would be ambiguous), shows
 * `ui.state.error` and no value.
 */
const props = defineProps<{
  schema: Detail
  errors?: Record<string, string | string[]>
}>()

const { t, locale } = useXitekitI18n()
const labels = computed<CellLabels>(() => ({ yes: t('ui.common.yes'), no: t('ui.common.no') }))

const title = computed(() => (typeof props.schema.title === 'string' ? props.schema.title : ''))
const description = computed(() => (typeof props.schema.description === 'string' && props.schema.description !== '' ? props.schema.description : undefined))
const body = computed(() => detailBody(props.schema))
const sections = computed(() => body.value?.sections)
const recordKey = computed(() => (isSafeKey(props.schema.model?.key) ? props.schema.model.key : undefined))
const messages = computed(() => (props.errors === undefined ? [] : Object.values(normalizeErrors(props.errors)).flat()))

const cols = computed(() => gridCols(props.schema))
const widgets = computed(() => (Array.isArray(props.schema.widgets) ? props.schema.widgets : []))

// ---- commands ----------------------------------------------------------------
const runner = useTableCommands()
// A modal edits this record (`key` = `model.key`, D59): without a spec key it is not shown.
// A `keyless` one (D95) creates under the owner its endpoint names and never gets the key.
const commands = computed(() =>
  globalCommands(props.schema.endpoint, detailCommands(props.schema.buttons)).filter((item) => item.kind !== 'modal' || item.command.modal?.keyless === true || recordKey.value !== undefined),
)
const modalRequest = computed<ModalRequest | undefined>(() => {
  const item = runner.opened.value
  if (item === undefined) {
    return undefined
  }
  if (item.command.modal?.keyless === true) {
    return { ref: item.command.modal, title: item.command.title }
  }
  return recordKey.value === undefined ? undefined : { ref: item.command.modal, key: recordKey.value, title: item.command.title }
})

// ---- reveal --------------------------------------------------------------------
const reveal = useReveal(() => props.schema.endpoint)
watch(
  () => [props.schema.endpoint, props.schema.model?.key, props.schema.model?.updatedAt],
  () => reveal.clear(),
)

function revealed(item: DetailItemView): string | undefined {
  if (recordKey.value === undefined) {
    return undefined
  }
  const shown = reveal.value(recordKey.value, item.name)
  return shown ? revealedText(item.column, shown.value, locale.value, labels.value) : undefined
}

function toggle(item: DetailItemView): void {
  if (recordKey.value === undefined) {
    return
  }
  if (reveal.value(recordKey.value, item.name)) {
    reveal.hide(recordKey.value, item.name)
  } else {
    void reveal.reveal(recordKey.value, item.name)
  }
}

const fieldsReveal = computed<FieldsReveal | undefined>(() =>
  recordKey.value === undefined
    ? undefined
    : { shown: revealed, loading: (item) => (recordKey.value === undefined ? false : reveal.isLoading(recordKey.value, item.name)), toggle },
)
const commandsDisabled = computed(() => runner.locked.value || runner.opened.value !== undefined)
</script>

<template>
  <div
    class="space-y-4"
    data-xk="detail"
    :data-xk-detail="schema.id"
  >
    <DetailHeader
      page
      :title="title"
      :description="description"
      :commands="body ? commands : []"
      :status="body?.status"
      :meta="body?.meta"
      :reveal="fieldsReveal"
      :disabled="commandsDisabled"
      :running="runner.running.value"
      @activate="runner.activate"
    />
    <UAlert
      v-if="messages.length > 0"
      color="error"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      role="alert"
      data-xk="detail-errors"
    >
      <template #description>
        <ul class="space-y-1">
          <li
            v-for="(message, index) in messages"
            :key="index"
          >
            {{ message }}
          </li>
        </ul>
      </template>
    </UAlert>
    <UAlert
      v-if="!body"
      color="error"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      :title="t('ui.state.error')"
      role="alert"
      data-xk="detail-invalid"
    />
    <DetailBlocks
      v-else-if="body.blocks"
      :blocks="body.blocks"
      :cols="cols"
      :reveal="fieldsReveal"
    />
    <template v-else>
      <FieldsBlock
        v-for="section in sections"
        :key="section.id"
        :section="section"
        :reveal="fieldsReveal"
      />
      <WidgetGrid
        v-if="widgets.length > 0"
        :widgets="widgets"
        :cols="cols"
      />
    </template>
    <CommandConfirm
      :confirm="runner.confirming.value?.command.confirm"
      :icon="runner.confirming.value?.command.icon"
      :command="runner.confirming.value?.command.title"
      @confirm="runner.confirm"
      @cancel="runner.cancel"
    />
    <ModalCommandDialog
      :request="modalRequest"
      @close="runner.closeModal"
      @refresh="router.reload()"
    />
  </div>
</template>
