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
 * form at every width; an optional `seamMark` logo sits bare on the seam
 * between the halves (above the form on small screens). The form and the
 * mark rise in once on load (CSS only; none under `prefers-reduced-motion`).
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
// A mask image loads in CORS mode and a failed load hides the mark: a path
// or an http(s) URL only (same origin, or one that sends CORS headers).
const seamMark = computed(() => {
  const href = safeHref(auth.value.seamMark)
  return href && /^(?:\/(?!\/)|https?:\/\/)/i.test(href) ? href : undefined
})
const logo = computed(() => safeHref(auth.value.logo))
// The seam mark is the logo: no second logo beside the title or on the
// panel. Below `lg` (or without the panel) it sits above the form, unless a
// separate `logo` is given, which then shows in the header there instead.
const formBrand = computed(() => {
  if (seamMark.value) {
    return brand.value || logo.value ? { title: '', ...brand.value, logo: logo.value } : undefined
  }
  return logo.value ? { title: '', ...brand.value, logo: logo.value } : brand.value
})
// The mark is a mask, so any single-colour SVG takes the paint of its
// element: `bg-primary` (the theme gradient) or `bg-white`. The URL goes in
// a custom property; the mask classes carry the -webkit- forms too, which
// Vue would only add when patching in the browser, not in server markup.
const markStyle = computed(() => (seamMark.value ? { '--xk-mark': `url(${JSON.stringify(seamMark.value)})` } : undefined))
const MASK =
  '[mask-image:var(--xk-mark)] [-webkit-mask-image:var(--xk-mark)] [mask-size:contain] [-webkit-mask-size:contain] [mask-repeat:no-repeat] [-webkit-mask-repeat:no-repeat] [mask-position:center] [-webkit-mask-position:center] forced-color-adjust-none'
const headerLogoClass = computed(() => (seamMark.value && panel.value ? 'lg:hidden' : undefined))
const markAboveForm = computed(() => seamMark.value !== undefined && logo.value === undefined)
const panelLogo = computed(() => (seamMark.value ? undefined : safeHref(auth.value.panelLogo)))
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
            :logo-class="headerLogoClass"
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
      <UMain :class="['flex flex-1 items-start justify-center px-4 pt-6 pb-16 sm:items-center sm:px-6 sm:pt-0', seamMark && panel ? 'lg:pe-16 xl:pe-20' : '']">
        <!-- CSS @starting-style, not <Transition appear>: a hydrated
             server-rendered form must not blink out and fade in again. -->
        <div
          class="w-full max-w-sm space-y-6 transition duration-500 ease-out starting:translate-y-3 starting:opacity-0 motion-reduce:transition-none"
          data-xk="auth-content"
        >
          <div
            v-if="markAboveForm"
            :class="['flex', panel ? 'lg:hidden' : '']"
          >
            <span
              :class="['size-14 bg-primary', MASK]"
              :style="markStyle"
              aria-hidden="true"
              data-xk="auth-mark"
              :data-xk-mark="seamMark"
            />
          </div>
          <slot />
        </div>
      </UMain>
      <!-- The bare mark on the seam: one copy masked by the mark and
           painted with the gradient over the form half, one in white over
           the panel half, each clipped at the mark's centre line. -->
      <div
        v-if="seamMark && panel"
        class="pointer-events-none absolute end-0 top-1/2 z-20 hidden size-24 translate-x-1/2 -translate-y-1/2 transition duration-700 ease-out starting:scale-75 starting:opacity-0 motion-reduce:transition-none lg:block rtl:-translate-x-1/2 xl:size-28"
        aria-hidden="true"
        data-xk="auth-seam"
        :data-xk-mark="seamMark"
      >
        <span
          :class="['absolute inset-0 bg-primary [clip-path:inset(0_50%_0_0)] rtl:[clip-path:inset(0_0_0_50%)]', MASK]"
          :style="markStyle"
          data-xk="auth-seam-form"
        />
        <span
          :class="['absolute inset-0 bg-white [clip-path:inset(0_0_0_50%)] rtl:[clip-path:inset(0_50%_0_0)]', MASK]"
          :style="markStyle"
          data-xk="auth-seam-panel"
        />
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
      <div :class="['relative flex flex-1 flex-col justify-between gap-10 p-10 xl:p-14', seamMark ? 'lg:ps-20 xl:ps-24' : '']">
        <component
          :is="auth.aside"
          v-if="auth.aside"
          :brand="brand"
        />
        <template v-else>
          <!-- With a seam mark the brand shows once: the header has the title. -->
          <div
            :class="['flex items-center gap-3 text-lg font-semibold', seamMark ? 'invisible' : '']"
            :aria-hidden="seamMark ? 'true' : undefined"
          >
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
