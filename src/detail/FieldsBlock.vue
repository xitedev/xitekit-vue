<script setup lang="ts">
import BlockCard from './BlockCard.vue'
import DetailValue from './DetailValue.vue'
import { itemClass, sectionClass, type DetailSectionView, type FieldsReveal } from './model'

/**
 * The key-value block of a record page (a D54 section or a D77 `fields`
 * block): labelled values in `columns` columns from `sm` up, one column on
 * phones. Values are table cells formatted as on the list; an empty value
 * shows a dash.
 *
 * Masked values show their mask. With `reveal` the block offers a reveal
 * button per masked value; the caller owns the request and the revealed
 * text (memory only). Usable on its own in a custom page.
 */
defineProps<{
  section: DetailSectionView
  reveal?: FieldsReveal
  /** The tag of the block title: `h2` on a record page, deeper when nested. */
  headingTag?: 'h2' | 'h3' | 'h4'
}>()
</script>

<template>
  <BlockCard
    :title="section.title"
    :description="section.description"
    :heading-tag="headingTag"
    :data-xk-section="section.id"
    data-xk="detail-fields"
  >
    <dl :class="['grid grid-cols-1 gap-x-8 gap-y-5', sectionClass(section.columns)]">
      <div
        v-for="item in section.items"
        :key="item.name"
        :class="['min-w-0', itemClass(item.span)]"
        :data-xk-item="item.name"
      >
        <dt class="text-xs font-medium text-muted">
          {{ item.label }}
        </dt>
        <dd class="mt-1 text-sm text-highlighted break-words">
          <DetailValue
            :item="item"
            :reveal="reveal"
          />
        </dd>
      </div>
    </dl>
  </BlockCard>
</template>
