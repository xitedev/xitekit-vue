<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UCard from '@nuxt/ui/components/Card.vue'
import ULink from '@nuxt/ui/components/Link.vue'
import { computed } from 'vue'
import { useXitekitI18n } from '../context'
import { cellView, type CellLabels, type CellView } from '../dashboard/cells'
import ComponentCell from '../dashboard/ComponentCell.vue'
import TableCell from '../dashboard/TableCell.vue'
import { isEmptyView, itemClass, sectionClass, type DetailItemView, type DetailSectionView, type FieldsReveal } from './model'

/**
 * The key-value block of a record page (a D54 section): labelled values in
 * `columns` columns from `sm` up, one column on phones. Values are table
 * cells formatted as on the list; an empty value shows a dash.
 *
 * Masked values show their mask. With `reveal` the block offers a reveal
 * button per masked value; the caller owns the request and the revealed
 * text (memory only). Usable on its own in a custom page.
 */
const props = defineProps<{
  section: DetailSectionView
  reveal?: FieldsReveal
  /** The tag of the block title: `h2` on a record page, deeper when nested. */
  headingTag?: 'h2' | 'h3' | 'h4'
}>()

const { t, locale } = useXitekitI18n()
const labels = computed<CellLabels>(() => ({ yes: t('ui.common.yes'), no: t('ui.common.no') }))

function view(item: DetailItemView): CellView {
  return cellView(item.column, item.cell, locale.value, labels.value)
}

const entries = computed(() => props.section.items.map((item) => ({ item, view: view(item) })))
</script>

<template>
  <UCard
    :ui="{ root: 'divide-y-0', header: 'pb-0 sm:pb-0', body: section.title || section.description ? 'pt-4 sm:pt-4' : undefined }"
    :data-xk-section="section.id"
    data-xk="detail-fields"
  >
    <template
      v-if="section.title || section.description"
      #header
    >
      <component
        :is="headingTag ?? 'h2'"
        v-if="section.title"
        class="text-sm font-semibold text-highlighted"
      >
        {{ section.title }}
      </component>
      <p
        v-if="section.description"
        class="mt-0.5 text-sm text-muted"
      >
        {{ section.description }}
      </p>
    </template>
    <dl :class="['grid grid-cols-1 gap-x-8 gap-y-5', sectionClass(section.columns)]">
      <div
        v-for="{ item, view: shown } in entries"
        :key="item.name"
        :class="['min-w-0', itemClass(item.span)]"
        :data-xk-item="item.name"
      >
        <dt class="text-xs font-medium text-muted">
          {{ item.label }}
        </dt>
        <dd class="mt-1 text-sm text-highlighted break-words">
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
        </dd>
      </div>
    </dl>
  </UCard>
</template>
