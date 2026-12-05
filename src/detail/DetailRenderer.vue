<script setup lang="ts">
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UCard from '@nuxt/ui/components/Card.vue'
import { computed, watch } from 'vue'
import { usePageHeadingTag, useXitekitI18n } from '../context'
import { cellView, type CellLabels } from '../dashboard/cells'
import { gridCols } from '../dashboard/model'
import ComponentCell from '../dashboard/ComponentCell.vue'
import TableCell from '../dashboard/TableCell.vue'
import WidgetGrid from '../dashboard/WidgetGrid.vue'
import { isSafeKey } from '../security/href'
import { normalizeErrors, type Detail } from '../spec'
import { router } from '@inertiajs/vue3'
import ModalCommandDialog from '../form/ModalCommandDialog.vue'
import type { ModalRequest } from '../form/modal'
import CommandConfirm from '../table/CommandConfirm.vue'
import { detailCommands, globalCommands } from '../table/commands'
import { revealedText } from '../table/protocol'
import { commandId, useTableCommands } from '../table/useTableCommands'
import { useReveal } from '../table/useReveal'
import { detailSections, itemClass, sectionClass, type DetailItemView } from './model'

/**
 * Page component for `kind: "detail"` (D54): one record, read-only.
 *
 * - The title (as the page heading), the description, and the record's
 *   commands. Back link and breadcrumbs come from the layout (`back`,
 *   `breadcrumbs`, as on a form page).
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
 * A payload without a `sections` list, or with two items of the same name
 * (the reveal column would be ambiguous), shows `ui.state.error` and no
 * value.
 */
const props = defineProps<{
  schema: Detail
  errors?: Record<string, string | string[]>
}>()

const { t, locale } = useXitekitI18n()
const headingTag = usePageHeadingTag()
const labels = computed<CellLabels>(() => ({ yes: t('ui.common.yes'), no: t('ui.common.no') }))

const title = computed(() => (typeof props.schema.title === 'string' ? props.schema.title : ''))
const description = computed(() => (typeof props.schema.description === 'string' && props.schema.description !== '' ? props.schema.description : undefined))
const sections = computed(() => detailSections(props.schema))
const recordKey = computed(() => (isSafeKey(props.schema.model?.key) ? props.schema.model.key : undefined))
const messages = computed(() => (props.errors === undefined ? [] : Object.values(normalizeErrors(props.errors)).flat()))

const cols = computed(() => gridCols(props.schema))
const widgets = computed(() => (Array.isArray(props.schema.widgets) ? props.schema.widgets : []))

// ---- commands ----------------------------------------------------------------
const runner = useTableCommands()
// A modal edits this record (`key` = `model.key`, D59): without a spec key it is not shown.
const commands = computed(() =>
  globalCommands(props.schema.endpoint, detailCommands(props.schema.buttons)).filter((item) => item.kind !== 'modal' || recordKey.value !== undefined),
)
const modalRequest = computed<ModalRequest | undefined>(() => {
  const item = runner.opened.value
  return item === undefined || recordKey.value === undefined ? undefined : { ref: item.command.modal, key: recordKey.value, title: item.command.title }
})

// ---- reveal --------------------------------------------------------------------
const reveal = useReveal(() => props.schema.endpoint)
watch(
  () => [props.schema.endpoint, props.schema.model?.key, props.schema.model?.updatedAt],
  () => reveal.clear(),
)

function view(item: DetailItemView) {
  return cellView(item.column, item.cell, locale.value, labels.value)
}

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
</script>

