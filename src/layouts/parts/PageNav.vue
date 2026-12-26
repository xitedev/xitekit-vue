<script setup lang="ts">
import { usePage } from '@inertiajs/vue3'
import UBadge from '@nuxt/ui/components/Badge.vue'
import UBreadcrumb from '@nuxt/ui/components/Breadcrumb.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import ULink from '@nuxt/ui/components/Link.vue'
import { computed, inject, nextTick, ref, watch } from 'vue'
import { PAGE_ACTIONS_KEY, useXitekitI18n } from '../../context'
import type { PageChrome } from '../../spec'
import { breadcrumbItems, compactBreadcrumbItems } from '../chrome'
import { pageTabs } from '../pageLinks'
import { datetimeView } from '../../datetime'
import { usePhoneScreen } from '../../screen'

import { CONTENT_ID } from './SkipLink.vue'

const props = defineProps<{
  chrome?: PageChrome
  /** The page title: the last crumb (and the page's <h1>), not repeated in the header. */
  title?: string
  /** `xk.page.tabs` (D85); only the `app` layout passes them. */
  tabs?: unknown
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
// On a phone Back is the arrow alone (its name stays in aria-label).
const phone = usePhoneScreen()

const page = usePage()
/** D88 item 4: the server's zone could not be resolved, so times are in the browser's zone, named once here. */
const fallbackZone = computed(() => datetimeView().fallbackZone)
const tabLinks = computed(() => pageTabs(props.tabs, page.url))
// On phones the bar scrolls sideways; the current tab is brought into view.
const tabBar = ref<HTMLElement | null>(null)
watch(
  () => tabLinks.value.findIndex((tab) => tab.current),
  async (index) => {
    await nextTick()
    const current = index === -1 ? undefined : tabBar.value?.querySelectorAll<HTMLElement>('[data-xk-tab]')[index]
    current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  },
  { immediate: true },
)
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
        :ui="{ label: 'hidden sm:inline', leadingIcon: 'rtl:-scale-x-100' }"
        :label="phone ? undefined : t('ui.action.back')"
        class="max-sm:p-2.5"
        data-xk="back"
      />
    </div>
  </div>
  <p
    v-if="fallbackZone"
    class="flex items-center gap-1.5 text-xs text-muted"
    data-xk="time-zone-note"
  >
    <UIcon
      name="i-lucide-clock"
      class="size-3.5 shrink-0"
    />
    <span>{{ fallbackZone }}</span>
  </p>
  <!-- D85: each tab is a page of its own, reached by a visit; the bar sits under the title and breadcrumbs. -->
  <nav
    v-if="tabLinks.length > 0"
    ref="tabBar"
    :aria-label="t('ui.a11y.page_tabs')"
    class="-mx-4 flex shrink-0 overflow-x-auto border-b border-default px-4 [scrollbar-width:none] sm:mx-0 sm:px-0"
    data-xk="page-tabs"
  >
    <ULink
      v-for="tab in tabLinks"
      :key="tab.id"
      :to="tab.href"
      :active="tab.current"
      :aria-current="tab.current ? 'page' : undefined"
      raw
      :class="[
        'relative flex shrink-0 items-center gap-1.5 px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors',
        'after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded-full',
        'focus-visible:outline-2 focus-visible:outline-primary focus-visible:-outline-offset-2',
        tab.current ? 'text-highlighted after:bg-primary' : 'text-muted hover:text-default hover:after:bg-accented',
      ]"
      :data-xk-tab="tab.id"
    >
      <UIcon
        v-if="tab.icon"
        :name="tab.icon"
        :class="['size-4 shrink-0', tab.current ? 'text-primary' : 'text-dimmed']"
      />
      <span>{{ tab.title }}</span>
      <UBadge
        v-if="tab.badge"
        :label="tab.badge.text"
        :color="tab.badge.color"
        variant="soft"
        size="sm"
        class="rounded-full"
      />
    </ULink>
  </nav>
</template>
