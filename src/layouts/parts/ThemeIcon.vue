<script setup lang="ts">
/**
 * Sun and moon drawn inline (Lucide shapes, ISC licence), so the theme
 * switch shows them without an icon collection: offline, under SSR and
 * before Iconify loads.
 */
defineProps<{ name: 'sun' | 'moon' }>()
</script>

<template>
  <svg
    class="shrink-0"
    viewBox="0 0 24 24"
    width="1em"
    height="1em"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
    :data-xk-icon="name"
  >
    <template v-if="name === 'sun'">
      <circle
        cx="12"
        cy="12"
        r="4"
      />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </template>
    <path
      v-else
      d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"
    />
  </svg>
</template>
