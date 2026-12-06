<script setup lang="ts">
import { router } from '@inertiajs/vue3'
import UButton from '@nuxt/ui/components/Button.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import UChip from '@nuxt/ui/components/Chip.vue'
import UPopover from '@nuxt/ui/components/Popover.vue'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { usePageContext, useXitekit, useXitekitI18n } from '../context'
import { useCallFeedback } from '../table/callFeedback'
import { notificationsChannel, subscribeRealtime } from '../realtime'
import { loadInbox, markInbox, type InboxItem } from './inbox'
import { applyMenuBadges, clearMenuBadges, menuBadgesStamp, onAbortInboxPoll } from './menuBadges'

/**
 * The notifications bell of the app layout (§8.9), shown with
 * `layout.showNotifications: true`. The unread count is a badge on the
 * bell; the list opens in a popover with "mark all as read" and "load
 * more" (`hasMore`).
 *
 * Loading: page 1 when the bell mounts and each time the list opens; with
 * `shared.xk.notifications.pollMs`, page 1 again every `pollMs` while the
 * document is visible (never faster than 1 s, never before a 429's
 * `Retry-After`). With a realtime client (D82), event `xk.notifications.changed`
 * on `settings.channel` refetches page 1 (one in flight, one queued, at most
 * once a second); polling stays as the safety net. A notification with a
 * `url` (a `localHref`, D21) is marked read, then visited; one without is
 * only marked read. Texts are escaped. A failed load keeps what is shown;
 * a failed read mark shows an error toast and changes nothing.
 */
const { options } = useXitekit()
const { shared } = usePageContext()
const { t, locale } = useXitekitI18n()
const feedback = useCallFeedback()

const items = shallowRef<InboxItem[]>([])
const unread = ref(0)
const hasMore = ref(false)
const page = ref(1)
const loading = ref(false)
const failed = ref(false)
const open = ref(false)
let notBefore = 0
let controller: AbortController | undefined
let timer: ReturnType<typeof setInterval> | undefined

const base = computed(() => options.endpoints.notifications)
const pollMs = computed(() => {
  const value = shared.value?.notifications?.pollMs
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1000 ? value : undefined
})

async function load(more = false): Promise<void> {
  if (Date.now() < notBefore) {
    return
  }
  controller?.abort()
  const current = new AbortController()
  controller = current
  const next = more ? page.value + 1 : 1
  loading.value = true
  const startedAt = menuBadgesStamp()
  try {
    const result = await loadInbox(base.value, next, current.signal)
    if (current.signal.aborted) {
      return
    }
    if (result.state === 'ready' && result.page.menuBadges !== undefined) {
      applyMenuBadges(result.page.menuBadges, startedAt)
    } else if (result.state === 'expired' || (result.state === 'error' && result.status === 403)) {
      clearMenuBadges()
    }
    loading.value = false
    if (result.state === 'ready') {
      failed.value = false
      const known = more ? items.value.filter((item) => !result.page.items.some((fresh) => fresh.id === item.id)) : []
      items.value = [...known, ...result.page.items]
      unread.value = result.page.unreadCount
      hasMore.value = result.page.hasMore
      page.value = next
      return
    }
    failed.value = true
    if (result.state === 'throttled') {
      notBefore = result.notBefore
    } else if (result.state === 'expired') {
      // The session is gone: stop polling, so the old cookie is not sent again and again.
      expired = true
      leaveChannel?.()
      leaveChannel = undefined
      clearInterval(timer)
      timer = undefined
      options.onSessionExpired(result.status)
    }
  } catch {
    // Aborted: a newer load or the bell unmounted.
  }
}

/** A 401/419 answer: no more requests until the bell mounts again. */
let expired = false

function poll(): void {
  if (expired) {
    return
  }
  if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
    void load()
  }
}

function startPolling(): void {
  clearInterval(timer)
  timer = expired ? undefined : pollMs.value === undefined ? undefined : setInterval(poll, pollMs.value)
}

// ---- D82 realtime -----------------------------------------------------------
let leaveChannel: (() => void) | undefined
let signalTimer: ReturnType<typeof setTimeout> | undefined
let lastSignalLoad = 0

let signalInFlight = false
let signalQueued = false

/** A change signal: page 1 again, one refetch in flight, at most one waiting, at most once a second. */
function changed(): void {
  if (expired) {
    return
  }
  if (signalTimer !== undefined || signalInFlight) {
    signalQueued = true
    return
  }
  signalTimer = setTimeout(async () => {
    signalTimer = undefined
    signalInFlight = true
    lastSignalLoad = Date.now()
    try {
      await load()
    } finally {
      signalInFlight = false
      if (signalQueued) {
        signalQueued = false
        changed()
      }
    }
  }, Math.max(0, lastSignalLoad + 1000 - Date.now()))
}

function subscribe(): void {
  leaveChannel?.()
  leaveChannel = undefined
  clearTimeout(signalTimer)
  signalTimer = undefined
  signalQueued = false
  const channel = notificationsChannel(shared.value?.notifications?.channel)
  if (channel === undefined || expired || shared.value?.user == null) {
    return
  }
  leaveChannel = subscribeRealtime(options.realtime, channel, 'xk.notifications.changed', changed)
}

