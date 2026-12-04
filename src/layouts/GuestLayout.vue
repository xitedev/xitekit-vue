<script setup lang="ts">
import UContainer from '@nuxt/ui/components/Container.vue'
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
    <UHeader
      :to="brand?.href ?? '/'"
      :title="brand?.title ?? title ?? ''"
      :toggle="false"
    >
      <template #title>
        <Brand
          v-if="brand"
          :brand="brand"
        />
        <span v-else-if="title">{{ title }}</span>
      </template>
      <template #right>
        <Controls />
      </template>
    </UHeader>
    <UMain>
      <UContainer class="space-y-6 py-8">
        <PageNav :chrome="chrome" />
        <slot />
      </UContainer>
    </UMain>
  </div>
</template>
