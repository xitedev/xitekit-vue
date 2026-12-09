<script setup lang="ts">
import { MEDIA_REFRESH, onMediaError as reloadPageMedia } from '../mediaRefresh'
import UIcon from '@nuxt/ui/components/Icon.vue'
import { computed, inject } from 'vue'
import { useXitekitI18n } from '../context'
import BlockCard from './BlockCard.vue'
import type { DetailMediaView } from './model'

const onMediaError = inject(MEDIA_REFRESH, reloadPageMedia)

/**
 * Files and images of a record (D77 `media` block). Raster images show as a
 * gallery of thumbnails that open the image in a new tab; every other file
 * is a download link with its name and size. URLs passed the media checks
 * of `detailBody` (an app path or http(s)); nothing here builds one.
 */
const props = defineProps<{
  items: readonly DetailMediaView[]
  title?: string
  description?: string
  headingTag?: 'h2' | 'h3' | 'h4'
}>()

const { t, locale } = useXitekitI18n()
const images = computed(() => props.items.filter((item) => item.kind === 'image'))
const files = computed(() => props.items.filter((item) => item.kind === 'file').map((item) => ({ item, size: fileSize(item.size) })))

// SI units with a base of 1000, so the label matches the number.
const UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const

function fileSize(bytes: number | undefined): string | undefined {
  if (bytes === undefined) {
    return undefined
  }
  let value = bytes
  let unit = 0
  while (value >= 1000 && unit < UNITS.length - 1) {
    value /= 1000
    unit += 1
  }
  return new Intl.NumberFormat(locale.value, { style: 'unit', unit: UNITS[unit], unitDisplay: 'short', maximumFractionDigits: unit === 0 ? 0 : 1 }).format(value)
}

function fileName(item: DetailMediaView): string {
  return item.name || item.url.split(/[?#]/)[0]?.split('/').pop() || item.url
}
</script>

<template>
  <BlockCard
    :title="title"
    :description="description"
    :heading-tag="headingTag"
  >
    <div
      class="space-y-4"
      data-xk="detail-media-block"
    >
      <ul
        v-if="images.length > 0"
        class="grid grid-cols-3 gap-2 sm:grid-cols-4"
      >
        <li
          v-for="(item, index) in images"
          :key="`${index}:${item.url}`"
        >
          <a
            :href="item.url"
            target="_blank"
            rel="noopener noreferrer"
            class="block aspect-[4/3] overflow-hidden rounded-lg ring ring-default focus-visible:outline-2 focus-visible:outline-primary"
            :aria-label="item.name ? `${item.name}: ${t('ui.a11y.open_image', { index: index + 1 })}` : t('ui.a11y.open_image', { index: index + 1 })"
            data-xk="detail-media-image"
          >
            <img
              :src="item.src"
              :alt="item.name"
              loading="lazy"
              class="size-full object-cover"
              @error="onMediaError"
            >
          </a>
        </li>
      </ul>
      <ul
        v-if="files.length > 0"
        class="divide-y divide-default"
      >
        <li
          v-for="({ item, size }, index) in files"
          :key="`${index}:${item.url}`"
          class="flex items-center gap-3 py-2 first:pt-0 last:pb-0"
        >
          <UIcon
            name="i-lucide-file"
            class="size-5 shrink-0 text-muted"
            aria-hidden="true"
          />
          <a
            :href="item.url"
            target="_blank"
            rel="noopener noreferrer"
            class="min-w-0 flex-1 truncate text-sm text-primary hover:underline"
            data-xk="detail-media-file"
          >{{ fileName(item) }}</a>
          <span
            v-if="size"
            class="shrink-0 text-xs text-muted tabular-nums"
          >{{ size }}</span>
        </li>
      </ul>
    </div>
  </BlockCard>
</template>
