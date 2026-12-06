<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref } from 'vue'
import { LAYOUT_HEADING_KEY, PAGE_ACTIONS_KEY, usePageHeadingTag } from '../context'
import type { RowCommand } from '../table/commands'
import DetailCommands from './DetailCommands.vue'

/**
 * The header block of a record page: title, description and the record's
 * commands. Usable on its own in a custom page.
 *
 * Under a layout that shows the title (the last breadcrumb, D54 `breadcrumbs`)
 * the title is not repeated, and the commands move next to the breadcrumbs
 * when the layout offers its page-actions area and no other page claimed it.
 * Otherwise they stay here. Wherever they render, an action or a confirmed
 * link is a button that goes through `activate` (the confirmation stays the
 * caller's), and a plain link navigates.
 */
const props = defineProps<{
  title?: string
  description?: string
  commands?: readonly RowCommand[]
  /** Commands are disabled while another one runs or a modal is open. */
  disabled?: boolean
  /** The id of the action being run (`commandId`), shown as loading. */
  running?: string
}>()
const emit = defineEmits<{ activate: [item: RowCommand] }>()

const headingTag = usePageHeadingTag()
const layoutShowsTitle = inject(LAYOUT_HEADING_KEY, false)
const shownTitle = computed(() => (layoutShowsTitle || !props.title ? undefined : props.title))
const items = computed(() => props.commands ?? [])

const actionsArea = inject(PAGE_ACTIONS_KEY, undefined)
const actionsOwner = Symbol('detail-page-actions')
const ownsActionsArea = ref(false)
onMounted(() => {
  if (actionsArea && actionsArea.owner === undefined) {
    actionsArea.owner = actionsOwner
    ownsActionsArea.value = true
  }
})
onBeforeUnmount(() => {
  if (actionsArea?.owner === actionsOwner) actionsArea.owner = undefined
})
const actionsTarget = computed(() => (ownsActionsArea.value ? (actionsArea?.target.value ?? null) : null))
const inPageNav = computed(() => actionsTarget.value !== null)
const hasHeader = computed(() => shownTitle.value !== undefined || props.description !== undefined || (items.value.length > 0 && !inPageNav.value))
</script>

<template>
  <div
    v-if="hasHeader"
    class="flex flex-wrap items-start justify-between gap-x-4 gap-y-3"
    data-xk="detail-header"
  >
    <div class="min-w-0">
      <component
        :is="headingTag"
        v-if="shownTitle"
        class="text-xl font-semibold text-highlighted"
        data-xk="detail-title"
      >
        {{ shownTitle }}
      </component>
      <p
        v-if="description"
        :class="['text-sm text-muted', shownTitle ? 'mt-1' : undefined]"
        data-xk="detail-description"
      >
        {{ description }}
      </p>
    </div>
    <DetailCommands
      v-if="items.length > 0 && !inPageNav"
      :commands="items"
      :disabled="disabled"
      :running="running"
      @activate="emit('activate', $event)"
    />
  </div>
  <Teleport
    v-if="items.length > 0 && actionsTarget"
    :to="actionsTarget"
  >
    <DetailCommands
      :commands="items"
      :disabled="disabled"
      :running="running"
      compact
      @activate="emit('activate', $event)"
    />
  </Teleport>
</template>
