<script setup lang="ts">
import UDashboardGroup from '@nuxt/ui/components/DashboardGroup.vue'
import UDashboardNavbar from '@nuxt/ui/components/DashboardNavbar.vue'
import UDashboardPanel from '@nuxt/ui/components/DashboardPanel.vue'
import UDashboardSidebar from '@nuxt/ui/components/DashboardSidebar.vue'
import UDashboardSidebarCollapse from '@nuxt/ui/components/DashboardSidebarCollapse.vue'
import UNavigationMenu from '@nuxt/ui/components/NavigationMenu.vue'
import { computed } from 'vue'
import { usePageContext, useXitekitI18n } from '../context'
import type { PageChrome } from '../spec'
import { layoutFlags, navigationItems } from './chrome'
import Brand from './parts/Brand.vue'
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
const navigation = computed(() => navigationItems(shared.value?.menu))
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
      :collapsible="flags.collapsibleSidebar"
      :ui="{ footer: 'border-t border-default' }"
    >
      <template #header="{ collapsed }">
        <Brand
          :brand="layout?.brand"
          :compact="collapsed"
        />
      </template>
      <template #default="{ collapsed }">
        <nav :aria-label="t('ui.a11y.main_navigation')">
          <UNavigationMenu
            :items="navigation"
            :collapsed="collapsed"
            orientation="vertical"
            tooltip
            popover
            data-xk="menu"
          />
        </nav>
      </template>
      <template
        v-if="shared?.user"
        #footer="{ collapsed }"
      >
        <UserMenu
          :user="shared.user"
          :collapsed="collapsed"
        />
      </template>
    </UDashboardSidebar>

    <UDashboardPanel id="xk-main">
      <template #header>
        <UDashboardNavbar :title="title ?? ''">
          <template
            v-if="flags.collapsibleSidebar"
            #leading
          >
            <UDashboardSidebarCollapse />
          </template>
          <template #right>
            <Controls />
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
