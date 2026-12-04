<script setup lang="ts">
import UDrawer from '@nuxt/ui/components/Drawer.vue'
import UModal from '@nuxt/ui/components/Modal.vue'
import { computed } from 'vue'
import type { ModalOptions } from '../spec'
import { dialogComponent, dialogContentGuards, dialogWidthClass, drawerDirection } from './dialog'

/**
 * Modal or drawer for a spec `ModalOptions` block (§8.7): `mode: slideover`
 * opens a UDrawer on `side`, anything else a UModal. `maxWidth`,
 * `closeOnEscape` and `closeOnClickAway` are applied; `destroyOnClose`,
 * `skipPrevious` and `confirmDirtyClose` belong to the modal stack (later).
 */
const props = defineProps<{
  options?: ModalOptions
  title?: string
  description?: string
}>()

const open = defineModel<boolean>('open', { default: false })

const kind = computed(() => dialogComponent(props.options))
const content = computed(() => dialogContentGuards(props.options))
const widthClass = computed(() => dialogWidthClass(props.options))
</script>

<template>
  <UModal
    v-if="kind === 'modal'"
    v-model:open="open"
    :title="title"
    :description="description"
    :content="content"
    :ui="{ content: widthClass }"
    data-xk="dialog"
  >
    <slot name="trigger" />
    <template #body>
      <slot />
    </template>
    <template
      v-if="$slots.footer"
      #footer
    >
      <slot name="footer" />
    </template>
  </UModal>
  <UDrawer
    v-else
    v-model:open="open"
    :title="title"
    :description="description"
    :direction="drawerDirection(options)"
    :content="content"
    :ui="{ content: widthClass }"
    data-xk="drawer"
  >
    <slot name="trigger" />
    <template #body>
      <slot />
    </template>
    <template
      v-if="$slots.footer"
      #footer
    >
      <slot name="footer" />
    </template>
  </UDrawer>
</template>
