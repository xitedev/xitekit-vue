<script setup lang="ts">
import UBadge from '@nuxt/ui/components/Badge.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import ULink from '@nuxt/ui/components/Link.vue'
import { computed, useId } from 'vue'
import { useXitekitI18n } from '../context'
import { isIconToken } from './cells'
import { readListItems, readListResponse, type ListItemView } from './listProgress'
import { useLiveWidget } from './useLiveWidget'
import WidgetLoadState from './WidgetLoadState.vue'
import WidgetStale from './WidgetStale.vue'

/**
 * A `list` widget (D119): a title and up to 50 flat rows (label, second
 * line, value under the stat rules, icon, same-origin link). Embedded
 * `items` or lazy `url`, live with `refreshMs` like a lazy stat (D110).
 * `[]` shows `ui.dashboard.list_empty`. A list that breaks the contract
 * shows `ui.state.error` and none of its rows.
 */
const props = defineProps<{
  widget: Record<string, unknown>
}>()

const { t, locale } = useXitekitI18n()
const title = computed(() => (typeof props.widget.title === 'string' && props.widget.title !== '' ? props.widget.title : undefined))
const icon = computed(() => (isIconToken(props.widget.icon) ? props.widget.icon : undefined))
const hasItems = computed(() => 'items' in props.widget)
// Only a lazy list that can show its answer loads (no title: the error state, nothing fetched).
const lazy = computed(() => props.widget.url !== undefined && !hasItems.value && title.value !== undefined)

const live = useLiveWidget(
  () => props.widget,
  () => lazy.value,
  (body) => {
    const answer = readListResponse(body)
    return answer !== undefined && readListItems(answer.items, locale.value) !== undefined ? answer : undefined
  },
)

const items = computed<ListItemView[] | undefined>(() => {
  if (title.value === undefined || live.badRefresh.value || (hasItems.value && props.widget.url !== undefined)) {
    return undefined
  }
  if (!lazy.value) {
    return hasItems.value ? readListItems(props.widget.items, locale.value) : undefined
  }
  const result = live.loaded.value
  return result.state === 'ready' ? readListItems(result.part.items, locale.value) : undefined
})
const state = computed(() => live.state.value ?? (items.value === undefined ? 'error' : undefined))
const headingId = useId()

function valueText(item: ListItemView): string {
  const value = item.value
  if (value === undefined) {
    return ''
  }
  if (value.kind === 'figure' || value.kind === 'text' || value.kind === 'badge' || value.kind === 'link') {
    return value.text
  }
  return value.kind === 'empty' ? t('ui.dashboard.no_value') : value.kind === 'unsupported' ? t('ui.state.unsupported') : '—'
}
</script>

<template>
  <section
    class="h-full rounded-lg border border-default bg-default p-4"
    :aria-labelledby="headingId"
    data-xk="list-widget"
    :data-xk-state="state"
    :data-xk-stale="live.stale.value ? '' : undefined"
    :aria-busy="state === 'loading' ? 'true' : undefined"
  >
    <div class="mb-3 flex items-center gap-2">
      <UIcon
        v-if="icon"
        :name="icon"
        class="size-5 shrink-0 text-primary"
        aria-hidden="true"
      />
      <h3
        :id="headingId"
        class="min-w-0 flex-1 truncate text-sm font-medium text-muted"
      >
        {{ title }}
      </h3>
      <WidgetStale v-if="live.stale.value" />
    </div>
    <WidgetLoadState
      v-if="state"
      :state="state"
      :message="live.message.value"
      :can-retry="live.canRetry.value && !live.badRefresh.value && lazy"
      @retry="live.retry"
    />
    <p
      v-else-if="items && items.length === 0"
      class="text-sm text-muted"
      data-xk="list-empty"
    >
      {{ t('ui.dashboard.list_empty') }}
    </p>
    <ul
      v-else-if="items"
      role="list"
      class="divide-y divide-default"
    >
      <li
        v-for="(item, index) in items"
        :key="index"
        data-xk="list-item"
      >
        <component
          :is="item.href ? ULink : 'div'"
          :to="item.href"
          :class="['flex items-center gap-3 py-2', item.href ? 'rounded-md hover:bg-elevated/50 focus-visible:outline-2 focus-visible:outline-primary' : undefined]"
        >
          <UIcon
            v-if="item.icon"
            :name="item.icon"
            class="size-4 shrink-0 text-muted"
            aria-hidden="true"
          />
          <span class="min-w-0 flex-1">
            <span class="block truncate text-sm text-highlighted">{{ item.label }}</span>
            <span
              v-if="item.description"
              class="block truncate text-xs text-muted"
            >{{ item.description }}</span>
          </span>
          <template v-if="item.value">
            <UBadge
              v-if="item.value.kind === 'badge'"
              :color="item.value.color"
              variant="subtle"
              data-xk="list-value"
            >
              {{ item.value.text }}
            </UBadge>
            <ULink
              v-else-if="item.value.kind === 'link'"
              :to="item.value.href"
              class="shrink-0 text-sm font-medium text-primary"
              data-xk="list-value"
            >
              {{ item.value.text }}
            </ULink>
            <span
              v-else
              class="shrink-0 text-sm font-medium text-highlighted tabular-nums"
              data-xk="list-value"
            >{{ valueText(item) }}</span>
          </template>
        </component>
      </li>
    </ul>
  </section>
</template>
