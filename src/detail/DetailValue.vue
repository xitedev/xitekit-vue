<script setup lang="ts">
import { MEDIA_REFRESH, onMediaError as reloadPageMedia } from '../mediaRefresh'
import UButton from '@nuxt/ui/components/Button.vue'
import ULink from '@nuxt/ui/components/Link.vue'
import { computed, inject } from 'vue'
import { useXitekitI18n } from '../context'
import { cellView, type CellLabels } from '../dashboard/cells'
import ComponentCell from '../dashboard/ComponentCell.vue'
import TableCell from '../dashboard/TableCell.vue'
import { isEmptyView, type DetailItemView, type FieldsReveal } from './model'

const onMediaError = inject(MEDIA_REFRESH, reloadPageMedia)

/**
 * One value of a record page (a detail item): formatted as a table cell, a
 * dash when empty, a gallery for several media, the mask with an optional
 * reveal button for a masked value. Used by the fields block and the header
 * meta.
 */
const props = defineProps<{
  item: DetailItemView
  reveal?: FieldsReveal
}>()

const { t, locale } = useXitekitI18n()
const labels = computed<CellLabels>(() => ({ yes: t('ui.common.yes'), no: t('ui.common.no') }))
const shown = computed(() => cellView(props.item.column, props.item.cell, locale.value, labels.value))
</script>

<template>
  <div
    v-if="item.masked"
    class="inline-flex items-center gap-1"
    data-xk="cell-reveal"
    :data-xk-revealed="reveal?.shown(item) !== undefined ? 'true' : 'false'"
  >
    <span
      v-if="reveal?.shown(item) !== undefined"
      data-xk="cell-revealed"
    >{{ reveal.shown(item) }}</span>
    <TableCell
      v-else
      :view="shown"
    />
    <UButton
      v-if="reveal"
      :icon="reveal.shown(item) !== undefined ? 'i-lucide-eye-off' : 'i-lucide-eye'"
      color="neutral"
      variant="ghost"
      size="xs"
      square
      class="max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center"
      :loading="reveal.loading(item)"
      :aria-label="t(reveal.shown(item) !== undefined ? 'ui.action.hide' : 'ui.action.reveal')"
      data-xk="cell-reveal-toggle"
      @click="reveal.toggle(item)"
    />
  </div>
  <ComponentCell
    v-else-if="item.column.type === 'component'"
    :column="item.column"
    :cell="item.cell"
    :view="shown"
  />
  <!-- Media get a real gallery here; the table keeps its small thumbnails. URLs passed the cell's media check. -->
  <div
    v-else-if="shown.media && shown.media.length > 0"
    :class="['flex flex-wrap gap-2', shown.className]"
    data-xk="detail-media"
  >
    <template
      v-for="(media, index) in shown.media"
      :key="index"
    >
      <ULink
        v-if="media.kind === 'file'"
        :to="media.url"
        class="text-primary hover:underline"
        data-xk="cell-file"
      >
        {{ media.name || media.url }}
      </ULink>
      <a
        v-else
        :href="media.url"
        target="_blank"
        rel="noopener noreferrer"
        class="block overflow-hidden rounded-lg ring ring-default focus-visible:outline-2 focus-visible:outline-primary"
        :aria-label="media.name ? `${media.name}: ${t('ui.a11y.open_image', { index: index + 1 })}` : t('ui.a11y.open_image', { index: index + 1 })"
      >
        <img
          :src="media.src"
          :alt="media.name"
          loading="lazy"
          class="h-20 w-28 object-cover sm:h-24 sm:w-32"
          data-xk="cell-image"
          @error="onMediaError"
        >
      </a>
    </template>
  </div>
  <span
    v-else-if="isEmptyView(shown)"
    class="text-dimmed"
    data-xk="detail-empty"
  >—</span>
  <TableCell
    v-else
    :view="shown"
  />
</template>
