<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import UBadge from '@nuxt/ui/components/Badge.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UDropdownMenu from '@nuxt/ui/components/DropdownMenu.vue'
import { usePage } from '@inertiajs/vue3'
import { computed } from 'vue'
import { useXitekit, useXitekitI18n } from '../../context'
import { safeHref } from '../../security/href'
import { userMenuGroups } from '../pageLinks'
import { signOut } from '../session'
import type { SharedUser } from '../../spec'

const props = defineProps<{
  user: SharedUser
  /** `xk.userMenu` (D86): when sent, it replaces the host's links. */
  menu?: unknown
}>()

const { options } = useXitekit()
const { t, translator } = useXitekitI18n()

const page = usePage()

// D86: the server's entries win; without them the host links
// (`createXitekit({ userMenu })`), checked at start-up, where a label that
// is a dictionary key is translated and any other is text.
const groups = computed<DropdownMenuItem[][]>(() => {
  const server = userMenuGroups(props.menu, page.url)
  if (server !== undefined) {
    return server.map((group) =>
      group.map((link) => ({
        label: link.title,
        icon: link.icon,
        to: link.href,
        active: link.current,
        badge: link.badge,
        'aria-current': link.current ? 'page' : undefined,
        'data-xk-user-link': link.href,
      })),
    )
  }
  const links = options.userMenu.map((item) => ({ label: translator.value.has(item.label) ? t(item.label) : item.label, icon: item.icon, to: item.href, 'data-xk-user-link': item.href }))
  return links.length > 0 ? [links] : []
})

const items = computed<DropdownMenuItem[][]>(() => [
  [{ type: 'label', label: props.user.name, description: props.user.email, avatar: avatar.value }],
  ...groups.value,
  [
    {
      label: t('auth.logout'),
      icon: 'i-lucide-log-out',
      onSelect: () => signOut(options.endpoints.logout),
    },
  ],
])

// Without a picture a person icon, not initials: initials would be visible text missing from the button's name (WCAG 2.5.3).
const avatar = computed(() => {
  const src = safeHref(props.user.avatar)
  return src ? { src, alt: props.user.name } : { icon: 'i-lucide-user' }
})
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
    <template #item-trailing="{ item }">
      <UBadge
        v-if="item.badge"
        :label="item.badge.text"
        :color="item.badge.color"
        variant="soft"
        size="sm"
        class="rounded-full"
      />
    </template>
  </UDropdownMenu>
</template>
