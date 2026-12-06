<script setup lang="ts">
import UDashboardGroup from '@nuxt/ui/components/DashboardGroup.vue'
import UDashboardNavbar from '@nuxt/ui/components/DashboardNavbar.vue'
import UDashboardPanel from '@nuxt/ui/components/DashboardPanel.vue'
import UDashboardSidebar from '@nuxt/ui/components/DashboardSidebar.vue'
import UDashboardSidebarCollapse from '@nuxt/ui/components/DashboardSidebarCollapse.vue'
import UDashboardSidebarToggle from '@nuxt/ui/components/DashboardSidebarToggle.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UChip from '@nuxt/ui/components/Chip.vue'
import UNavigationMenu from '@nuxt/ui/components/NavigationMenu.vue'
import { router, usePage } from '@inertiajs/vue3'
import { computed, onUnmounted, provide, ref } from 'vue'
import { LAYOUT_HEADING_KEY, PAGE_ACTIONS_KEY, usePageContext, useXitekitI18n } from '../context'
import type { PageChrome } from '../spec'
import { layoutFlags, navigationItems } from './chrome'
import { createPaletteRegistry, PALETTE_KEY } from './palette'
import Brand from './parts/Brand.vue'
import CommandPalette from './parts/CommandPalette.vue'
import Controls from './parts/Controls.vue'
import PageNav from './parts/PageNav.vue'
import ThemeIcon from './parts/ThemeIcon.vue'
import ThemeToggle from './parts/ThemeToggle.vue'
import { useDarkMode } from './colorMode'
import UserMenu from './parts/UserMenu.vue'

defineProps<{
  chrome?: PageChrome
  title?: string
}>()

const { shared } = usePageContext()
const { t } = useXitekitI18n()
const { dark, set: setDark } = useDarkMode()
const layout = computed(() => shared.value?.layout)
const flags = computed(() => layoutFlags(layout.value, shared.value?.locales?.length ?? 0))
const page = usePage()
const navigation = computed(() => navigationItems(shared.value?.menu, page.url))
// Below `lg` the sidebar is a drawer; it closes when a visit lands.
const sidebarOpen = ref(false)
onUnmounted(router.on('navigate', () => {
  sidebarOpen.value = false
}))
// Topbar items live in the drawer below `lg`: their badges show as a dot on the menu toggle.
const drawerHasBadge = computed(() => shared.value?.layout?.topbar?.some((item) => Boolean(item.badge)) ?? false)
/**
 * Menu look (generic, theme tokens only): a tinted pill and the highlight
 * bar (painted with the theme gradient by `themeCss`) on the active entry,
 * quiet separators, child items on a guide line, larger tap targets below
 * `lg`.
 */
const menuUi = {
  list: 'space-y-0.5',
  link: 'gap-2.5 rounded-lg py-2 before:rounded-lg data-active:before:bg-primary/10 data-active:font-semibold max-lg:py-2.5 max-lg:text-base',
  linkLeadingIcon: 'size-[1.125rem] text-dimmed group-hover:text-default group-data-active:text-primary',
  linkTrailingBadge: 'rounded-full px-1.5 font-semibold',
  childList: 'mt-0.5 ms-[1.125rem] space-y-0.5',
  childItem: 'ps-2',
  childLink: 'rounded-lg py-1.5 before:rounded-lg data-active:before:bg-primary/10 data-active:text-primary data-active:font-semibold max-lg:py-2.5 max-lg:text-base',
  separator: 'my-2 bg-border/60',
}

// A tap on a link or topbar item closes the drawer, also when the visit
// stays on the same URL (no `navigate`) or a client event opens something.
function closeOnPick(event: MouseEvent): void {
  if (sidebarOpen.value && event.target instanceof Element && event.target.closest('a[href], [data-xk-topbar]')) {
    sidebarOpen.value = false
  }
}
// The page nav carries the page's <h1>; page content headings start at <h2>.
provide(LAYOUT_HEADING_KEY, true)
provide(PAGE_ACTIONS_KEY, true)
// Pages in this layout offer their commands to the command palette.
provide(PALETTE_KEY, createPaletteRegistry())
</script>

