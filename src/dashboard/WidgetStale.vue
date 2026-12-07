<script setup lang="ts">
import UIcon from '@nuxt/ui/components/Icon.vue'
import { useXitekitI18n } from '../context'

/** D110: a refresh failed; the shown content stays, marked stale (not by colour alone). */
const { t } = useXitekitI18n()
</script>

<template>
  <span
    class="inline-flex items-center gap-1 text-xs text-warning"
    data-xk="widget-stale"
  ><UIcon
    name="i-lucide-clock-alert"
    class="size-3.5"
    aria-hidden="true"
  />{{ t('ui.dashboard.stale') }}</span>
</template>
