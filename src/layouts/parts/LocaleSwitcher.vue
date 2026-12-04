<script setup lang="ts">
import USelect from '@nuxt/ui/components/Select.vue'
import { useToast } from '@nuxt/ui/composables/useToast'
import { computed, ref } from 'vue'
import { useXitekit, useXitekitI18n, usePageContext } from '../../context'
import { switchLocale } from '../locale'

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
  } catch {
    toast.add({ title: t('ui.state.error'), color: 'error' })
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
    class="w-36"
    data-xk="locale-switcher"
    @update:model-value="onChange"
  />
</template>
