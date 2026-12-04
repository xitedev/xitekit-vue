<script setup lang="ts">
import UColorModeButton from '@nuxt/ui/components/color-mode/ColorModeButton.vue'
import { useXitekitI18n } from '../../context'

const { t } = useXitekitI18n()
</script>

<template>
  <UColorModeButton
    :aria-label="t('ui.a11y.toggle_theme')"
    data-xk="theme-toggle"
  />
</template>
