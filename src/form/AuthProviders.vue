<script setup lang="ts">
import { computed } from 'vue'
import { useXitekitI18n } from '../context'
import type { Form } from '../spec'
import ProviderMark from './ProviderMark.vue'
import { authProviders } from './social'

/**
 * Sign-in buttons of an `auth.login` form's `providers`: plain links to the
 * app's own start endpoint with a full document load (never an Inertia
 * visit: the start endpoint leaves the app for the provider), after an "or"
 * divider. Nothing renders without providers.
 */
const props = defineProps<{
  form: Form
}>()

const { t } = useXitekitI18n()
const providers = computed(() => authProviders(props.form))
</script>

<template>
  <div
    v-if="providers.length > 0"
    class="space-y-4"
    data-xk="auth-providers"
  >
    <div
      class="flex items-center gap-3 text-xs text-muted"
      aria-hidden="true"
    >
      <span class="h-px flex-1 bg-(--ui-border)" />
      <span>{{ t('auth.login.or') }}</span>
      <span class="h-px flex-1 bg-(--ui-border)" />
    </div>
    <div class="grid gap-2">
      <a
        v-for="provider in providers"
        :key="provider.id"
        :href="provider.href"
        rel="nofollow"
        class="flex min-h-10 w-full items-center justify-center gap-2.5 rounded-md border border-default bg-default px-4 py-2 text-sm font-medium text-highlighted transition-colors hover:bg-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary max-sm:min-h-11"
        :data-xk-provider="provider.id"
      >
        <ProviderMark
          :id="provider.id"
          :icon="provider.icon"
        />
        <span class="truncate">{{ provider.label }}</span>
      </a>
    </div>
  </div>
</template>
