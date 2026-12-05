<script setup lang="ts">
import UBadge from '@nuxt/ui/components/Badge.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import ULink from '@nuxt/ui/components/Link.vue'
import UPopover from '@nuxt/ui/components/Popover.vue'
import { useToast } from '@nuxt/ui/composables/useToast'
import { useXitekitI18n } from '../context'
import type { CellFilter, CellView } from './cells'

/**
 * One table cell: escaped text, a badge, a safe display link, relation
 * items, media or a link button, with its decorations (prefix, suffix,
 * icon, tooltip, a copy button, a popover and a quick filter). A masked
 * cell renders its mask only (and its server `class`).
 *
 * `quickFilter` is given only where the cell's filter can be applied (a
 * table page with that filter); without it the quick filter is not offered.
 */
const props = defineProps<{
  view: CellView
  quickFilter?: (filter: CellFilter) => void
}>()

const { t } = useXitekitI18n()
const toast = useToast()

async function copy(): Promise<void> {
  const text = props.view.copy
  if (text === undefined) {
    return
  }
  try {
    await navigator.clipboard.writeText(text)
    toast.add({ title: t('ui.action.copied'), color: 'success', icon: 'i-lucide-check' })
  } catch {
    toast.add({ title: t('ui.state.error'), color: 'error', icon: 'i-lucide-triangle-alert' })
  }
}
</script>

<template>
  <span
    v-if="view.masked"
    :class="view.className"
    data-xk-masked=""
  >
    <UBadge
      v-if="view.badge && view.text !== ''"
      :color="view.color"
      variant="subtle"
    >{{ view.text }}</UBadge>
    <template v-else>{{ view.text }}</template>
  </span>
  <span
    v-else
    :class="['inline-flex flex-wrap items-center gap-1', view.className]"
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
          class="size-8 rounded object-cover"
          data-xk="cell-image"
        >
      </template>
    </template>
    <template v-else-if="view.items">
      <template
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
      </template>
    </template>
    <UBadge
      v-else-if="view.badge && view.text !== ''"
      :color="view.color"
      variant="subtle"
    >
      <span :class="view.srOnly ? 'sr-only' : undefined">{{ view.text }}</span>
    </UBadge>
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
      class="text-primary hover:underline"
    >{{ view.text }}</ULink>
    <span v-else>{{ view.text }}</span>
    <span
      v-if="view.more"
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
    <UButton
      v-if="view.copy !== undefined"
      icon="i-lucide-copy"
      color="neutral"
      variant="ghost"
      size="xs"
      square
      :aria-label="t('ui.action.copy')"
      data-xk="cell-copy"
      @click="copy"
    />
    <UPopover v-if="view.popover">
      <UButton
        icon="i-lucide-info"
        color="neutral"
        variant="ghost"
        size="xs"
        square
        :aria-label="view.popover.title ?? t('ui.table.details')"
        data-xk="cell-popover"
      />
      <template #content>
        <div
          class="max-w-xs space-y-1 p-3 text-sm"
          data-xk="cell-popover-content"
        >
          <p
            v-if="view.popover.title"
            class="font-semibold"
          >
            {{ view.popover.title }}
          </p>
          <p class="whitespace-pre-line">
            {{ view.popover.text }}
          </p>
        </div>
      </template>
    </UPopover>
    <UButton
      v-if="view.filter && quickFilter"
      icon="i-lucide-filter"
      color="neutral"
      variant="ghost"
      size="xs"
      square
      :aria-label="t('ui.table.quick_filter', { value: view.text || view.filter.value })"
      data-xk="cell-quick-filter"
      @click="quickFilter(view.filter)"
    />
  </span>
</template>
