<script setup lang="ts">
import { TOAST_ICONS } from '../../icons/defaults'
import USelect from '@nuxt/ui/components/Select.vue'
import { useToast } from '@nuxt/ui/composables/useToast'
import { computed, ref } from 'vue'
import { useXitekit, useXitekitI18n, usePageContext } from '../../context'
import { LocaleSwitchError, switchLocale } from '../locale'

withDefaults(defineProps<{ size?: 'md' | 'xl' }>(), { size: 'md' })

const { options } = useXitekit()
const { shared } = usePageContext()
const { t } = useXitekitI18n()
const toast = useToast()

const items = computed(() => (shared.value?.locales ?? []).map((locale) => ({ label: locale.label, value: locale.code })))
const pending = ref(false)

async function onChange(code: unknown): Promise<void> {
  if (typeof code !== 'string' || code === shared.value?.locale || pending.value) {
    return
  }
  pending.value = true
  try {
    await switchLocale(options.endpoints.locale, code)
  } catch (error) {
    if (error instanceof LocaleSwitchError && (error.status === 401 || error.status === 419)) {
      options.onSessionExpired(error.status)
      return
    }
    // A 429's message (D50) is shown as escaped toast text.
    const description = error instanceof LocaleSwitchError ? error.serverMessage : undefined
    toast.add({ title: t('ui.state.error'), description, color: 'error', icon: TOAST_ICONS.error })
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <USelect
    :model-value="shared?.locale"
    :items="items"
    :loading="pending"
    :aria-label="t('ui.locale.switch')"
    icon="i-lucide-languages"
    variant="ghost"
    :size="size"
    class="w-36"
    data-xk="locale-switcher"
    @update:model-value="onChange"
  />
</template>
