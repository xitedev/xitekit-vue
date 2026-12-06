<script setup lang="ts">
import UBreadcrumb from '@nuxt/ui/components/Breadcrumb.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import { computed } from 'vue'
import { useXitekitI18n } from '../../context'
import type { PageChrome } from '../../spec'
import { breadcrumbItems, compactBreadcrumbItems } from '../chrome'

const props = defineProps<{
  chrome?: PageChrome
  /** The page title: the last crumb (and the page's <h1>), not repeated in the header. */
  title?: string
}>()

const { t } = useXitekitI18n()
const trail = computed(() => breadcrumbItems(props.chrome?.breadcrumbs ?? []))
// The current page closes the trail, unless the server's last crumb already names it.
const items = computed(() => {
  const title = props.title?.trim() ?? ''
  const last = trail.value[trail.value.length - 1]
  if (title === '' || trail.value.length === 0 || (last?.label === title && last.to === undefined)) {
    return trail.value
  }
  return [...trail.value, { label: title }]
})
const compact = computed(() => compactBreadcrumbItems(items.value))
const crumbUi = { item: 'max-w-48 sm:max-w-64' }
</script>

<template>
  <div
    class="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2"
    data-xk="page-nav"
  >
    <div class="flex min-w-0 flex-1 items-center gap-3">
      <UButton
        v-if="chrome?.back"
        :to="chrome.back.href"
        icon="i-lucide-arrow-left"
        color="neutral"
        variant="ghost"
        size="sm"
        :aria-label="t('ui.action.back')"
        :ui="{ label: 'hidden sm:inline' }"
        :label="t('ui.action.back')"
        class="max-sm:p-2.5"
        data-xk="back"
      />
      <template v-if="items.length > 0">
        <!-- The title is the trail's last crumb; the heading itself is for assistive technology. -->
        <h1
          v-if="title"
          class="sr-only"
        >
          {{ title }}
        </h1>
        <!-- UBreadcrumb renders the <nav> landmark itself; with a compact trail only one of the two is displayed. -->
        <UBreadcrumb
          :items="items"
          :aria-label="t('ui.a11y.breadcrumbs')"
          :ui="crumbUi"
          :class="compact.length < items.length ? 'hidden sm:block' : undefined"
          data-xk="breadcrumbs"
        />
        <UBreadcrumb
          v-if="compact.length < items.length"
          :items="compact"
          :aria-label="t('ui.a11y.breadcrumbs')"
          :ui="crumbUi"
          class="sm:hidden"
          data-xk="breadcrumbs-compact"
        />
      </template>
      <h1
        v-else-if="title"
        class="truncate text-base font-semibold text-highlighted"
        data-xk="page-title"
      >
        {{ title }}
      </h1>
    </div>
    <!-- Page-level commands (a table page's global commands) are teleported here. -->
    <div
      id="xk-page-actions"
      class="flex shrink-0 flex-wrap items-center justify-end gap-2 empty:hidden"
      data-xk="page-actions"
    />
  </div>
</template>
