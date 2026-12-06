<script setup lang="ts">
import UIcon from '@nuxt/ui/components/Icon.vue'
import ULink from '@nuxt/ui/components/Link.vue'
import { useXitekitI18n } from '../context'
import { formatDateValue } from '../dashboard/cells'
import BlockCard from './BlockCard.vue'
import type { DetailActivityView } from './model'

/**
 * A record's timeline (D77 `activity` block): entries newest first as the
 * server orders them, each with a dot or icon in its color, the text, who
 * and when. `href` (a checked `localHref`) leads to the full history.
 */
defineProps<{
  items: readonly DetailActivityView[]
  href?: string
  title?: string
  description?: string
  headingTag?: 'h2' | 'h3' | 'h4'
}>()

const { t, locale } = useXitekitI18n()

// Dot colors per badge color; Tailwind needs literal class names.
const DOTS: Record<string, string> = {
  primary: 'bg-primary',
  secondary: 'bg-secondary',
  success: 'bg-success',
  info: 'bg-info',
  warning: 'bg-warning',
  error: 'bg-error',
  neutral: 'bg-(--ui-border-accented)',
}
const ICONS: Record<string, string> = {
  primary: 'text-primary',
  secondary: 'text-secondary',
  success: 'text-success',
  info: 'text-info',
  warning: 'text-warning',
  error: 'text-error',
  neutral: 'text-muted',
}

function when(at: string): string {
  return formatDateValue(at, 'datetime', locale.value) ?? at
}
</script>

<template>
  <BlockCard
    :title="title"
    :description="description"
    :heading-tag="headingTag"
  >
    <ol
      class="relative space-y-4"
      data-xk="detail-activity"
    >
      <li
        v-for="(item, index) in items"
        :key="index"
        class="relative flex gap-3"
        data-xk="detail-activity-entry"
      >
        <!-- The line between markers is decorative. -->
        <span
          v-if="index < items.length - 1"
          class="absolute top-5 bottom-[-1rem] left-[0.5625rem] w-px bg-(--ui-border)"
          aria-hidden="true"
        />
        <span
          class="relative flex size-5 shrink-0 items-center justify-center"
          aria-hidden="true"
        >
          <UIcon
            v-if="item.icon"
            :name="item.icon"
            :class="['size-4', ICONS[item.color] ?? ICONS.neutral]"
          />
          <span
            v-else
            :class="['size-2 rounded-full', DOTS[item.color] ?? DOTS.neutral]"
          />
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-sm text-highlighted break-words">
            {{ item.text }}
          </p>
          <p class="mt-0.5 text-xs text-muted">
            <span v-if="item.actor">{{ item.actor }} · </span><time :datetime="item.at">{{ when(item.at) }}</time>
          </p>
        </div>
      </li>
    </ol>
    <template
      v-if="href"
      #footer
    >
      <ULink
        :to="href"
        class="text-sm font-medium text-primary hover:underline"
        :aria-label="title ? `${t('ui.detail.activity_all')}: ${title}` : undefined"
        data-xk="detail-activity-all"
      >
        {{ t('ui.detail.activity_all') }}
      </ULink>
    </template>
  </BlockCard>
</template>
