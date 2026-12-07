<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import { router } from '@inertiajs/vue3'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useXitekit, useXitekitI18n } from '../context'
import { brandHref } from '../layouts/chrome'
import type { SharedProps } from '../spec'
import { MOTION, useMotion } from '../motion'
import { ERROR_ICONS, errorKind, isGenericMessage, statusMessageKey, readErrorRetryAfter, readReference, readServerMessage, showsServerMessage } from './errorStatus'

/** The content of an error page, inside the shell (so the page locale applies). */
const props = defineProps<{
  status: number
  message?: string
  retryAfter?: number
  reference?: string
  shared?: SharedProps
}>()

const { t } = useXitekitI18n()
const { options } = useXitekit()
const motion = useMotion()

const status = computed(() => props.status)
const kind = computed(() => errorKind(status.value))
const icon = computed(() => ERROR_ICONS[kind.value])
const serverMessage = computed(() => {
  const text = showsServerMessage(kind.value) ? readServerMessage(props.message) : undefined
  if (text === undefined) {
    return undefined
  }
  // A reason phrase ("Not Found") or the page's own words would only repeat the heading.
  const own = [t(`ui.error.${kind.value}.title`), t(`ui.error.${kind.value}.description`), t(statusMessageKey(status.value))]
  return isGenericMessage(text, own) ? undefined : text
})
const reference = computed(() => readReference(props.reference))
const home = computed(() => brandHref(props.shared?.layout?.brand?.href) ?? '/')
const retries = computed(() => kind.value === 'throttled' || kind.value === 'server' || kind.value === 'unavailable' || kind.value === 'maintenance' || kind.value === 'offline' || kind.value === 'conflict')

// Retry-After: the countdown, then "Try again" (wall time, so a sleeping tab catches up).
const waitUntil = ref<number | undefined>()
const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | undefined
const wait = computed(() => (waitUntil.value === undefined ? 0 : Math.max(0, Math.ceil((waitUntil.value - now.value) / 1000))))

function startCountdown(): void {
  const seconds = readErrorRetryAfter(props.retryAfter, status.value)
  clearInterval(timer)
  timer = undefined
  waitUntil.value = seconds === undefined || !retries.value ? undefined : Date.now() + seconds * 1000
  now.value = Date.now()
  if (waitUntil.value !== undefined) {
    timer = setInterval(() => {
      now.value = Date.now()
      if (wait.value === 0) {
        clearInterval(timer)
        timer = undefined
        announce(t('ui.error.retry'))
      }
    }, 1000)
  }
}

// One polite live region for what changes without a page load (countdown end, "Copied").
const announcement = ref('')
function announce(text: string): void {
  announcement.value = ''
  void Promise.resolve().then(() => (announcement.value = text))
}

// Back only when this tab has somewhere to go back to.
const canGoBack = ref(false)

function reload(): void {
  if (wait.value > 0) {
    return
  }
  if (kind.value === 'offline') {
    retryOffline()
    return
  }
  router.reload()
}

// The offline page lives at the URL that failed: visiting it again is the retry (a second failure replaces this entry).
function retryOffline(): void {
  router.visit(`${window.location.pathname}${window.location.search}`, { replace: true })
}

function back(): void {
  window.history.back()
}

function signIn(): void {
  if (options.errorPages.loginUrl !== undefined) {
    router.visit(options.errorPages.loginUrl)
    return
  }
  // D127: 401 and 419 go to the app's session-expiry handling (by default a reload, so the server answers with its login page).
  options.onSessionExpired(status.value === 401 ? 401 : 419)
}

const copied = ref(false)
let copiedTimer: ReturnType<typeof setTimeout> | undefined

async function copyReference(): Promise<void> {
  if (reference.value === undefined) {
    return
  }
  try {
    await navigator.clipboard.writeText(reference.value)
    copied.value = true
    announce(t('ui.action.copied'))
    clearTimeout(copiedTimer)
    copiedTimer = setTimeout(() => (copied.value = false), 2000)
  } catch {
    // No clipboard (insecure context, denied): the reference stays on screen to copy by hand.
  }
}

// Offline: back online loads the page again by itself.
function onOnline(): void {
  if (kind.value === 'offline') {
    retryOffline()
  }
}

