<script setup lang="ts">
import { useXitekitI18n } from '../../context'

/**
 * "Skip to content": the first focusable element of a layout. It moves focus
 * to the layout's `#xk-content` target (the page heading or the `<main>`), or
 * to an empty start mark when the page has neither, without changing the URL
 * (a hash would add a history entry and a visit-less URL to the page state).
 */
const { t } = useXitekitI18n()

function skip(): void {
  const target = document.getElementById(CONTENT_ID) ?? document.querySelector<HTMLElement>('[data-xk="content-start"]')
  target?.focus()
}
</script>

<script lang="ts">
/** The id of the element a layout marks as the start of its content. */
export const CONTENT_ID = 'xk-content'
</script>

<template>
  <a
    :href="`#${CONTENT_ID}`"
    class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:start-2 focus:z-[100] focus:rounded-md focus:bg-default focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-highlighted focus:shadow-lg focus:ring-2 focus:ring-primary"
    data-xk="skip-link"
    @click.prevent="skip"
  >{{ t('ui.a11y.skip_to_content') }}</a>
</template>
