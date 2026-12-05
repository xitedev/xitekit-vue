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
}>(), {
  topbar: true,
})

const { shared } = usePageContext()
const layout = computed(() => shared.value?.layout)
const flags = computed(() => layoutFlags(layout.value, shared.value?.locales?.length ?? 0))
</script>

<template>
  <div
    class="flex items-center gap-1.5"
    data-xk="controls"
  >
    <Topbar
      v-if="topbar && layout?.topbar?.length"
      :items="layout.topbar"
    />
    <NotificationsBell v-if="topbar && layout?.showNotifications === true && shared?.user" />
    <LocaleSwitcher v-if="flags.showLocaleSwitcher" />
    <ThemeToggle v-if="flags.showThemeToggle" />
  </div>
</template>
