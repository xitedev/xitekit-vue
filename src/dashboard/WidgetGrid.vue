<script setup lang="ts">
import { computed } from 'vue'
import type { DashboardWidget } from '../spec'
import { gridClass, spanClass, widgetSpan, widgetView } from './model'
import StatWidget from './StatWidget.vue'
import TableWidget from './TableWidget.vue'
import ChartWidget from '../chart/ChartWidget.vue'
import ListWidget from './ListWidget.vue'
import ProgressWidget from './ProgressWidget.vue'
import UnsupportedWidget from './UnsupportedWidget.vue'

/**
 * Widgets in display order on a grid of `cols` columns, one column on
 * narrow screens: the body of a dashboard (D14) and the widgets of a detail
 * page (D54). Widgets the actor may not see are absent from the payload;
 * nothing here decides visibility.
 */
const props = defineProps<{
  widgets: readonly DashboardWidget[]
  cols: number
}>()

const entries = computed(() =>
  props.widgets.map((widget, index) => {
    const id = typeof widget?.id === 'string' ? widget.id : ''
    const title = typeof (widget as { title?: unknown })?.title === 'string' ? (widget as { title: string }).title : undefined
    return {
      key: `${index}:${id}`,
      id,
      title,
      view: widgetView(widget),
      span: spanClass(widgetSpan(widget ?? {}, props.cols)),
    }
  }),
)
</script>

<template>
  <div :class="['grid grid-cols-1 gap-4', gridClass(cols)]">
    <div
      v-for="entry in entries"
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
        :id="entry.id"
        :view="entry.view"
        :title="entry.title"
      />
      <ChartWidget
        v-else-if="entry.view.type === 'chart'"
        :widget="entry.view.widget"
      />
      <ListWidget
        v-else-if="entry.view.type === 'list'"
        :widget="entry.view.widget"
      />
      <ProgressWidget
        v-else-if="entry.view.type === 'progress'"
        :widget="entry.view.widget"
      />
      <UnsupportedWidget
        v-else
        :type="entry.view.widgetType"
      />
    </div>
  </div>
</template>