<template>
  <UDashboardGroup
    storage="local"
    storage-key="xitekit-dashboard"
    unit="rem"
    data-xk-layout="app"
  >
    <UDashboardSidebar
      id="xk-sidebar"
      v-model:open="sidebarOpen"
      :collapsible="flags.collapsibleSidebar"
      :ui="{
        root: 'bg-elevated/30 dark:bg-elevated/20',
        header: 'border-b border-default/60',
        body: 'py-3',
        footer: 'flex-col items-stretch gap-2 border-t border-default/60 py-3',
      }"
    >
      <template #header="{ collapsed }">
        <Brand
          :brand="layout?.brand"
          :compact="collapsed"
        />
      </template>
      <template #default="{ collapsed }">
        <!-- UNavigationMenu renders the <nav> landmark itself. -->
        <UNavigationMenu
          :items="navigation"
          :collapsed="collapsed"
          :aria-label="t('ui.a11y.main_navigation')"
          orientation="vertical"
          tooltip
          popover
          highlight
          highlight-color="primary"
          :ui="menuUi"
          data-xk="menu"
          @click="closeOnPick"
        />
      </template>
      <template
        v-if="flags.collapsibleSidebar || flags.showThemeToggle || sidebarOpen"
        #footer="{ collapsed }"
      >
        <!-- Only while the drawer is open, so the desktop sidebar holds no hidden copy. -->
        <Controls
          v-if="sidebarOpen"
          part="drawer"
          class="lg:hidden"
          @click="closeOnPick"
        />
        <!-- Desktop: the theme switch lives at the foot of the menu, next to the collapse button; the rail keeps an icon switch. -->
        <div
          v-if="flags.collapsibleSidebar || flags.showThemeToggle"
          :class="['hidden items-center gap-2 lg:flex', collapsed ? 'flex-col' : 'justify-between']"
          data-xk="sidebar-footer"
        >
          <template v-if="flags.showThemeToggle">
            <UButton
              v-if="collapsed"
              type="button"
              role="switch"
              color="neutral"
              variant="ghost"
              square
              :aria-checked="dark === true"
              :aria-label="t('ui.a11y.toggle_theme')"
              :title="t('ui.a11y.toggle_theme')"
              class="text-muted"
              data-xk="theme-toggle"
              @click="setDark(!dark)"
            >
              <ThemeIcon
                :name="dark ? 'moon' : 'sun'"
                class="size-5"
              />
            </UButton>
            <ThemeToggle v-else />
          </template>
          <UDashboardSidebarCollapse
            v-if="flags.collapsibleSidebar"
            :aria-label="t('ui.menu.collapse')"
            :title="t('ui.menu.collapse')"
            square
            class="text-muted"
            data-xk="sidebar-collapse"
          />
        </div>
      </template>
    </UDashboardSidebar>

    <UDashboardPanel id="xk-main">
      <template #header>
        <!-- The title is the breadcrumbs' last crumb (PageNav), not repeated here. -->
        <UDashboardNavbar :ui="{ left: 'min-w-0 flex-1' }">
          <template #toggle>
            <UChip
              :show="drawerHasBadge"
              inset
              class="lg:hidden"
            >
              <UDashboardSidebarToggle
                data-xk="menu-toggle"
                :aria-description="drawerHasBadge ? t('ui.a11y.menu_has_news') : undefined"
              />
            </UChip>
          </template>
          <!-- The search sits where a header title would be; the functional icons and the user stay on the right. -->
          <template #left>
            <CommandPalette :navigation="navigation" />
          </template>
          <template #right>
            <Controls part="header" />
            <UserMenu
              v-if="shared?.user"
              :user="shared.user"
            />
          </template>
        </UDashboardNavbar>
      </template>
      <template #body>
        <PageNav
          :chrome="chrome"
          :title="title"
        />
        <slot />
      </template>
    </UDashboardPanel>
  </UDashboardGroup>
</template>
