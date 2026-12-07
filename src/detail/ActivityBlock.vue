<script setup lang="ts">
import { router } from '@inertiajs/vue3'
import UButton from '@nuxt/ui/components/Button.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import ULink from '@nuxt/ui/components/Link.vue'
import { computed, nextTick, onScopeDispose, ref, shallowRef, watch } from 'vue'
import { MAX_TIMER_MS } from '../chart/refresh'
import { usePageContext, useXitekit, useXitekitI18n } from '../context'
import { formatDateValue } from '../dashboard/cells'
import { loadActivityPage, MAX_ACTIVITY_ENTRIES, type ActivityMore } from './activity'
import BlockCard from './BlockCard.vue'
import type { DetailActivityView } from './model'

/**
 * A record's timeline (D77 `activity` block): entries newest first as the
 * server orders them, each with a dot or icon in its color, the text, who
 * and when. `href` (a checked `localHref`) leads to the full history.
 */
const props = defineProps<{
  items: readonly DetailActivityView[]
  href?: string
  /** D99: the next older page, when the server has one. */
  more?: ActivityMore
  title?: string
  description?: string
  headingTag?: 'h2' | 'h3' | 'h4'
}>()

const { t, locale } = useXitekitI18n()
const { options: plugin } = useXitekit()
const { shared } = usePageContext()

// ---- D99: older entries, in memory only --------------------------------------
const loaded = shallowRef<readonly DetailActivityView[]>([])
const cursor = ref<string>()
const busy = ref(false)
/** The last call failed (`ui.state.error`, or a 429's message); what is loaded stays. */
const failure = ref<string>()
/** D50: no retry before this (epoch ms). */
const waitUntil = ref(0)
/** A 403/404/401/419 discarded every entry of the block. */
const refused = ref<'forbidden' | 'not_found' | 'expired'>()
let controller: AbortController | undefined
let timer: ReturnType<typeof setTimeout> | undefined

/** Drops what was loaded and any answer still on its way (D99 item 5); a refusal stays until new props. */
function dropLoaded(): void {
  controller?.abort()
  controller = undefined
  clearTimeout(timer)
  loaded.value = []
  cursor.value = props.more?.cursor
  busy.value = false
  failure.value = undefined
  waitUntil.value = 0
}

function reset(): void {
  dropLoaded()
  refused.value = undefined
}
reset()
watch([() => props.items, () => props.more?.url, () => props.more?.cursor], reset)
// A page visit or another user: loaded entries go (`navigate` does not fire for a reload of the
// same page, so every completed visit counts). A partial reload of other props only drops the
// answer on its way.
onScopeDispose(
  router.on('finish', (event) => {
    const visit = event.detail.visit
    if (!visit.completed || visit.prefetch) {
      return
    }
    if (visit.only.length === 0 && visit.except.length === 0) {
      dropLoaded()
    } else if (controller !== undefined) {
      controller.abort()
      controller = undefined
      busy.value = false
    }
  }),
)
watch(() => JSON.stringify(shared.value?.user ?? null), dropLoaded)
onScopeDispose(dropLoaded)

const entries = computed<readonly DetailActivityView[]>(() => (refused.value === undefined ? [...props.items, ...loaded.value] : []))
const canLoadMore = computed(() => props.more !== undefined && cursor.value !== undefined && refused.value === undefined && entries.value.length < MAX_ACTIVITY_ENTRIES)
const waiting = computed(() => waitUntil.value > 0)
const list = ref<HTMLElement | null>(null)
const refusedNote = ref<HTMLElement | null>(null)

function holdUntil(notBefore: number): void {
  clearTimeout(timer)
  waitUntil.value = notBefore
  const left = notBefore - Date.now()
  if (left <= 0) {
    waitUntil.value = 0
    return
  }
  // A timer past 2^31-1 ms fires at once: wait in steps.
  timer = setTimeout(() => holdUntil(notBefore), Math.min(left, MAX_TIMER_MS))
}

/** The button goes away or the list grows: focus moves to the first new entry, or to the refusal, never to the page body. */
async function placeFocus(firstNew: number): Promise<void> {
  await nextTick()
  const target = refused.value !== undefined ? refusedNote.value : (list.value?.querySelectorAll<HTMLElement>('[data-xk="detail-activity-entry"]')[firstNew] ?? null)
  target?.focus()
}

