<script setup lang="ts">
import UBadge from '@nuxt/ui/components/Badge.vue'
import UCard from '@nuxt/ui/components/Card.vue'
import ULink from '@nuxt/ui/components/Link.vue'
import { XitekitShell, readSharedProps, version } from '@xitedev/xitekit'
import { computed } from 'vue'

type FixtureRoute = {
  path: string
  fixture: string
  kind: string
  preset: string | null
  title: string | null
}

const props = defineProps<{
  routes: FixtureRoute[]
  xk?: unknown
  errors?: Record<string, string | string[]>
}>()

const shared = computed(() => readSharedProps(props.xk))
</script>

<template>
  <XitekitShell
    layout="app"
    :shared="shared"
    title="Playground"
  >
    <UCard>
      <template #header>
        <h1 class="text-lg font-semibold text-highlighted">
          xitekit {{ version }} · spec fixtures
        </h1>
        <p class="mt-1 text-sm text-muted">
          Every page below is a fixture from vendor/xitekit-spec rendered by the Xitekit page component.
        </p>
      </template>
      <ul class="divide-y divide-default">
        <li
          v-for="route in routes"
          :key="route.path"
          class="flex items-center justify-between gap-4 py-2"
        >
          <ULink
            :to="route.path"
            class="font-medium"
          >
            {{ route.path }}
          </ULink>
          <span class="flex items-center gap-2 text-sm text-muted">
            <span class="hidden sm:inline">{{ route.fixture }}</span>
            <UBadge
              :label="route.preset ?? route.kind"
              variant="subtle"
              color="neutral"
            />
          </span>
        </li>
      </ul>
    </UCard>
  </XitekitShell>
</template>
