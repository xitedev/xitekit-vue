<script setup lang="ts">
import UDrawer from '@nuxt/ui/components/Drawer.vue'
import UModal from '@nuxt/ui/components/Modal.vue'
import { computed } from 'vue'
import InlineText from '../components/InlineText.vue'
import type { ModalOptions } from '../spec'
import { dialogComponent, dialogContentGuards, dialogWidthClass, drawerDirection } from './dialog'

/**
 * Modal or drawer for a spec `ModalOptions` block (§8.7): `mode: slideover`
 * opens a UDrawer on `side`, anything else a UModal. `maxWidth`,
 * `closeOnEscape` and `closeOnClickAway` are applied; `destroyOnClose` and
 * `skipPrevious` belong to the modal stack (later); `confirmDirtyClose` is
 * applied by the modal command dialog (`ModalCommandDialog`).
 */
const props = defineProps<{
  options?: ModalOptions
  title?: string
  description?: string
  /** Read `description` as inline text (§8.2); otherwise it is plain text. */
  inlineDescription?: boolean
}>()

const open = defineModel<boolean>('open', { default: false })

const emit = defineEmits<{
  /** The dialog is about to focus its first control; `preventDefault()` keeps a focus of the listener's own. */
  openAutoFocus: [event: Event]
}>()

const kind = computed(() => dialogComponent(props.options))
// `data-xk` goes on the content element: UModal/UDrawer render no root
// element of their own, so a plain attribute on them would be dropped.
const content = computed(() => ({
  ...dialogContentGuards(props.options),
  onOpenAutoFocus: (event: Event) => emit('openAutoFocus', event),
  'data-xk': kind.value === 'modal' ? 'dialog' : 'drawer',
}))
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
  >
    <slot name="trigger" />
    <template
      v-if="description && inlineDescription"
      #description
    >
      <InlineText :text="description" />
    </template>
    <template
      v-if="$slots.default"
      #body
    >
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
  >
    <slot name="trigger" />
    <template
      v-if="description && inlineDescription"
      #description
    >
      <InlineText :text="description" />
    </template>
    <template
      v-if="$slots.default"
      #body
    >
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
