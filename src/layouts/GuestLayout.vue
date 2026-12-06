<script setup lang="ts">
import UContainer from '@nuxt/ui/components/Container.vue'
import OfflineNotice from './parts/OfflineNotice.vue'
import SkipLink, { CONTENT_ID } from './parts/SkipLink.vue'
import UHeader from '@nuxt/ui/components/Header.vue'
import UMain from '@nuxt/ui/components/Main.vue'
import { computed } from 'vue'
import { usePageContext } from '../context'
import type { PageChrome } from '../spec'
import Brand from './parts/Brand.vue'
import Controls from './parts/Controls.vue'
import PageNav from './parts/PageNav.vue'

defineProps<{
  chrome?: PageChrome
  title?: string
}>()

const { shared } = usePageContext()
const brand = computed(() => shared.value?.layout?.brand)
</script>

<template>
  <div data-xk-layout="guest">
    <SkipLink />
    <OfflineNotice />
    <!-- #left replaces UHeader's own title link, so the only brand link is
         the one Brand renders after checking brand.href (no nested <a>). -->
    <UHeader :toggle="false">
      <template #left>
        <Brand
          v-if="brand"
          :brand="brand"
        />
        <span
          v-else-if="title"
          class="truncate font-semibold text-highlighted"
        >{{ title }}</span>
      </template>
      <template #right>
        <Controls />
      </template>
    </UHeader>
    <UMain
      :id="CONTENT_ID"
      tabindex="-1"
      class="outline-none"
    >
      <UContainer class="space-y-6 py-8">
        <PageNav :chrome="chrome" />
        <slot />
      </UContainer>
    </UMain>
  </div>
</template>
