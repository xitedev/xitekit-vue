<script setup lang="ts">
import UBadge from '@nuxt/ui/components/Badge.vue'
import { computed } from 'vue'
import { useXitekitI18n } from '../context'
import BlockCard from './BlockCard.vue'
import type { ChangeEvent, DetailChangeView } from './model'

/**
 * The fields one change-log entry changed (D249 `changes` block): the event
 * as a badge, then a field / before / after table. A `created` entry has no
 * before column and a `deleted` one no after column; a masked item shows
 * `ui.changes.masked` in its value cells and an empty value `ui.changes.empty`.
 * Values are display text from the server, rendered as text only.
 */
const props = defineProps<{
  event: ChangeEvent
  items: readonly DetailChangeView[]
  title?: string
  description?: string
  headingTag?: 'h2' | 'h3' | 'h4'
}>()

const { t } = useXitekitI18n()

const EVENT_COLORS = { created: 'success', updated: 'info', deleted: 'error' } as const

const before = computed(() => props.event !== 'created')
const after = computed(() => props.event !== 'deleted')
const rows = computed(() => props.items.map((item) => ({ item, old: shown(item, 'old'), new: shown(item, 'new') })))

function shown(item: DetailChangeView, side: 'old' | 'new'): { text: string; muted: boolean } {
  if (item.masked) {
    return { text: t('ui.changes.masked'), muted: true }
  }
  const value = item[side]
  return value === null ? { text: t('ui.changes.empty'), muted: true } : { text: value, muted: false }
}
</script>

<template>
  <BlockCard
    :title="title"
    :description="description"
    :heading-tag="headingTag"
  >
    <div
      class="space-y-3"
      data-xk="detail-changes-block"
      :data-xk-event="event"
    >
      <UBadge
        :color="EVENT_COLORS[event]"
        variant="subtle"
        size="sm"
        :label="t(`ui.changes.event.${event}`)"
        data-xk="changes-event"
      />
      <div
        v-if="items.length > 0"
        class="overflow-x-auto"
      >
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-default text-start text-muted">
              <th
                scope="col"
                class="py-2 pe-4 font-medium"
              >
                {{ t('ui.changes.field') }}
              </th>
              <th
                v-if="before"
                scope="col"
                class="py-2 pe-4 font-medium"
              >
                {{ t('ui.changes.before') }}
              </th>
              <th
                v-if="after"
                scope="col"
                class="py-2 font-medium"
              >
                {{ t('ui.changes.after') }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="{ item, old, new: value } in rows"
              :key="item.name"
              class="border-b border-default last:border-b-0 align-top"
              :data-xk-change="item.name"
            >
              <th
                scope="row"
                class="py-2 pe-4 font-medium text-highlighted"
              >
                {{ item.label }}
              </th>
              <td
                v-if="before"
                :class="['py-2 pe-4 break-words whitespace-pre-wrap', old.muted ? 'text-muted italic' : 'text-toned line-through decoration-error/50']"
                data-xk="change-old"
              >
                {{ old.text }}
              </td>
              <td
                v-if="after"
                :class="['py-2 break-words whitespace-pre-wrap', value.muted ? 'text-muted italic' : 'text-highlighted']"
                data-xk="change-new"
              >
                {{ value.text }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p
        v-else
        class="text-sm text-muted"
        data-xk="changes-none"
      >
        {{ t('ui.changes.empty') }}
      </p>
    </div>
  </BlockCard>
</template>
