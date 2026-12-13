<script setup lang="ts">
import { router } from '@inertiajs/vue3'
import UBadge from '@nuxt/ui/components/Badge.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import ULink from '@nuxt/ui/components/Link.vue'
import USlideover from '@nuxt/ui/components/Slideover.vue'
import { computed, onScopeDispose, ref, watch } from 'vue'
import { useXitekitI18n } from '../context'
import { useMotionEnabled } from '../motion'
import { dialogContentGuards } from '../overlays/dialog'
import BlockCard from './BlockCard.vue'
import { flowLayout, flowList, type FlowNodeView, type FlowState, type FlowView } from './flow'

/**
 * A `flow` block (D228): a graph of steps laid out here (no third-party
 * origin, worker or script), every node focusable, a node with `href` a link,
 * one with `drawer` opening a side panel of its rows. The same content is
 * offered as a list. Every server text is plain text, rendered escaped; node
 * ids only ever appear prefixed with the block id.
 */
const props = defineProps<{
  id: string
  flow: FlowView
}>()

const { t } = useXitekitI18n()
const motionOn = useMotionEnabled()

const asList = ref(false)
const layout = computed(() => flowLayout(props.flow))
const list = computed(() => flowList(props.flow))

const HEIGHTS = { sm: 'max-h-64', md: 'max-h-96', lg: 'max-h-[36rem]' } as const
const heightClass = computed(() => HEIGHTS[props.flow.height])
const prefix = computed(() => `xk-flow-${props.id}`)
const headingId = computed(() => `${prefix.value}-title`)

const STATE_KEYS = { changed: 'ui.flow.state.changed', added: 'ui.flow.state.added', removed: 'ui.flow.state.removed' } as const
function stateLabel(state: FlowState): string | undefined {
  return state === 'normal' ? undefined : t(STATE_KEYS[state])
}
const STATE_COLORS = { changed: 'warning', added: 'success', removed: 'error' } as const
const STATE_ICONS = { changed: 'i-lucide-pencil', added: 'i-lucide-plus', removed: 'i-lucide-minus' } as const
const STATE_BORDERS: Record<FlowState, string> = {
  normal: 'border-default',
  changed: 'border-warning border-2',
  added: 'border-success border-2',
  removed: 'border-error border-2 border-dashed opacity-75',
}
// Edge state is also drawn as a dash pattern and named in the edge text, never by color alone.
const EDGE_DASHES: Record<FlowState, string | undefined> = { normal: undefined, changed: '8 3 2 3', added: '2 3', removed: '6 4' }
const EDGE_STROKES: Record<FlowState, string> = {
  normal: 'stroke-(--ui-border-accented)',
  changed: 'stroke-(--ui-warning)',
  added: 'stroke-(--ui-success)',
  removed: 'stroke-(--ui-error)',
}

// ---- Drawer: one at a time, focus back to its node --------------------------
const opened = ref<FlowNodeView>()
// What the panel shows: kept through the leave transition so it doesn't empty while closing.
const shown = ref<FlowNodeView>()
const drawerOpen = computed({
  get: () => opened.value !== undefined,
  set: (value: boolean) => {
    if (!value) {
      close()
    }
  },
})
const transition = ref(true)
// `data-xk` goes on the content element (spread over the guards so it type-checks as DialogContent props).
let opener: HTMLElement | undefined
const drawerContent = {
  ...dialogContentGuards(undefined),
  'data-xk': 'flow-drawer',
  // Focus goes back to the node that opened the panel, not wherever the dialog library guesses.
  onCloseAutoFocus: (event: Event) => {
    event.preventDefault()
    const target = opener
    opener = undefined
    if (target?.isConnected) {
      target.focus()
    }
  },
}

function open(node: FlowNodeView, event: Event): void {
  opener = event.currentTarget instanceof HTMLElement ? event.currentTarget : undefined
  transition.value = motionOn && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  opened.value = node
  shown.value = node
}

function close(): void {
  if (opened.value === undefined) {
    return
  }
  opened.value = undefined
}

function afterLeave(): void {
  if (opened.value === undefined) {
    shown.value = undefined
  }
}

// Closed on navigation and when the graph changes under it.
onScopeDispose(router.on('start', () => (opened.value = undefined)))
watch(
  () => props.flow,
  () => (opened.value = undefined),
)
watch(asList, () => (opened.value = undefined))

function nodeLabel(node: FlowNodeView): string {
  const state = stateLabel(node.state)
  return state === undefined ? node.title : `${node.title} (${state})`
}

function edgeText(label: string | undefined, state: FlowState): string | undefined {
  const named = stateLabel(state)
  if (label === undefined || label === '') {
    return named
  }
  return named === undefined ? label : `${label} (${named})`
}
</script>