// Every arrival on an error page (a retry that got the same answer included) starts its own wait; only in the browser.
let stopNavigate: (() => void) | undefined
onMounted(() => {
  canGoBack.value = window.history.length > 1
  window.addEventListener('online', onOnline)
  startCountdown()
  stopNavigate = router.on('navigate', () => startCountdown())
})
onBeforeUnmount(() => {
  clearInterval(timer)
  clearTimeout(copiedTimer)
  stopNavigate?.()
  window.removeEventListener('online', onOnline)
})
watch([() => props.retryAfter, status], startCountdown)
</script>

<template>
  <main
    :class="['w-full max-w-lg text-center', motion(MOTION.enter)]"
    data-xk="error-page"
    :data-xk-status="status"
    :data-xk-kind="kind"
  >
    <div class="mx-auto flex size-16 items-center justify-center rounded-2xl bg-primary/10 ring-1 ring-primary/25 ring-inset">
      <UIcon
        :name="icon"
        class="size-8 text-primary"
        aria-hidden="true"
      />
    </div>
    <p
      v-if="status !== 0"
      class="xk-accent-text mx-auto mt-6 w-fit text-6xl font-bold tracking-tight text-highlighted tabular-nums sm:text-7xl"
      aria-hidden="true"
      data-xk="error-code"
    >
      {{ status }}
    </p>
    <h1
      :class="[status === 0 ? 'mt-6' : 'mt-3', 'text-2xl font-semibold tracking-tight text-balance text-highlighted']"
      data-xk="error-title"
    >
      <span
        v-if="status !== 0"
        class="sr-only"
      >{{ t('ui.error.code', { status }) }}: </span>{{ t(`ui.error.${kind}.title`) }}
    </h1>
    <p class="mx-auto mt-3 max-w-md text-base text-pretty text-muted">
      {{ t(`ui.error.${kind}.description`) }}
    </p>
    <p
      v-if="serverMessage"
      class="mx-auto mt-3 max-w-md min-w-0 text-sm text-pretty break-words text-toned"
      data-xk="error-message"
    >
      {{ serverMessage }}
    </p>
    <div class="mt-8 flex flex-col-reverse items-stretch justify-center gap-3 sm:flex-row sm:items-center">
      <UButton
        v-if="canGoBack && kind !== 'expired' && kind !== 'unauthorized' && kind !== 'offline'"
        color="neutral"
        variant="outline"
        size="lg"
        icon="i-lucide-arrow-left"
        :label="t('ui.error.back')"
        class="justify-center rtl:[&_svg]:-scale-x-100"
        data-xk="error-back"
        @click="back"
      />
      <UButton
        v-if="kind !== 'expired' && kind !== 'offline'"
        :to="home"
        :color="retries || kind === 'unauthorized' ? 'neutral' : 'primary'"
        :variant="retries || kind === 'unauthorized' ? 'outline' : 'solid'"
        size="lg"
        icon="i-lucide-house"
        :label="t('ui.error.home')"
        class="justify-center"
        data-xk="error-home"
      />
      <UButton
        v-if="kind === 'unauthorized' || kind === 'expired'"
        size="lg"
        icon="i-lucide-log-in"
        :label="t(kind === 'expired' ? 'ui.error.sign_in_again' : 'ui.error.sign_in')"
        class="justify-center"
        data-xk="error-sign-in"
        @click="signIn"
      />
      <UButton
        v-if="retries"
        size="lg"
        :icon="kind === 'conflict' ? 'i-lucide-refresh-cw' : 'i-lucide-rotate-cw'"
        :label="wait > 0 ? t('ui.error.retry_in', { seconds: wait }) : t(kind === 'conflict' ? 'ui.error.reload' : 'ui.error.retry')"
        :aria-disabled="wait > 0 || undefined"
        class="justify-center aria-disabled:cursor-not-allowed aria-disabled:opacity-75"
        data-xk="error-retry"
        @click="reload"
      />
    </div>
    <div
      v-if="reference"
      class="mt-8 flex flex-wrap items-center justify-center gap-1 text-xs text-muted"
      data-xk="error-reference"
    >
      <span class="min-w-0 break-all">{{ t('ui.error.reference', { reference }) }}</span>
      <UButton
        color="neutral"
        variant="ghost"
        size="xs"
        :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
        :aria-label="copied ? t('ui.action.copied') : t('ui.error.copy_reference')"
        @click="copyReference"
      />
    </div>
    <p
      class="sr-only"
      aria-live="polite"
      data-xk="error-live"
    >
      {{ announcement }}
    </p>
  </main>
</template>
