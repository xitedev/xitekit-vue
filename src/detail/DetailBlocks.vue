<script setup lang="ts">
import { computed } from 'vue'
import { useXitekit } from '../context'
import { gridClass, spanClass } from '../dashboard/model'
import StatWidget from '../dashboard/StatWidget.vue'
import TableWidget from '../dashboard/TableWidget.vue'
import ChartWidget from '../chart/ChartWidget.vue'
import UnsupportedWidget from '../dashboard/UnsupportedWidget.vue'
import { resolveBlockComponent } from '../registry'
import ActivityBlock from './ActivityBlock.vue'
import BlockCard from './BlockCard.vue'
import ChangesBlock from './ChangesBlock.vue'
import FieldsBlock from './FieldsBlock.vue'
import FlowBlock from './FlowBlock.vue'
import MediaBlock from './MediaBlock.vue'
import type { DetailBlockView, FieldsReveal } from './model'

/**
 * The blocks of a record page (D77) in order on a grid of `cols` columns,
 * one block per row on phones: fields, stat and table widgets (with every
 * dashboard rule), media, activity, changes (D249), flow (D228) and app blocks. An app block whose
 * component is not registered (`defineRegistry({ blockComponents })`) is
 * left out whole, heading and grid cell included.
 */
const props = defineProps<{
  blocks: readonly DetailBlockView[]
  cols: number
  reveal?: FieldsReveal
}>()

const { registry } = useXitekit()

const entries = computed(() =>
  props.blocks.flatMap((block) => {
    const component = block.type === 'component' ? resolveBlockComponent(registry, block.component) : undefined
    if (block.type === 'component' && component === undefined) {
      return []
    }
    return [{ block, component, span: spanClass(block.span) }]
  }),
)
</script>

<template>
  <div
    :class="['grid grid-cols-1 gap-4', gridClass(cols)]"
    data-xk="detail-blocks"
  >
    <div
      v-for="{ block, component, span } in entries"
      :id="`xk-block-${block.id}`"
      :key="block.id"
      :class="['col-span-1 min-w-0', span]"
      :data-xk-block="block.id"
      :data-xk-block-type="block.type === 'widget' ? block.widget.type : block.type"
      :data-xk-widget="block.type === 'widget' ? block.id : undefined"
    >
      <FieldsBlock
        v-if="block.type === 'fields'"
        class="h-full"
        :section="block.section"
        :reveal="reveal"
      />
      <template v-else-if="block.type === 'widget'">
        <StatWidget
          v-if="block.widget.type === 'stat'"
          :widget="block.widget.widget"
        />
        <TableWidget
          v-else-if="block.widget.type === 'table'"
          :id="block.id"
          :view="block.widget"
          :title="block.title"
        />
        <ChartWidget
          v-else-if="block.widget.type === 'chart'"
          :widget="block.widget.widget"
        />
        <UnsupportedWidget
          v-else-if="block.widget.type === 'unknown'"
          :type="block.widget.widgetType"
        />
      </template>
      <MediaBlock
        v-else-if="block.type === 'media'"
        :items="block.items"
        :title="block.title"
        :description="block.description"
      />
      <ActivityBlock
        v-else-if="block.type === 'activity'"
        :items="block.items"
        :href="block.href"
        :more="block.more"
        :title="block.title"
        :description="block.description"
      />
      <ChangesBlock
        v-else-if="block.type === 'changes'"
        :event="block.event"
        :items="block.items"
        :title="block.title"
        :description="block.description"
      />
      <FlowBlock
        v-else-if="block.type === 'flow'"
        :id="block.id"
        :flow="block.flow"
      />
      <BlockCard
        v-else
        :title="block.title"
        :description="block.description"
        data-xk="detail-component"
      >
        <component
          :is="component"
          :props="block.props"
          :block="block.block"
        />
      </BlockCard>
    </div>
  </div>
</template>