<template>
  <BlockCard
    :title="flow.title"
    :description="flow.description"
    data-xk="detail-flow"
  >
    <template #default>
      <div class="mb-2 flex justify-end">
        <UButton
          :icon="asList ? 'i-lucide-workflow' : 'i-lucide-list'"
          :aria-label="asList ? t('ui.flow.show_graph') : t('ui.flow.show_list')"
          :aria-pressed="asList ? 'true' : 'false'"
          :title="asList ? t('ui.flow.show_graph') : t('ui.flow.show_list')"
          color="neutral"
          variant="ghost"
          size="xs"
          data-xk="flow-toggle"
          @click="asList = !asList"
        />
      </div>
      <span
        :id="headingId"
        class="sr-only"
      >{{ flow.title }}</span>

      <!-- Graph: positioned boxes over an SVG of edges, scrolling inside its box. -->
      <div
        v-if="!asList"
        :class="['relative overflow-auto rounded-md border border-default bg-elevated/30 overscroll-contain', heightClass]"
        role="group"
        :aria-labelledby="headingId"
        data-xk="flow-graph"
      >
        <div
          class="relative"
          :style="{ width: `${layout.width}px`, height: `${layout.height}px` }"
        >
          <div
            v-for="lane in layout.lanes"
            :key="lane.id"
            class="absolute border-default odd:bg-elevated/40"
            :class="flow.direction === 'right' ? 'border-b' : 'border-e'"
            :style="{ left: `${lane.x}px`, top: `${lane.y}px`, width: `${lane.width}px`, height: `${lane.height}px` }"
            data-xk="flow-lane"
          >
            <span class="absolute start-3 top-1.5 text-xs font-semibold tracking-wide text-muted uppercase">{{ lane.title }}</span>
          </div>
          <svg
            class="pointer-events-none absolute inset-0"
            :width="layout.width"
            :height="layout.height"
            aria-hidden="true"
          >
            <defs>
              <marker
                :id="`${prefix}-arrow`"
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path
                  d="M 0 0 L 10 5 L 0 10 z"
                  class="fill-(--ui-text-muted)"
                />
              </marker>
            </defs>
            <g
              v-for="placed in layout.edges"
              :key="`${placed.edge.from} ${placed.edge.to}`"
              data-xk="flow-edge"
              :data-xk-state="placed.edge.state"
            >
              <path
                :d="placed.path"
                fill="none"
                :class="EDGE_STROKES[placed.edge.state]"
                stroke-width="1.5"
                :stroke-dasharray="EDGE_DASHES[placed.edge.state]"
                :marker-end="`url(#${prefix}-arrow)`"
              />
              <text
                v-if="edgeText(placed.edge.label, placed.edge.state)"
                :x="placed.labelX"
                :y="placed.labelY - 6"
                text-anchor="middle"
                class="fill-(--ui-text-muted) text-[11px]"
                :text-decoration="placed.edge.state === 'removed' ? 'line-through' : undefined"
              >{{ edgeText(placed.edge.label, placed.edge.state) }}</text>
            </g>
          </svg>
          <component
            :is="placed.node.href ? ULink : placed.node.drawer ? 'button' : 'div'"
            v-for="placed in layout.nodes"
            :key="placed.node.id"
            :to="placed.node.href"
            :type="placed.node.drawer ? 'button' : undefined"
            :tabindex="placed.node.href || placed.node.drawer ? undefined : 0"
            :role="placed.node.href || placed.node.drawer ? undefined : 'group'"
            :aria-label="placed.node.href || placed.node.drawer ? undefined : nodeLabel(placed.node)"
            :aria-haspopup="placed.node.drawer ? 'dialog' : undefined"
            :class="[
              'absolute flex flex-col gap-1 overflow-hidden rounded-lg border bg-default p-2.5 text-start shadow-xs focus-visible:outline-2 focus-visible:outline-primary',
              STATE_BORDERS[placed.node.state],
              placed.node.href || placed.node.drawer ? 'cursor-pointer hover:bg-elevated' : '',
            ]"
            :style="{ left: `${placed.x}px`, top: `${placed.y}px`, width: `${placed.width}px`, height: `${placed.height}px` }"
            data-xk="flow-node"
            :data-xk-node="placed.node.id"
            :data-xk-state="placed.node.state"
            @click="placed.node.drawer ? open(placed.node, $event) : undefined"
          >
            <span class="flex min-w-0 items-center gap-1.5">
              <UIcon
                v-if="placed.node.icon"
                :name="placed.node.icon"
                class="size-4 shrink-0 text-muted"
              />
              <span
                :class="['truncate text-sm font-medium text-highlighted', placed.node.state === 'removed' ? 'line-through' : '']"
                :title="placed.node.title"
              >{{ placed.node.title }}</span>
              <UIcon
                v-if="placed.node.drawer"
                name="i-lucide-panel-right-open"
                class="ms-auto size-3.5 shrink-0 text-dimmed"
              />
            </span>
            <span
              v-if="placed.node.badges.length > 0 || placed.node.state !== 'normal'"
              class="flex flex-wrap gap-1"
            >
              <UBadge
                v-if="placed.node.state !== 'normal'"
                :color="STATE_COLORS[placed.node.state]"
                :icon="STATE_ICONS[placed.node.state]"
                variant="subtle"
                size="sm"
                :label="stateLabel(placed.node.state)"
                data-xk="flow-state"
              />
              <UBadge
                v-for="(badge, index) in placed.node.badges"
                :key="index"
                :color="badge.color"
                variant="subtle"
                size="sm"
                :label="badge.text"
              />
            </span>
            <span
              v-for="(value, index) in placed.node.values"
              :key="index"
              class="flex min-w-0 justify-between gap-2 text-xs"
            >
              <span
                class="truncate text-muted"
                :title="value.label"
              >{{ value.label }}</span>
              <span
                class="truncate font-medium tabular-nums text-default"
                :title="value.text"
              >{{ value.text }}</span>
            </span>
          </component>
        </div>
      </div>

      <!-- List: the same content in a fixed order (nodes as sent, by lane). -->
      <div
        v-else
        :class="['overflow-auto', heightClass]"
        tabindex="0"
        role="region"
        :aria-labelledby="headingId"
        data-xk="flow-list"
      >
        <section
          v-for="(group, groupIndex) in list"
          :key="group.lane ?? groupIndex"
          class="mb-4 last:mb-0"
        >
          <h3
            v-if="group.title"
            class="mb-2 text-xs font-semibold tracking-wide text-muted uppercase"
          >
            {{ group.title }}
          </h3>
          <ol class="space-y-2">
            <li
              v-for="{ node, out } in group.nodes"
              :key="node.id"
              class="rounded-md border border-default p-2.5"
              data-xk="flow-list-node"
              :data-xk-node="node.id"
            >
              <div class="flex flex-wrap items-center gap-1.5">
                <UIcon
                  v-if="node.icon"
                  :name="node.icon"
                  class="size-4 text-muted"
                />
                <ULink
                  v-if="node.href"
                  :to="node.href"
                  :class="['text-sm font-medium text-primary hover:underline', node.state === 'removed' ? 'line-through' : '']"
                >
                  {{ node.title }}
                </ULink>
                <button
                  v-else-if="node.drawer"
                  type="button"
                  aria-haspopup="dialog"
                  :class="['text-sm font-medium text-primary hover:underline', node.state === 'removed' ? 'line-through' : '']"
                  @click="open(node, $event)"
                >
                  {{ node.title }}
                </button>
                <span
                  v-else
                  :class="['text-sm font-medium text-highlighted', node.state === 'removed' ? 'line-through' : '']"
                >{{ node.title }}</span>
                <UBadge
                  v-if="node.state !== 'normal'"
                  :color="STATE_COLORS[node.state]"
                  :icon="STATE_ICONS[node.state]"
                  variant="subtle"
                  size="sm"
                  :label="stateLabel(node.state)"
                />
                <UBadge
                  v-for="(badge, index) in node.badges"
                  :key="index"
                  :color="badge.color"
                  variant="subtle"
                  size="sm"
                  :label="badge.text"
                />
              </div>
              <dl
                v-if="node.values.length > 0"
                class="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs"
              >
                <template
                  v-for="(value, index) in node.values"
                  :key="index"
                >
                  <dt class="text-muted">
                    {{ value.label }}
                  </dt>
                  <dd class="text-default tabular-nums">
                    {{ value.text }}
                  </dd>
                </template>
              </dl>
              <ul
                v-if="out.length > 0"
                class="mt-1.5 space-y-0.5 text-xs text-muted"
              >
                <li
                  v-for="{ edge, target } in out"
                  :key="edge.to"
                  :class="edge.state === 'removed' ? 'line-through' : ''"
                  data-xk="flow-list-edge"
                >
                  <span aria-hidden="true">→ </span>{{ target }}<template v-if="edge.label">
                    · {{ edge.label }}
                  </template><template v-if="stateLabel(edge.state)">
                    ({{ stateLabel(edge.state) }})
                  </template>
                </li>
              </ul>
            </li>
          </ol>
        </section>
      </div>
    </template>
  </BlockCard>

  <USlideover
    v-model:open="drawerOpen"
    side="right"
    :title="shown?.drawer?.title ?? shown?.title ?? ''"
    :description="shown?.drawer?.title === undefined ? undefined : shown.title"
    :transition="transition"
    :close="{ 'aria-label': t('ui.flow.close') }"
    :content="drawerContent"
    @after:leave="afterLeave"
  >
    <template #body>
      <dl
        v-if="shown?.drawer"
        class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm"
      >
        <template
          v-for="(row, index) in shown.drawer.rows"
          :key="index"
        >
          <dt class="text-muted">
            {{ row.label }}
          </dt>
          <dd class="text-default tabular-nums break-words">
            {{ row.text }}
          </dd>
        </template>
      </dl>
    </template>
  </USlideover>
</template>
