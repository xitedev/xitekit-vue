<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref } from 'vue'
import { LAYOUT_HEADING_KEY, PAGE_ACTIONS_KEY, usePageHeadingTag } from '../context'
import type { RowCommand } from '../table/commands'
import UBadge from '@nuxt/ui/components/Badge.vue'
import type { BadgeColor } from '../dashboard/cells'
import DetailCommands from './DetailCommands.vue'
import DetailValue from './DetailValue.vue'
import type { DetailItemView, FieldsReveal } from './model'

/**
 * The header block of a record page: title, description, the record's
 * status badge and a few key facts (D77 `status`, `meta`), and the record's
 * commands. Usable on its own in a custom page.
 *
 * With `page` (the header of the page itself, as `DetailRenderer` uses it):
 * under a layout that shows the title (the last breadcrumb) the title is not
 * repeated, and the commands move next to the breadcrumbs when the layout
 * offers its page-actions area and nothing else claimed it. Without `page`
 * (a block inside a custom page, a dialog or a drawer) the title and the
 * commands stay here.
 *
 * `commands` must come from `detailCommands` / `globalCommands`, which check
 * `localHref` and drop what may not render; the block does not re-check. Wherever they render, an action or a confirmed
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
  /** The page's own header: defer the title to the layout and claim its page-actions area. */
  page?: boolean
  status?: { text: string; color: BadgeColor }
  meta?: readonly DetailItemView[]
  /** Reveal of masked meta values, as in the fields block. */
  reveal?: FieldsReveal
}>()
const emit = defineEmits<{ activate: [item: RowCommand] }>()

// <h1>, or <h2> when the layout already shows the page title as the <h1>.
const headingTag = usePageHeadingTag()
const layoutShowsTitle = inject(LAYOUT_HEADING_KEY, false)
defineOptions({ inheritAttrs: false })
const shownTitle = computed(() => ((props.page && layoutShowsTitle) || !props.title ? undefined : props.title))
const items = computed(() => props.commands ?? [])

const actionsArea = inject(PAGE_ACTIONS_KEY, undefined)
const actionsOwner = Symbol('detail-page-actions')
const ownsActionsArea = ref(false)
onMounted(() => {
  if (props.page && actionsArea && actionsArea.owner === undefined) {
    actionsArea.owner = actionsOwner
    ownsActionsArea.value = true
  }
})
onBeforeUnmount(() => {
  if (actionsArea?.owner === actionsOwner) actionsArea.owner = undefined
})
const actionsTarget = computed(() => (ownsActionsArea.value ? (actionsArea?.target.value ?? null) : null))
const inPageNav = computed(() => actionsTarget.value !== null)
const facts = computed(() => props.meta ?? [])
const hasFacts = computed(() => props.status !== undefined || facts.value.length > 0)
const hasHeader = computed(() => shownTitle.value !== undefined || props.description !== undefined || hasFacts.value || (items.value.length > 0 && !inPageNav.value))
</script>

<template>
  <div
    v-if="hasHeader"
    v-bind="$attrs"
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
      <div
        v-if="hasFacts"
        :class="['flex flex-wrap items-center gap-x-6 gap-y-2', shownTitle || description ? 'mt-3' : undefined]"
        data-xk="detail-facts"
      >
        <UBadge
          v-if="status"
          :color="status.color"
          variant="subtle"
          data-xk="detail-status"
        >
          {{ status.text }}
        </UBadge>
        <dl
          v-if="facts.length > 0"
          class="flex flex-wrap items-center gap-x-6 gap-y-2"
        >
          <div
            v-for="item in facts"
            :key="item.name"
            class="flex min-w-0 items-baseline gap-1.5"
            :data-xk-item="item.name"
            data-xk="detail-meta"
          >
            <dt class="shrink-0 text-xs font-medium text-muted">
              {{ item.label }}
            </dt>
            <dd class="min-w-0 text-sm text-highlighted break-words">
              <DetailValue
                :item="item"
                :reveal="reveal"
              />
            </dd>
          </div>
        </dl>
      </div>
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
