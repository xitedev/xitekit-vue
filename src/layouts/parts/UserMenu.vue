<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import UButton from '@nuxt/ui/components/Button.vue'
import UDropdownMenu from '@nuxt/ui/components/DropdownMenu.vue'
import { computed } from 'vue'
import { useXitekit, useXitekitI18n } from '../../context'
import { safeHref } from '../../security/href'
import { signOut } from '../session'
import type { SharedUser } from '../../spec'

const props = defineProps<{
  user: SharedUser
}>()

const { options } = useXitekit()
const { t } = useXitekitI18n()

const items = computed<DropdownMenuItem[][]>(() => [
  [{ type: 'label', label: props.user.name, description: props.user.email, avatar: avatar.value }],
  [
    {
      label: t('auth.logout'),
      icon: 'i-lucide-log-out',
      onSelect: () => signOut(options.endpoints.logout),
    },
  ],
])

const avatar = computed(() => ({ src: safeHref(props.user.avatar), alt: props.user.name }))
</script>

<template>
  <!-- In the header's right corner: the avatar, with the name from `lg` up. -->
  <UDropdownMenu
    :items="items"
    :content="{ align: 'end' }"
  >
    <UButton
      :avatar="avatar"
      :label="user.name"
      :aria-label="`${t('ui.a11y.user_menu')}: ${user.name}`"
      color="neutral"
      variant="ghost"
      trailing-icon="i-lucide-chevron-down"
      :ui="{ label: 'hidden lg:inline max-w-40 truncate', trailingIcon: 'hidden lg:inline size-4 text-dimmed' }"
      class="ms-1 max-lg:p-2"
      data-xk="user-menu"
    />
  </UDropdownMenu>
</template>
