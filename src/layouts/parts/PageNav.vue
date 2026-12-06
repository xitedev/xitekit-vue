<script setup lang="ts">
import UBreadcrumb from '@nuxt/ui/components/Breadcrumb.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import { computed, inject } from 'vue'
import { PAGE_ACTIONS_KEY, useXitekitI18n } from '../../context'
import type { PageChrome } from '../../spec'
import { breadcrumbItems, compactBreadcrumbItems } from '../chrome'
import { CONTENT_ID } from './SkipLink.vue'

const props = defineProps<{
  chrome?: PageChrome
  /** The page title: the last crumb (and the page's <h1>), not repeated in the header. */
  title?: string
}>()

const { t } = useXitekitI18n()
const trail = computed(() => breadcrumbItems(props.chrome?.breadcrumbs ?? []))
// The current page closes the trail (`aria-current="page"`); a server crumb with the same title gives way to it.
const items = computed(() => {
  const title = props.title?.trim() ?? ''
  if (title === '' || trail.value.length === 0) return trail.value
  const last = trail.value[trail.value.length - 1]
  const before = last?.label === title ? trail.value.slice(0, -1) : trail.value
  return [...before, { label: title, active: true }]
})
const actionsArea = inject(PAGE_ACTIONS_KEY, undefined)
function setActionsTarget(el: unknown): void {
  if (actionsArea) actionsArea.target.value = el instanceof HTMLElement ? el : null
}
const compact = computed(() => compactBreadcrumbItems(items.value))
const crumbUi = { item: 'max-w-48 sm:max-w-64' }
</script>

<template>
  <div
    class="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 [&:not(:has(a,button,h1,nav))]:hidden"
    data-xk="page-nav"
  >
    <!-- A floor for the trail on phones, so page commands wrap below it rather than squeeze it away. -->
    <div class="flex min-w-0 flex-1 basis-40 items-center gap-3 sm:basis-0">
      <template v-if="items.length > 0">
        <!-- The title is the trail's last crumb; the heading itself is for assistive technology. -->
        <h1
          v-if="title"
          :id="CONTENT_ID"
          tabindex="-1"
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
        :id="CONTENT_ID"
        tabindex="-1"
        class="truncate text-base font-semibold text-highlighted outline-none"
        data-xk="page-title"
      >
        {{ title }}
      </h1>
    </div>
    <!-- Page commands first, then Back, on the side opposite the trail. -->
    <div
      v-if="actionsArea || chrome?.back"
      class="flex shrink-0 flex-wrap items-center justify-end gap-2 [&:not(:has(a,button))]:hidden"
      data-xk="page-nav-end"
    >
      <!-- A table page's global commands are teleported here (only in a layout that offers the area). -->
      <div
        v-if="actionsArea"
        :ref="setActionsTarget"
        role="group"
        :aria-label="t('ui.a11y.page_actions')"
        class="flex flex-wrap items-center justify-end gap-2 empty:hidden"
        data-xk="page-actions"
      />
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
    </div>
  </div>
</template>
