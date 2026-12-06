<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UChip from '@nuxt/ui/components/Chip.vue'
import { useXitekit } from '../../context'
import type { TopbarItem } from '../../spec'
import { clientActionTarget } from '../chrome'

withDefaults(defineProps<{
  items: readonly TopbarItem[]
  size?: 'md' | 'xl'
}>(), { size: 'md' })

const { options } = useXitekit()

// An unsafe `{url}` action leaves the button without a target (disabled).
function target(item: TopbarItem): { to?: string; onClick?: () => void; disabled?: boolean } {
  const resolved = clientActionTarget(item.action)
  if ('to' in resolved) {
    return { to: resolved.to }
  }
  if ('event' in resolved) {
    const event = resolved.event
    return { onClick: () => options.onClientEvent(event) }
  }
  return { disabled: true }
}
</script>

<template>
  <template
    v-for="item in items"
    :key="item.id"
  >
    <UChip
      v-if="item.badge"
      :text="item.badge.text"
      :color="(item.badge.color as never) ?? 'primary'"
      size="xl"
      inset
    >
      <UButton
        :icon="item.icon"
        :label="item.icon ? undefined : item.title ?? item.id"
        :aria-label="item.title ?? item.id"
        color="neutral"
        variant="ghost"
        :size="size"
        :data-xk-topbar="item.id"
        v-bind="target(item)"
      />
    </UChip>
    <UButton
      v-else
      :icon="item.icon"
      :label="item.icon ? undefined : item.title ?? item.id"
      :aria-label="item.title ?? item.id"
      color="neutral"
      variant="ghost"
      :size="size"
      :data-xk-topbar="item.id"
      v-bind="target(item)"
    />
  </template>
</template>