<template>
  <div
    class="space-y-6"
    data-xk="detail"
    :data-xk-detail="schema.id"
  >
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div class="min-w-0">
        <component
          :is="headingTag"
          class="text-xl font-semibold text-highlighted"
          data-xk="detail-title"
        >
          {{ title }}
        </component>
        <p
          v-if="description"
          class="mt-1 text-sm text-muted"
          data-xk="detail-description"
        >
          {{ description }}
        </p>
      </div>
      <div
        v-if="sections && commands.length > 0"
        class="flex flex-wrap items-center gap-2"
        data-xk="detail-commands"
      >
        <template
          v-for="item in commands"
          :key="`${item.kind}:${item.command.key}`"
        >
          <!-- An action, or a link with confirm, is a button: nothing opens a confirmed link without the confirmation. -->
          <UButton
            v-if="item.kind !== 'link' || item.command.confirm"
            type="button"
            :label="item.command.title"
            :icon="item.command.icon"
            :color="item.command.color ?? 'primary'"
            :disabled="runner.locked.value || runner.opened.value !== undefined"
            :loading="item.kind === 'action' && runner.running.value === commandId(item)"
            size="sm"
            :data-xk-command="item.command.key"
            :data-xk-command-kind="item.kind"
            @click="runner.activate(item)"
          />
          <UButton
            v-else
            :to="item.href"
            :target="item.command.newTab ? '_blank' : undefined"
            :rel="item.command.newTab ? 'noopener noreferrer' : undefined"
            :label="item.command.title"
            :icon="item.command.icon"
            :color="item.command.color ?? 'neutral'"
            variant="outline"
            :disabled="runner.locked.value"
            size="sm"
            :data-xk-command="item.command.key"
            data-xk-command-kind="link"
          />
        </template>
      </div>
    </div>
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
      v-if="!sections"
      color="error"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      :title="t('ui.state.error')"
      role="alert"
      data-xk="detail-invalid"
    />
    <template v-else>
      <UCard
        v-for="section in sections"
        :key="section.id"
        :data-xk-section="section.id"
      >
        <template
          v-if="section.title || section.description"
          #header
        >
          <h2
            v-if="section.title"
            class="text-base font-semibold text-highlighted"
          >
            {{ section.title }}
          </h2>
          <p
            v-if="section.description"
            class="mt-1 text-sm text-muted"
          >
            {{ section.description }}
          </p>
        </template>
        <dl :class="['grid grid-cols-1 gap-x-6 gap-y-4', sectionClass(section.columns)]">
          <div
            v-for="item in section.items"
            :key="item.name"
            :class="['min-w-0', itemClass(item.span)]"
            :data-xk-item="item.name"
          >
            <dt class="text-sm text-muted">
              {{ item.label }}
            </dt>
            <dd class="mt-1 text-sm text-default break-words">
              <div
                v-if="item.masked"
                class="inline-flex items-center gap-1"
                data-xk="cell-reveal"
                :data-xk-revealed="revealed(item) !== undefined ? 'true' : 'false'"
              >
                <span
                  v-if="revealed(item) !== undefined"
                  data-xk="cell-revealed"
                >{{ revealed(item) }}</span>
                <TableCell
                  v-else
                  :view="view(item)"
                />
                <UButton
                  v-if="recordKey !== undefined"
                  :icon="revealed(item) !== undefined ? 'i-lucide-eye-off' : 'i-lucide-eye'"
                  color="neutral"
                  variant="ghost"
                  size="xs"
                  square
                  :loading="reveal.isLoading(recordKey, item.name)"
                  :aria-label="t(revealed(item) !== undefined ? 'ui.action.hide' : 'ui.action.reveal')"
                  data-xk="cell-reveal-toggle"
                  @click="toggle(item)"
                />
              </div>
              <ComponentCell
                v-else-if="item.column.type === 'component'"
                :column="item.column"
                :cell="item.cell"
                :view="view(item)"
              />
              <TableCell
                v-else
                :view="view(item)"
              />
            </dd>
          </div>
        </dl>
      </UCard>
      <WidgetGrid
        v-if="widgets.length > 0"
        :widgets="widgets"
        :cols="cols"
      />
    </template>
    <CommandConfirm
      :confirm="runner.confirming.value?.command.confirm"
      :icon="runner.confirming.value?.command.icon"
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
