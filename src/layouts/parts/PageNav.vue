<script setup lang="ts">
import UBreadcrumb from '@nuxt/ui/components/Breadcrumb.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import { computed } from 'vue'
import { useXitekitI18n } from '../../context'
import type { PageChrome } from '../../spec'
import { breadcrumbItems } from '../chrome'

const props = defineProps<{
  chrome?: PageChrome
}>()

const { t } = useXitekitI18n()
const items = computed(() => breadcrumbItems(props.chrome?.breadcrumbs ?? []))
</script>

<template>
  <div
    v-if="items.length > 0 || chrome?.back"
    class="flex items-center gap-3"
    data-xk="page-nav"
  >
    <UButton
      v-if="chrome?.back"
      :to="chrome.back.href"
      icon="i-lucide-arrow-left"
      color="neutral"
      variant="ghost"
      size="sm"
      data-xk="back"
    >
      {{ t('ui.action.back') }}
    </UButton>
    <!-- UBreadcrumb renders the <nav> landmark itself. -->
    <UBreadcrumb
      v-if="items.length > 0"
      :items="items"
      :aria-label="t('ui.a11y.breadcrumbs')"
      data-xk="breadcrumbs"
    />
  </div>
</template>
