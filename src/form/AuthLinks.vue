<script setup lang="ts">
import ULink from '@nuxt/ui/components/Link.vue'
import { computed } from 'vue'
import { useXitekitI18n } from '../context'
import type { Form } from '../spec'
import { authLinks } from './authLinks'

/**
 * Secondary links of an `auth.*` preset form ("Forgot password?",
 * "Create an account"), D21. Navigation only: an app path is an Inertia
 * link, an external `https://` link a plain anchor.
 */
const props = defineProps<{
  form: Form
}>()

const { t } = useXitekitI18n()
const links = computed(() => authLinks(props.form))
</script>

<template>
  <div
    v-if="links.length > 0"
    class="flex flex-wrap items-center justify-between gap-2 text-sm"
    data-xk="auth-links"
  >
    <ULink
      v-for="link in links"
      :key="link.name"
      :to="link.href"
      :external="link.external"
      class="font-medium text-primary hover:underline"
      :data-xk-auth-link="link.name"
    >
      {{ t(link.labelKey) }}
    </ULink>
  </div>
</template>
