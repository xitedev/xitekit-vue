<script setup lang="ts">
import UBreadcrumb from '@nuxt/ui/components/Breadcrumb.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import { computed } from 'vue'
import { useXitekitI18n } from '../../context'
import type { PageChrome } from '../../spec'
import { breadcrumbItems, compactBreadcrumbItems } from '../chrome'

const props = defineProps<{
  chrome?: PageChrome
}>()

const { t } = useXitekitI18n()
const items = computed(() => breadcrumbItems(props.chrome?.breadcrumbs ?? []))
const compact = computed(() => compactBreadcrumbItems(items.value))
const crumbUi = { item: 'max-w-48 sm:max-w-64' }
</script>

<template>
  <div
    v-if="items.length > 0 || chrome?.back"
    class="flex min-w-0 items-center gap-3"
    data-xk="page-nav"
  >
    <UButton
      v-if="chrome?.back"
      :to="chrome.back.href"
      icon="i-lucide-arrow-left"
      color="neutral"
      variant="ghost"
      size="sm"
      :aria-label="t('ui.action.back')"
      :ui="{ label: 'hidden sm:inline' }"
      class="max-sm:p-2.5"
      :label="t('ui.action.back')"
      data-xk="back"
    />
    <!-- UBreadcrumb renders the <nav> landmark itself; with a compact trail only one of the two is displayed. -->
    <UBreadcrumb
      v-if="items.length > 0"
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
  </div>
</template>
