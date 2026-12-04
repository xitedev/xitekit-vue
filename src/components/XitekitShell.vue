<script setup lang="ts">
import UApp from '@nuxt/ui/components/App.vue'
import { en, ka, ru, uk } from '@nuxt/ui/locale'
import { computed } from 'vue'
import { providePageContext, useXitekit } from '../context'
import type { LayoutName } from '../registry'
import type { PageChrome, SharedProps } from '../spec'
import ToastBridge from '../layouts/parts/ToastBridge.vue'

const props = defineProps<{
  layout: LayoutName
  shared?: SharedProps
  chrome?: PageChrome
  title?: string
}>()

const { registry } = useXitekit()
const { translator } = providePageContext(computed(() => props.shared))

// Nuxt UI's own strings (close buttons, pagination, ...) follow the page locale.
const nuxtLocales = { en, uk, ru, ka }
const nuxtLocale = computed(() => nuxtLocales[translator.value.locale as keyof typeof nuxtLocales] ?? en)
const layoutComponent = computed(() => registry.layouts[props.layout])
</script>

<template>
  <UApp :locale="nuxtLocale">
    <ToastBridge :notify="shared?.notify" />
    <component
      :is="layoutComponent"
      v-if="layoutComponent"
      :chrome="chrome"
      :title="title"
    >
      <slot />
    </component>
    <slot v-else />
  </UApp>
</template>