onMounted(() => {
  void load()
  startPolling()
  subscribe()
})
// A change of user or channel leaves the old channel.
watch(() => `${String(shared.value?.notifications?.channel)}\n${JSON.stringify(shared.value?.user ?? null)}`, subscribe)
watch(pollMs, startPolling)
watch(open, (isOpen) => {
  if (isOpen) {
    void load()
  }
})
// D75 item 3: sign-out and a change of user abort the poll on its way.
const offAbort = onAbortInboxPoll(() => {
  controller?.abort()
  loading.value = false
})
watch(
  () => JSON.stringify(shared.value?.user ?? null),
  () => {
    controller?.abort()
    loading.value = false
  },
)
onBeforeUnmount(() => {
  leaveChannel?.()
  clearTimeout(signalTimer)
  offAbort()
  clearInterval(timer)
  controller?.abort()
})

async function markRead(item: InboxItem): Promise<boolean> {
  if (item.read) {
    return true
  }
  const answer = await markInbox(base.value, { read: item.id })
  if (answer === 'refused') {
    feedback.failGeneric()
    return false
  }
  if (answer === 'network' || answer.status < 200 || answer.status >= 300) {
    feedback.failAnswer(answer)
    return false
  }
  items.value = items.value.map((entry) => (entry.id === item.id ? { ...entry, read: true } : entry))
  unread.value = Math.max(0, unread.value - 1)
  return true
}

/** Marks the notification read, then follows its link (also when the mark failed: the link still works). */
async function select(item: InboxItem): Promise<void> {
  await markRead(item)
  if (item.href !== undefined) {
    open.value = false
    router.visit(item.href)
  }
}

async function markAll(): Promise<void> {
  const answer = await markInbox(base.value, 'read-all')
  if (answer === 'refused') {
    feedback.failGeneric()
    return
  }
  if (answer === 'network' || answer.status < 200 || answer.status >= 300) {
    feedback.failAnswer(answer)
    return
  }
  items.value = items.value.map((entry) => ({ ...entry, read: true }))
  unread.value = 0
}

function when(createdAt: string): string {
  const date = new Date(createdAt)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  try {
    return new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
  } catch {
    return new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
  }
}

const badge = computed(() => (unread.value > 99 ? '99+' : String(unread.value)))
const label = computed(() => (unread.value > 0 ? `${t('ui.notifications.title')}, ${t('ui.notifications.unread', { count: unread.value })}` : t('ui.notifications.title')))
</script>

<template>
  <UPopover
    v-model:open="open"
    :content="{ align: 'end' }"
    data-xk="notifications"
  >
    <UChip
      :text="badge"
      :show="unread > 0"
      size="3xl"
      color="error"
      inset
    >
      <UButton
        icon="i-lucide-bell"
        color="neutral"
        variant="ghost"
        square
        :aria-label="label"
        data-xk="notifications-bell"
        :data-xk-unread="unread"
      />
    </UChip>
    <template #content>
      <div
        class="w-80 max-w-[calc(100vw-2rem)]"
        data-xk="notifications-panel"
      >
        <div class="flex items-center justify-between gap-2 border-b border-default px-3 py-2">
          <span class="text-sm font-semibold text-highlighted">{{ t('ui.notifications.title') }}</span>
          <UButton
            v-if="unread > 0"
            :label="t('ui.notifications.mark_all_read')"
            icon="i-lucide-check-check"
            color="neutral"
            variant="link"
            size="xs"
            data-xk="notifications-read-all"
            @click="markAll"
          />
        </div>
        <div
          v-if="items.length === 0"
          class="flex flex-col items-center gap-2 px-3 py-6 text-center text-sm text-muted"
          data-xk="notifications-empty"
        >
          <UIcon
            :name="failed ? 'i-lucide-circle-x' : 'i-lucide-bell-off'"
            class="size-6 text-dimmed"
            aria-hidden="true"
          />
          <span>{{ failed ? t('ui.state.error') : t('ui.notifications.empty') }}</span>
        </div>
        <ul
          v-else
          class="max-h-96 divide-y divide-default overflow-y-auto"
        >
          <li
            v-for="item in items"
            :key="item.id"
          >
            <button
              type="button"
              class="flex w-full gap-2 px-3 py-2 text-start hover:bg-elevated/50"
              :data-xk-notification="item.id"
              :data-xk-read="item.read ? 'true' : 'false'"
              @click="select(item)"
            >
              <span
                class="mt-1.5 size-2 shrink-0 rounded-full"
                :class="item.read ? 'bg-transparent' : 'bg-primary'"
                aria-hidden="true"
              />
              <span class="min-w-0 flex-1">
                <span
                  class="block text-sm text-highlighted"
                  :class="item.read ? 'font-normal' : 'font-medium'"
                >{{ item.title }}</span>
                <span
                  v-if="item.message"
                  class="block text-sm text-muted"
                >{{ item.message }}</span>
                <span class="block text-xs text-dimmed">{{ when(item.createdAt) }}</span>
              </span>
            </button>
          </li>
        </ul>
        <div
          v-if="hasMore"
          class="border-t border-default p-2"
        >
          <UButton
            :label="t('ui.form.load_more')"
            :loading="loading"
            color="neutral"
            variant="ghost"
            size="sm"
            block
            data-xk="notifications-more"
            @click="load(true)"
          />
        </div>
      </div>
    </template>
  </UPopover>
</template>
