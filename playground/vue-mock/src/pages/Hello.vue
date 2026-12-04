<script lang="ts">
import DefaultLayout from '../layouts/DefaultLayout.vue'

export default {
  layout: DefaultLayout,
}
</script>

<script setup lang="ts">
import { version } from '@xitedev/xitekit'

defineProps<{
  title: string
}>()
</script>

<template>
  <UContainer class="mx-auto max-w-lg py-10">
    <UCard>
      <template #header>
        <h1 class="text-xl font-semibold">
          {{ title }}
        </h1>
      </template>
      <p>
        Vue playground for the xitekit renderer {{ version }}. Spec fixtures will land here as Inertia pages.
      </p>
      <template #footer>
        <UButton>
          Continue
        </UButton>
      </template>
    </UCard>
  </UContainer>
</template>
