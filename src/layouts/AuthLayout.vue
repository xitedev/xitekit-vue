<script setup lang="ts">
import UMain from '@nuxt/ui/components/Main.vue'
import { computed } from 'vue'
import { useXitekit, usePageContext } from '../context'
import { safeHref } from '../security/href'
import type { PageChrome } from '../spec'
import Brand from './parts/Brand.vue'
import Controls from './parts/Controls.vue'

/**
 * Sign-in, sign-up, password reset and 2FA pages: the form on one side and,
 * from `lg` up, a brand panel on the other (`createXitekit({ auth })`:
 * light logo, tagline, description, image, or a component of your own),
 * painted with the theme's `--xk-primary-gradient` (solid primary without
 * one) and a faint dot pattern. The brand (with `auth.logo`) stays above the
 * form at every width; an optional `seamMark` badge sits on the seam
 * between the halves (above the form on small screens). The form and the
 * badge rise in once on load (CSS only; none under `prefers-reduced-motion`).
 */
defineProps<{
  chrome?: PageChrome
  title?: string
}>()

const { shared } = usePageContext()
const { options } = useXitekit()
const brand = computed(() => shared.value?.layout?.brand)
const auth = computed(() => options.auth ?? {})
const panel = computed(() => auth.value.panel !== false)
const formBrand = computed(() => {
  const logo = safeHref(auth.value.logo)
  return brand.value && logo ? { ...brand.value, logo } : brand.value
})
const panelLogo = computed(() => safeHref(auth.value.panelLogo))
const seamMark = computed(() => safeHref(auth.value.seamMark))
const image = computed(() => safeHref(auth.value.image))
const year = new Date().getFullYear()
</script>

<template>
  <div
    :class="['min-h-svh bg-default', panel ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]' : '']"
    data-xk-layout="auth"
  >
    <div class="relative flex min-h-svh flex-col">
      <div class="flex items-center justify-between gap-4 p-4 sm:px-6">
        <div class="min-w-0">
          <Brand
            v-if="formBrand"
            :brand="formBrand"
            large
          />
        </div>
        <!-- The auth layout has no app navigation: locale switcher and
             theme toggle only; `topbar` is invalid with `kind: "auth"`. -->
        <Controls
          class="shrink-0"
          :topbar="false"
        />
      </div>
      <UMain class="flex flex-1 items-start justify-center px-4 pt-6 pb-16 sm:items-center sm:px-6 sm:pt-0">
        <!-- CSS @starting-style, not <Transition appear>: a hydrated
             server-rendered form must not blink out and fade in again. -->
        <div
          class="w-full max-w-sm space-y-6 transition duration-500 ease-out starting:translate-y-3 starting:opacity-0 motion-reduce:transition-none"
          data-xk="auth-content"
        >
          <div
            v-if="seamMark"
            :class="['flex', panel ? 'lg:hidden' : '']"
          >
            <span class="flex size-14 items-center justify-center rounded-2xl bg-default shadow-lg ring-1 ring-default">
              <img
                :src="seamMark"
                alt=""
                class="size-8"
                data-xk="auth-mark"
              >
            </span>
          </div>
          <slot />
        </div>
      </UMain>
      <div
        v-if="seamMark && panel"
        class="absolute top-1/2 right-0 z-20 hidden translate-x-1/2 -translate-y-1/2 lg:block"
        data-xk="auth-seam"
      >
        <span
          class="flex size-24 items-center justify-center rounded-[1.75rem] bg-default shadow-[0_20px_50px_-12px_rgb(0_0_0/0.45),0_0_60px_-10px_var(--ui-primary)] ring-1 ring-default transition duration-700 ease-out starting:scale-75 starting:opacity-0 motion-reduce:transition-none"
        >
          <img
            :src="seamMark"
            alt=""
            class="size-14"
          >
        </span>
      </div>
    </div>
    <aside
      v-if="panel"
      class="relative hidden overflow-hidden bg-primary text-(--xk-primary-foreground,#fff) lg:flex lg:flex-col"
      :style="{ backgroundImage: 'var(--xk-primary-gradient, none)' }"
      data-xk="auth-panel"
    >
      <div
        class="pointer-events-none absolute inset-0 [background-image:radial-gradient(rgb(255_255_255/0.16)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]"
        aria-hidden="true"
      />
      <!-- Dark mode's primary is a light shade: dim it so the text keeps its contrast. -->
      <div
        class="pointer-events-none absolute inset-0 dark:bg-black/35"
        aria-hidden="true"
      />
      <div
        class="pointer-events-none absolute -top-32 -right-24 size-[28rem] rounded-full bg-white/15 blur-3xl"
        aria-hidden="true"
      />
      <div :class="['relative flex flex-1 flex-col justify-between gap-10 p-10 xl:p-14', seamMark ? 'lg:pl-20 xl:pl-24' : '']">
        <component
          :is="auth.aside"
          v-if="auth.aside"
          :brand="brand"
        />
        <template v-else>
          <div class="flex items-center gap-3 text-lg font-semibold">
            <img
              v-if="panelLogo"
              :src="panelLogo"
              alt=""
              class="h-9 w-auto max-w-40"
            >
            <span v-if="brand?.title">{{ brand.title }}</span>
          </div>
          <div class="max-w-md space-y-4">
            <p
              v-if="auth.tagline"
              class="text-3xl leading-tight font-semibold tracking-tight text-balance xl:text-4xl"
              data-xk="auth-tagline"
            >
              {{ auth.tagline }}
            </p>
            <p
              v-if="auth.description"
              class="text-base opacity-80"
            >
              {{ auth.description }}
            </p>
          </div>
          <img
            v-if="image"
            :src="image"
            alt=""
            class="w-full max-w-xl rounded-2xl shadow-2xl ring-1 ring-white/20"
          >
          <p class="text-sm opacity-60">
            {{ brand?.title ? `© ${year} ${brand.title}` : `© ${year}` }}
          </p>
        </template>
      </div>
    </aside>
  </div>
</template>
