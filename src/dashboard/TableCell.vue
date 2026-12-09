<script setup lang="ts">
import { MEDIA_REFRESH, onMediaError as reloadPageMedia } from '../mediaRefresh'
import UButton from '@nuxt/ui/components/Button.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import ULink from '@nuxt/ui/components/Link.vue'
import { computed, inject } from 'vue'
import { useXitekitI18n } from '../context'
import type { CellFilter, CellView } from './cells'
import CellBadge from './CellBadge.vue'
import CellDecorations from './CellDecorations.vue'

const onMediaError = inject(MEDIA_REFRESH, reloadPageMedia)

/**
 * One table cell: escaped text, a badge, a safe display link, a relation
 * (label, chips or comma-separated items with "+N", a counter), media or a
 * link button, with its decorations (prefix, suffix, icon, tooltip, a copy
 * button, a popover and a quick filter). A masked cell renders its mask
 * only (and its server `class`), said to screen
 * readers as a hidden value.
 *
 * `quickFilter` is given only where the cell's filter can be applied (a
 * table with that filter); without it the quick filter is not offered.
 * D90: a value that is not a link becomes the filter button itself; a link
 * keeps its label and the filter is a funnel button after it.
 */
const props = defineProps<{
  view: CellView
  quickFilter?: (filter: CellFilter, label?: string) => void
}>()

const { t } = useXitekitI18n()

const valueFilter = computed(() => {
  const view = props.view
  return view.filter !== undefined && props.quickFilter !== undefined && view.text !== '' && view.href === undefined && view.items === undefined && (view.media === undefined || view.media.length === 0)
})

function applyFilter(): void {
  if (props.view.filter && props.quickFilter) {
    props.quickFilter(props.view.filter, props.view.text)
  }
}
</script>

<template>
  <span
    v-if="view.masked"
    :class="view.className"
    data-xk-masked=""
  >
    <span class="sr-only">{{ `${t('ui.a11y.masked_value')}: ` }}</span>
    <CellBadge
      v-if="view.badge && view.text !== ''"
      :text="view.text"
      :color="view.color"
    />
    <template v-else>{{ view.text }}</template>
  </span>
  <span
    v-else-if="view.unsupported"
    class="text-muted"
    data-xk="cell-unsupported"
  >{{ t('ui.state.unsupported') }}</span>
  <span
    v-else
    :class="['inline-flex items-center gap-1', view.items || view.media?.length ? 'flex-wrap' : undefined, view.className]"
    :title="view.tooltip"
  >
    <UIcon
      v-if="view.icon && !view.iconEnd"
      :name="view.icon"
      class="size-4 shrink-0 text-muted"
    />
    <span
      v-if="view.prefix"
      class="text-muted"
    >{{ view.prefix }}</span>
    <template v-if="view.media && view.media.length > 0">
      <template
        v-for="(item, index) in view.media"
        :key="index"
      >
        <ULink
          v-if="item.kind === 'file'"
          :to="item.url"
          class="text-primary hover:underline"
          data-xk="cell-file"
        >{{ item.name || item.url }}</ULink>
        <img
          v-else
          :src="item.src"
          :alt="item.name"
          loading="lazy"
          :class="['size-8 rounded object-cover', view.mediaClass]"
          data-xk="cell-image"
          @error="onMediaError"
        >
      </template>
    </template>
    <span
      v-else-if="view.items && view.chips"
      class="flex min-w-36 max-w-xs flex-wrap items-center gap-1"
      data-xk="cell-chips"
    >
      <template
        v-for="(item, index) in view.items"
        :key="index"
      >
        <ULink
          v-if="item.href"
          :to="item.href"
          raw
          class="rounded-md hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          data-xk="cell-item"
        >
          <CellBadge
            :text="item.label"
            :color="item.color"
            :variant="view.variant"
          />
        </ULink>
        <span
          v-else
          data-xk="cell-item"
        >
          <CellBadge
            :text="item.label"
            :color="item.color"
            :variant="view.variant"
          />
        </span>
      </template>
    </span>
    <template v-else-if="view.items">
      <!-- Each item keeps its comma: the cell's gap goes after it, not before. -->
      <span
        v-for="(item, index) in view.items"
        :key="index"
      >
        <ULink
          v-if="item.href"
          :to="item.href"
          class="text-primary hover:underline"
          data-xk="cell-item"
        >{{ item.label }}</ULink>
        <span
          v-else
          data-xk="cell-item"
        >{{ item.label }}</span><span v-if="index < view.items.length - 1">,</span>
      </span>
    </template>
    <button
      v-else-if="valueFilter"
      type="button"
      :class="[
        'inline-flex cursor-pointer items-center rounded-sm text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        view.badge ? 'hover:opacity-80' : 'decoration-dotted underline-offset-4 hover:underline',
        view.counter && view.zero ? 'text-muted' : undefined,
        view.counter ? 'tabular-nums' : undefined,
        view.mono ? 'font-mono text-xs' : undefined,
      ]"
      :aria-label="t('ui.table.quick_filter', { value: view.text })"
      :title="view.tooltip === undefined && view.srOnly ? view.text : undefined"
      data-xk="cell-quick-filter-value"
      @click="applyFilter"
    >
      <CellBadge
        v-if="view.badge"
        :text="view.text"
        :color="view.color"
        :variant="view.variant"
        :icon="view.badgeIcon"
        :sr-only="view.srOnly"
      />
      <template v-else>
        {{ view.text }}
      </template>
    </button>
    <CellBadge
      v-else-if="view.badge && view.text !== ''"
      :text="view.text"
      :color="view.color"
      :variant="view.variant"
      :icon="view.badgeIcon"
      :sr-only="view.srOnly"
    />
    <UButton
      v-else-if="view.href && view.button"
      :to="view.href"
      :target="view.newTab ? '_blank' : undefined"
      :rel="view.newTab ? 'noopener noreferrer' : undefined"
      :label="view.text"
      size="xs"
      variant="outline"
      color="neutral"
    />
    <ULink
      v-else-if="view.href"
      :to="view.href"
      :target="view.newTab ? '_blank' : undefined"
      :rel="view.newTab ? 'noopener noreferrer' : undefined"
      :class="[
        'hover:underline',
        view.counter && view.zero ? 'text-muted' : 'text-primary',
        view.counter ? 'tabular-nums' : undefined,
        view.mono ? 'font-mono text-xs' : undefined,
      ]"
      :data-xk="view.counter ? 'cell-counter' : undefined"
    >{{ view.text }}</ULink>
    <span
      v-else
      :class="[view.mono ? 'font-mono text-xs' : undefined, view.counter ? 'tabular-nums' : undefined, view.counter && view.zero ? 'text-muted' : undefined]"
      :data-xk="view.counter ? 'cell-counter' : undefined"
    >{{ view.text }}</span>
    <ULink
      v-if="view.more && view.moreHref"
      :to="view.moreHref"
      class="text-muted hover:text-primary hover:underline"
      data-xk="cell-more"
    >+{{ view.more }}</ULink>
    <span
      v-else-if="view.more"
      class="text-muted"
      data-xk="cell-more"
    >+{{ view.more }}</span>
    <span
      v-if="view.suffix"
      class="text-muted"
    >{{ view.suffix }}</span>
    <UIcon
      v-if="view.icon && view.iconEnd"
      :name="view.icon"
      class="size-4 shrink-0 text-muted"
    />
    <CellDecorations
      v-if="view.copy !== undefined || view.popover || (view.filter && !valueFilter)"
      :view="view"
      :quick-filter="valueFilter ? undefined : quickFilter"
    />
  </span>
</template>
