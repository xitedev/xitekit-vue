<script setup lang="ts">
import { useMotion } from '../../motion'
import { computed, nextTick, onMounted, ref } from 'vue'
import { useXitekitI18n } from '../../context'
import { useDarkMode } from '../colorMode'
import ThemeIcon from './ThemeIcon.vue'

/**
 * Light/dark switch: a pill track with a sun and a moon, and a raised knob
 * that slides to the active side with a soft spring (CSS transitions only,
 * none under `prefers-reduced-motion`). `role="switch"`, checked = dark.
 */
const props = withDefaults(defineProps<{
  size?: 'sm' | 'md'
  /** `icon`: just the current mode's icon, for narrow places such as the collapsed sidebar rail. */
  variant?: 'pill' | 'icon'
}>(), { size: 'sm', variant: 'pill' })

const { t } = useXitekitI18n()
const { dark, set } = useDarkMode()
// The knob springs only on a click: not from its mount position to the stored side.
const ready = ref(false)
onMounted(() => nextTick(() => requestAnimationFrame(() => (ready.value = true))))
const sizes = computed(() =>
  props.size === 'md'
    ? { track: 'h-9 w-[4.5rem]', knob: 'size-7', shift: 'translate-x-9', icon: 'size-4' }
    : { track: 'h-7 w-14', knob: 'size-5', shift: 'translate-x-7', icon: 'size-3.5' },
)
const motion = useMotion()
// A switch for the dark theme ("Toggle theme: Dark", checked while it is on);
// the tooltip names the theme shown now.
const switchName = computed(() => `${t('ui.a11y.toggle_theme')}: ${t('ui.theme.dark')}`)
const currentName = computed(() => (dark.value === undefined ? t('ui.a11y.toggle_theme') : t(dark.value ? 'ui.theme.dark' : 'ui.theme.light')))
</script>

<template>
  <button
    v-if="variant === 'icon'"
    type="button"
    role="switch"
    :aria-checked="dark === true"
    :aria-label="switchName"
    :title="currentName"
    class="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted transition-colors hover:bg-elevated hover:text-highlighted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    data-xk="theme-toggle"
    :data-state="dark === undefined ? undefined : dark ? 'dark' : 'light'"
    @click="set(!dark)"
  >
    <ThemeIcon
      :name="dark ? 'moon' : 'sun'"
      class="size-5"
    />
  </button>
  <button
    v-else
    type="button"
    role="switch"
    :aria-checked="dark === true"
    :aria-label="switchName"
    :class="[
      'relative inline-flex shrink-0 cursor-pointer items-center rounded-full bg-elevated p-1 ring-1 ring-default ring-inset',
      'shadow-[inset_0_1px_2px_rgb(0_0_0/0.12)] transition-colors duration-300 hover:bg-accented/60 motion-reduce:transition-none',
      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
      sizes.track,
    ]"
    data-xk="theme-toggle"
    :data-state="dark === undefined ? undefined : dark ? 'dark' : 'light'"
    @click="set(!dark)"
  >
    <span
      class="pointer-events-none absolute inset-0 flex items-center justify-between px-[0.45rem] text-muted"
      aria-hidden="true"
    >
      <ThemeIcon
        name="sun"
        :class="sizes.icon"
      />
      <ThemeIcon
        name="moon"
        :class="sizes.icon"
      />
    </span>
    <span
      :class="[
        'pointer-events-none relative z-10 flex items-center justify-center rounded-full bg-default text-highlighted ring-1 ring-default',
        'shadow-[0_1px_2px_rgb(0_0_0/0.15),0_4px_10px_-2px_rgb(0_0_0/0.25)]',
        ready ? motion('transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none') : undefined,
        sizes.knob,
        dark ? sizes.shift : 'translate-x-0',
        dark === undefined ? 'opacity-0' : 'opacity-100',
      ]"
      aria-hidden="true"
    >
      <ThemeIcon
        :name="dark ? 'moon' : 'sun'"
        :class="sizes.icon"
      />
    </span>
  </button>
</template>
