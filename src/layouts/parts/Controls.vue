<script setup lang="ts">
import { computed } from 'vue'
import { usePageContext } from '../../context'
import NotificationsBell from '../../notifications/NotificationsBell.vue'
import { layoutFlags } from '../chrome'
import LocaleSwitcher from './LocaleSwitcher.vue'
import ThemeToggle from './ThemeToggle.vue'
import Topbar from './Topbar.vue'

withDefaults(defineProps<{
  /** Render `layout.topbar` items. The auth layout has none (D15). */
  topbar?: boolean
  /**
   * Split for the app layout on narrow screens: `header` keeps only the
   * notifications bell below `lg` (the rest shows from `lg` up), `drawer`
   * renders the rest without the bell (the app layout shows it below `lg`).
   */
  part?: 'all' | 'header' | 'drawer'
}>(), {
  topbar: true,
  part: 'all',
})

const { shared } = usePageContext()
const layout = computed(() => shared.value?.layout)
const flags = computed(() => layoutFlags(layout.value, shared.value?.locales?.length ?? 0))
</script>

<template>
  <div
    :class="part === 'drawer' ? 'flex flex-wrap items-center gap-1.5' : 'flex items-center gap-1.5'"
    :data-xk="part === 'drawer' ? 'controls-drawer' : 'controls'"
  >
    <div
      v-if="topbar && layout?.topbar?.length"
      :class="part === 'header' ? 'hidden items-center gap-1.5 lg:flex' : 'contents'"
    >
      <Topbar
        :items="layout.topbar"
        :size="part === 'drawer' ? 'xl' : 'md'"
      />
    </div>
    <NotificationsBell v-if="part !== 'drawer' && topbar && layout?.showNotifications === true && shared?.user" />
    <div
      v-if="flags.showLocaleSwitcher || flags.showThemeToggle"
      :class="part === 'header' ? 'hidden items-center gap-1.5 lg:flex' : part === 'drawer' ? 'ms-auto flex items-center gap-1.5' : 'contents'"
    >
      <LocaleSwitcher
        v-if="flags.showLocaleSwitcher"
        :size="part === 'drawer' ? 'xl' : 'md'"
      />
      <!-- The app layout shows the theme switch at the foot of the sidebar instead. -->
      <ThemeToggle
        v-if="flags.showThemeToggle && part !== 'header'"
        :size="part === 'drawer' ? 'md' : 'sm'"
      />
    </div>
  </div>
</template>