async function loadMore(): Promise<void> {
  const more = props.more
  if (more === undefined || cursor.value === undefined || busy.value || waiting.value || Date.now() < waitUntil.value || refused.value !== undefined) {
    return
  }
  const current = new AbortController()
  controller = current
  busy.value = true
  failure.value = undefined
  try {
    const result = await loadActivityPage({ url: more.url, cursor: cursor.value }, { signal: current.signal })
    if (current !== controller) {
      return
    }
    switch (result.state) {
      case 'ready': {
        const room = MAX_ACTIVITY_ENTRIES - props.items.length - loaded.value.length
        const firstNew = props.items.length + loaded.value.length
        loaded.value = [...loaded.value, ...result.items.slice(0, Math.max(0, room))]
        cursor.value = result.cursor ?? undefined
        if (result.items.length > 0) {
          void placeFocus(firstNew)
        }
        break
      }
      case 'forbidden':
      case 'not_found':
        refused.value = result.state
        loaded.value = []
        void placeFocus(0)
        break
      case 'expired':
        refused.value = 'expired'
        loaded.value = []
        plugin.onSessionExpired(result.status)
        break
      case 'throttled':
        failure.value = result.message ?? t('ui.state.error')
        holdUntil(result.notBefore)
        break
      default:
        failure.value = t('ui.state.error')
    }
  } catch {
    // Aborted: new props, a visit, another user or unmount.
  } finally {
    if (current === controller) {
      busy.value = false
      controller = undefined
    }
  }
}

// Dot colors per badge color; Tailwind needs literal class names.
const DOTS: Record<string, string> = {
  primary: 'bg-primary',
  secondary: 'bg-secondary',
  success: 'bg-success',
  info: 'bg-info',
  warning: 'bg-warning',
  error: 'bg-error',
  neutral: 'bg-(--ui-border-accented)',
}
const ICONS: Record<string, string> = {
  primary: 'text-primary',
  secondary: 'text-secondary',
  success: 'text-success',
  info: 'text-info',
  warning: 'text-warning',
  error: 'text-error',
  neutral: 'text-muted',
}

function when(at: string): string {
  return formatDateValue(at, 'datetime', locale.value) ?? at
}
</script>

<template>
  <BlockCard
    :title="title"
    :description="description"
    :heading-tag="headingTag"
  >
    <p
      v-if="refused"
      ref="refusedNote"
      tabindex="-1"
      class="text-sm text-muted focus:outline-none"
      role="status"
      data-xk="detail-activity-refused"
    >
      {{ refused === 'forbidden' ? t('ui.state.forbidden') : refused === 'not_found' ? t('ui.state.not_found') : t('ui.state.error') }}
    </p>
    <ol
      v-else
      ref="list"
      class="relative space-y-4"
      :aria-busy="busy || undefined"
      data-xk="detail-activity"
    >
      <li
        v-for="(item, index) in entries"
        :key="index"
        class="relative flex gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
        tabindex="-1"
        data-xk="detail-activity-entry"
      >
        <!-- The line between markers is decorative. -->
        <span
          v-if="index < entries.length - 1"
          class="absolute top-5 bottom-[-1rem] start-[0.5625rem] w-px bg-(--ui-border)"
          aria-hidden="true"
        />
        <span
          class="relative flex size-5 shrink-0 items-center justify-center"
          aria-hidden="true"
        >
          <UIcon
            v-if="item.icon"
            :name="item.icon"
            :class="['size-4', ICONS[item.color] ?? ICONS.neutral]"
          />
          <span
            v-else
            :class="['size-2 rounded-full', DOTS[item.color] ?? DOTS.neutral]"
          />
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-sm text-highlighted break-words">
            {{ item.text }}
          </p>
          <p class="mt-0.5 text-xs text-muted">
            <span v-if="item.actor">{{ item.actor }} · </span><time :datetime="item.at">{{ when(item.at) }}</time>
          </p>
        </div>
      </li>
    </ol>
    <div
      v-if="canLoadMore"
      class="mt-4 flex flex-wrap items-center gap-3"
    >
      <UButton
        :label="failure ? t('ui.action.retry') : t('ui.detail.activity_more')"
        :aria-label="title ? `${failure ? t('ui.action.retry') : t('ui.detail.activity_more')}: ${title}` : undefined"
        :loading="busy"
        :disabled="busy || waiting"
        color="neutral"
        variant="outline"
        size="sm"
        data-xk="detail-activity-more"
        @click="loadMore"
      />
      <p
        v-if="failure"
        class="text-sm text-error"
        role="alert"
        data-xk="detail-activity-error"
      >
        {{ failure }}
      </p>
    </div>
    <template
      v-if="href"
      #footer
    >
      <ULink
        :to="href"
        class="text-sm font-medium text-primary hover:underline"
        :aria-label="title ? `${t('ui.detail.activity_all')}: ${title}` : undefined"
        data-xk="detail-activity-all"
      >
        {{ t('ui.detail.activity_all') }}
      </ULink>
    </template>
  </BlockCard>
</template>
