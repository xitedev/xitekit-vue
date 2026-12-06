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
  collapsed?: boolean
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
  <UDropdownMenu
    :items="items"
    :content="{ align: 'start' }"
    data-xk="user-menu"
  >
    <UButton
      :avatar="avatar"
      :label="collapsed ? undefined : user.name"
      :aria-label="t('ui.a11y.user_menu')"
      color="neutral"
      variant="ghost"
      block
      :square="collapsed"
      :trailing-icon="collapsed ? undefined : 'i-lucide-chevrons-up-down'"
    />
  </UDropdownMenu>
</template>
