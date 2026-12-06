<script setup lang="ts">
import UDashboardGroup from '@nuxt/ui/components/DashboardGroup.vue'
import UDashboardNavbar from '@nuxt/ui/components/DashboardNavbar.vue'
import UDashboardPanel from '@nuxt/ui/components/DashboardPanel.vue'
import UDashboardSidebar from '@nuxt/ui/components/DashboardSidebar.vue'
import UDashboardSidebarCollapse from '@nuxt/ui/components/DashboardSidebarCollapse.vue'
import UDashboardSidebarToggle from '@nuxt/ui/components/DashboardSidebarToggle.vue'
import UChip from '@nuxt/ui/components/Chip.vue'
import UNavigationMenu from '@nuxt/ui/components/NavigationMenu.vue'
import { router, usePage } from '@inertiajs/vue3'
import { computed, onUnmounted, provide, ref } from 'vue'
import { LAYOUT_HEADING_KEY, usePageContext, useXitekitI18n } from '../context'
import type { PageChrome } from '../spec'
import { layoutFlags, navigationItems } from './chrome'
import { createPaletteRegistry, PALETTE_KEY } from './palette'
import Brand from './parts/Brand.vue'
import CommandPalette from './parts/CommandPalette.vue'
import Controls from './parts/Controls.vue'
import PageNav from './parts/PageNav.vue'
import UserMenu from './parts/UserMenu.vue'

defineProps<{
  chrome?: PageChrome
  title?: string
}>()

const { shared } = usePageContext()
const { t } = useXitekitI18n()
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
// A tap on a link or topbar item closes the drawer, also when the visit
// stays on the same URL (no `navigate`) or a client event opens something.
function closeOnPick(event: MouseEvent): void {
  if (sidebarOpen.value && event.target instanceof Element && event.target.closest('a[href], [data-xk-topbar]')) {
    sidebarOpen.value = false
  }
}
// The navbar title is the page's <h1>; page content headings start at <h2>.
provide(LAYOUT_HEADING_KEY, true)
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
      :ui="{ footer: 'flex-col items-stretch border-t border-default' }"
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
          :ui="{ link: 'max-lg:py-2.5 max-lg:text-base', childLink: 'max-lg:py-2.5 max-lg:text-base' }"
          data-xk="menu"
          @click="closeOnPick"
        />
      </template>
      <template #footer="{ collapsed }">
        <!-- Only while the drawer is open, so the desktop sidebar holds no hidden copy. -->
        <Controls
          v-if="sidebarOpen"
          part="drawer"
          class="lg:hidden"
          @click="closeOnPick"
        />
        <UserMenu
          v-if="shared?.user"
          :user="shared.user"
          :collapsed="collapsed"
        />
      </template>
    </UDashboardSidebar>

    <UDashboardPanel id="xk-main">
      <template #header>
        <UDashboardNavbar :title="title ?? ''">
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
          <template
            v-if="flags.collapsibleSidebar"
            #leading
          >
            <UDashboardSidebarCollapse />
          </template>
          <template #right>
            <CommandPalette :navigation="navigation" />
            <Controls part="header" />
          </template>
        </UDashboardNavbar>
      </template>
      <template #body>
        <PageNav :chrome="chrome" />
        <slot />
      </template>
    </UDashboardPanel>
  </UDashboardGroup>
</template>
