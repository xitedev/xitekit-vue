<script setup lang="ts">
import { useXitekitI18n } from '../context'

/** D115 item 2: a widget, chart or block of a type the renderer does not know: a neutral placeholder and nothing else from it. */
defineProps<{ type: string }>()
const { t } = useXitekitI18n()
</script>

<template>
  <div
    class="flex h-full items-center rounded-lg border border-dashed border-default p-4 text-sm text-muted"
    data-xk="unknown-widget"
    :data-xk-unknown-type="type"
  >
    {{ t('ui.state.unsupported') }}
  </div>
</template>
