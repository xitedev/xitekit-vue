<script setup lang="ts">
import { MOTION, useMotion } from '../motion'
import OfflineNotice from './parts/OfflineNotice.vue'
import SkipLink, { CONTENT_ID } from './parts/SkipLink.vue'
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
 * form at every width. The form rises in once on load (CSS only; none under
 * `prefers-reduced-motion`). For a layout of your own, register it as the
 * `auth` layout: `defineRegistry({ layouts: { auth: MyAuthLayout } })`.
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
const logo = computed(() => safeHref(auth.value.logo))
const formBrand = computed(() => (logo.value ? { title: '', ...brand.value, logo: logo.value } : brand.value))
const panelLogo = computed(() => safeHref(auth.value.panelLogo))
const image = computed(() => safeHref(auth.value.image))
const year = new Date().getFullYear()
const motion = useMotion()
</script>

<template>
  <div
    :class="['min-h-svh bg-default', panel ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]' : '']"
    data-xk-layout="auth"
  >
    <SkipLink />
    <OfflineNotice />
    <div class="flex min-h-svh flex-col">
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
      <UMain
        :id="CONTENT_ID"
        tabindex="-1"
        class="flex flex-1 outline-none items-start justify-center px-4 pt-6 pb-16 sm:items-center sm:px-6 sm:pt-0"
      >
        <!-- CSS @starting-style, not <Transition appear>: a hydrated
             server-rendered form must not blink out and fade in again. -->
        <div
          :class="['w-full max-w-sm space-y-6', motion(MOTION.enter)]"
          data-xk="auth-content"
        >
          <slot />
        </div>
      </UMain>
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
      <div class="relative flex flex-1 flex-col justify-between gap-10 p-10 xl:p-14">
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
