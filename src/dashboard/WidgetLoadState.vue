<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import USkeleton from '@nuxt/ui/components/Skeleton.vue'
import { useXitekitI18n } from '../context'
import type { LiveState } from './useLiveWidget'

/** What a lazy list or progress widget shows in place of its content (D56, D119). */
defineProps<{
  state: Exclude<LiveState, undefined>
  message?: string
  canRetry: boolean
}>()
const emit = defineEmits<{ retry: [] }>()
const { t } = useXitekitI18n()
const STATE_KEYS = { forbidden: 'ui.state.forbidden', not_found: 'ui.state.not_found', error: 'ui.state.error' } as const
</script>

<template>
  <div
    v-if="state === 'loading'"
    data-xk="widget-loading"
  >
    <span class="sr-only">{{ t('ui.state.loading') }}</span>
    <USkeleton class="h-6 w-full" />
  </div>
  <div
    v-else
    class="flex flex-wrap items-center gap-2"
    role="alert"
    data-xk="widget-state"
    :data-xk-state="state"
  >
    <span class="text-sm text-muted">{{ t(STATE_KEYS[state]) }}</span>
    <span
      v-if="message"
      class="text-sm text-muted"
      data-xk="widget-message"
    >{{ message }}</span>
    <UButton
      v-if="state === 'error' && canRetry"
      :label="t('ui.action.retry')"
      color="neutral"
      variant="outline"
      size="xs"
      icon="i-lucide-rotate-cw"
      data-xk="widget-retry"
      @click.prevent.stop="emit('retry')"
    />
  </div>
</template>
