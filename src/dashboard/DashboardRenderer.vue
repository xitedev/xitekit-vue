<script setup lang="ts">
import UAlert from '@nuxt/ui/components/Alert.vue'
import UEmpty from '@nuxt/ui/components/Empty.vue'
import { computed, inject } from 'vue'
import { LAYOUT_HEADING_KEY, useXitekitI18n } from '../context'
import type { Dashboard } from '../spec'
import { gridClass, gridCols, spanClass, widgetSpan, widgetView } from './model'
import StatWidget from './StatWidget.vue'
import TableWidget from './TableWidget.vue'

/**
 * Page component for `kind: "dashboard"` (D14): the title (or
 * `ui.dashboard.title`), the description, and the widgets in display order
 * on a grid of `grid.cols` columns (12 without `grid`), one column on
 * narrow screens. Widgets the actor may not see are absent from the
 * payload; nothing here decides visibility. An empty list shows
 * `ui.state.empty`; a payload without a `widgets` list shows
 * `ui.state.error`.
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
function unknownTitle(type: string): string {
  return `xitekit: unsupported widget type "${type}"`
}
const cols = computed(() => gridCols(props.schema))
// A dashboard without a `widgets` list breaks the contract: an error, not
// the friendly empty state of a valid empty list.
const invalid = computed(() => !Array.isArray(props.schema.widgets))
const widgets = computed(() =>
  (Array.isArray(props.schema.widgets) ? props.schema.widgets : []).map((widget, index) => {
    const id = typeof widget?.id === 'string' ? widget.id : ''
    const title = typeof (widget as { title?: unknown })?.title === 'string' ? (widget as { title: string }).title : undefined
    return {
      key: `${index}:${id}`,
      id,
      title,
      view: widgetView(widget),
      span: spanClass(widgetSpan(widget ?? {}, cols.value)),
    }
  }),
)
</script>

<template>
  <div
    class="space-y-6"
    data-xk="dashboard"
    :data-xk-dashboard="schema.id"
  >
    <div v-if="!layoutHeading || description">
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
    <div
      v-else
      :class="['grid grid-cols-1 gap-4', gridClass(cols)]"
    >
      <div
        v-for="entry in widgets"
        :id="entry.id ? `xk-widget-${entry.id}` : undefined"
        :key="entry.key"
        :class="['col-span-1 min-w-0', entry.span]"
        :data-xk-widget="entry.id"
        :data-xk-widget-type="entry.view.type"
      >
        <StatWidget
          v-if="entry.view.type === 'stat'"
          :widget="entry.view.widget"
        />
        <TableWidget
          v-else-if="entry.view.type === 'table'"
          :view="entry.view"
          :title="entry.title"
        />
        <UAlert
          v-else
          color="warning"
          variant="subtle"
          icon="i-lucide-triangle-alert"
          :title="unknownTitle(entry.view.widgetType)"
          data-xk="unknown-widget"
        />
      </div>
    </div>
  </div>
</template>
