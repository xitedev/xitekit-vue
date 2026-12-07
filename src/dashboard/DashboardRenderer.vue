<script setup lang="ts">
import UAlert from '@nuxt/ui/components/Alert.vue'
import UEmpty from '@nuxt/ui/components/Empty.vue'
import { router } from '@inertiajs/vue3'
import { computed, inject, ref } from 'vue'
import { LAYOUT_HEADING_KEY, useXitekitI18n } from '../context'
import DetailHeader from '../detail/DetailHeader.vue'
import ModalCommandDialog from '../form/ModalCommandDialog.vue'
import type { ModalRequest } from '../form/modal'
import type { Dashboard } from '../spec'
import CommandConfirm from '../table/CommandConfirm.vue'
import { dashboardCommands, globalCommands } from '../table/commands'
import { useTableCommands } from '../table/useTableCommands'
import { gridCols } from './model'
import WidgetGrid from './WidgetGrid.vue'

/**
 * Page component for `kind: "dashboard"` (D14): the title (or
 * `ui.dashboard.title`), the description, and the widgets in display order
 * on a grid of `grid.cols` columns (12 without `grid`), one column on
 * narrow screens. Widgets the actor may not see are absent from the
 * payload; nothing here decides visibility. An empty list shows
 * `ui.state.empty`; a payload without a `widgets` list shows
 * `ui.state.error`.
 *
 * D100: page commands (`buttons`, global `link` and `modal` only) sit in
 * the page header as on a detail page, drawn by `DetailHeader`. A modal
 * loads its form without a key; after a save without `redirect` the
 * dashboard reloads with a full visit. Any `action` is dropped: a
 * dashboard has no endpoint to post it to.
 */
const props = defineProps<{
  schema: Dashboard
  errors?: Record<string, string | string[]>
}>()

const { t } = useXitekitI18n()
// The app layout shows the title as the page's <h1> in its navbar.
const layoutHeading = inject(LAYOUT_HEADING_KEY, false)

const title = computed(() =>
  typeof props.schema.title === 'string' && props.schema.title !== '' ? props.schema.title : t('ui.dashboard.title'),
)
const description = computed(() => (typeof props.schema.description === 'string' ? props.schema.description : undefined))
const cols = computed(() => gridCols(props.schema))
// A dashboard without a `widgets` list breaks the contract: an error, not
// the friendly empty state of a valid empty list.
const invalid = computed(() => !Array.isArray(props.schema.widgets))
const widgets = computed(() => (Array.isArray(props.schema.widgets) ? props.schema.widgets : []))

const runner = useTableCommands()
const commands = computed(() => globalCommands(undefined, dashboardCommands(props.schema.buttons)))
const modalRequest = computed<ModalRequest | undefined>(() => {
  const item = runner.opened.value
  return item === undefined ? undefined : { ref: item.command.modal, title: item.command.title }
})
const commandsDisabled = computed(() => runner.locked.value || runner.opened.value !== undefined)
// Lazy widgets load once per `url`: after a modal save the reload remounts them, so they ask again.
const widgetsLoad = ref(0)
function reloadAfterSave(): void {
  router.reload({ onSuccess: () => void (widgetsLoad.value += 1) })
}
</script>

<template>
  <div
    class="space-y-6"
    data-xk="dashboard"
    :data-xk-dashboard="schema.id"
  >
    <div
      v-if="!layoutHeading || description || commands.length > 0"
      class="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 empty:hidden"
    >
      <div
        v-if="!layoutHeading || description"
        class="min-w-0"
      >
        <h1
          v-if="!layoutHeading"
          class="text-xl font-semibold text-highlighted"
        >
          {{ title }}
        </h1>
        <p
          v-if="description"
          class="mt-1 text-sm text-muted"
          data-xk="dashboard-description"
        >
          {{ description }}
        </p>
      </div>
      <!-- The commands only: next to the breadcrumbs under the app layout, else here beside the title. -->
      <DetailHeader
        v-if="commands.length > 0"
        page
        :commands="commands"
        :disabled="commandsDisabled"
        :running="runner.running.value"
        class="ms-auto"
        @activate="runner.activate"
      />
    </div>
    <UAlert
      v-if="invalid"
      color="error"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      :title="t('ui.state.error')"
      role="alert"
      data-xk="dashboard-invalid"
    />
    <UEmpty
      v-else-if="widgets.length === 0"
      icon="i-lucide-layout-dashboard"
      :title="t('ui.state.empty')"
      variant="naked"
      data-xk="dashboard-empty"
    />
    <WidgetGrid
      v-else
      :key="widgetsLoad"
      :widgets="widgets"
      :cols="cols"
    />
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
      @refresh="reloadAfterSave"
    />
  </div>
</template>
