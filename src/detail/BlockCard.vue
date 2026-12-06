<script setup lang="ts">
import UCard from '@nuxt/ui/components/Card.vue'

/**
 * The frame of a record page block: a card with an optional heading and
 * description above its body, the same look as the fields block. Usable on
 * its own for an app block in a custom page.
 */
defineProps<{
  title?: string
  description?: string
  /** The tag of the title: `h2` on a record page, deeper when nested. */
  headingTag?: 'h2' | 'h3' | 'h4'
}>()
</script>

<template>
  <UCard
    class="h-full"
    :ui="{ root: 'divide-y-0', header: 'pb-0 sm:pb-0', body: title || description ? 'pt-4 sm:pt-4' : undefined }"
    data-xk="detail-block"
  >
    <template
      v-if="title || description"
      #header
    >
      <component
        :is="headingTag ?? 'h2'"
        v-if="title"
        class="text-sm font-semibold text-highlighted"
      >
        {{ title }}
      </component>
      <p
        v-if="description"
        class="mt-0.5 text-sm text-muted"
      >
        {{ description }}
      </p>
    </template>
    <slot />
    <template
      v-if="$slots.footer"
      #footer
    >
      <slot name="footer" />
    </template>
  </UCard>
</template>
