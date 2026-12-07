<script setup lang="ts">
import type { CommandPaletteGroup, CommandPaletteItem, NavigationMenuItem } from '@nuxt/ui'
import UButton from '@nuxt/ui/components/Button.vue'
import UCommandPalette from '@nuxt/ui/components/CommandPalette.vue'
import UKbd from '@nuxt/ui/components/Kbd.vue'
import UModal from '@nuxt/ui/components/Modal.vue'
import { router } from '@inertiajs/vue3'
import { computed, inject, onBeforeUnmount, onMounted, ref } from 'vue'
import { useXitekit, useXitekitI18n } from '../../context'
import { useMotion, useMotionEnabled } from '../../motion'
import { usePaletteSearch, type PaletteSearchResult } from '../paletteSearch'
import { PALETTE_KEY, paletteCommands, palettePages, readRecent, rememberRecent, type PalettePage } from '../palette'

/** Results per group (`fuse.resultLimit`); Nuxt UI cuts every group there. */
const PALETTE_RESULT_LIMIT = 50
/** Pages listed before a search starts, recent ones included. */
const OPEN_PAGES = 5

const props = defineProps<{
  navigation: NavigationMenuItem[][]
}>()

const { t } = useXitekitI18n()
const motion = useMotion()
const motionOn = useMotionEnabled()
const registry = inject(PALETTE_KEY, undefined)

const open = ref(false)
const searchTerm = ref('')
const recent = ref<string[]>([])
const transition = ref(motionOn)

const { options } = useXitekit()
// D79: server results, after the renderer's own groups; never stored.
const search = usePaletteSearch(open, searchTerm)

function runResult(result: PaletteSearchResult): void {
  if ('url' in result.action) {
    router.visit(result.action.url)
  } else {
    options.onClientEvent(result.action.event)
  }
}

const pages = computed(() => palettePages(props.navigation))
const commands = computed(() => (registry ? paletteCommands(registry) : []))
const available = computed(() => pages.value.length > 0 || commands.value.length > 0)

function visit(page: PalettePage): void {
  rememberRecent(page.id)
  if (page.external || page.target === '_blank') {
    if (page.target === '_blank') {
      window.open(page.href, '_blank', 'noopener,noreferrer')
    } else {
      window.location.assign(page.href)
    }
    return
  }
  router.visit(page.href)
}

function pageItem(page: PalettePage, prefix: string): CommandPaletteItem {
  const item: CommandPaletteItem = {
    id: `${prefix}:${page.id}`,
    label: page.label,
    icon: page.icon ?? (page.external ? 'i-lucide-external-link' : 'i-lucide-file'),
    onSelect: () => choose(() => visit(page)),
  }
  if (page.path.length > 0) {
    item.suffix = page.path.join(' / ')
  }
  return item
}

const groups = computed<CommandPaletteGroup[]>(() => {
  const out: CommandPaletteGroup[] = []
  const byId = new Map(pages.value.map((page) => [page.id, page]))
  const recentPages = recent.value.map((id) => byId.get(id)).filter((page): page is PalettePage => page !== undefined)
  // Recent items only before a search: while searching, each page is listed once.
  if (recentPages.length > 0) {
    out.push({
      id: 'recent',
      label: t('ui.palette.recent'),
      items: recentPages.map((page) => pageItem(page, 'recent')),
      ignoreFilter: true,
      postFilter: (term, items) => (term ? [] : items),
    })
  }
  if (commands.value.length > 0) {
    out.push({
      id: 'commands',
      label: t('ui.palette.commands'),
      items: commands.value.map((command) => {
        const item: CommandPaletteItem = {
          id: `command:${command.id}`,
          label: command.label,
          icon: command.icon ?? 'i-lucide-zap',
          disabled: command.disabled === true,
          onSelect: () => choose(command.run),
        }
        if (command.description) {
          item.description = command.description
        }
        return item
      }),
    })
  }
  if (pages.value.length > 0) {
    // On open, a few pages only (recent ones first, then the menu's first entries); the whole menu once a search starts.
    const shown = new Set(recentPages.map((page) => `page:${page.id}`))
    const room = Math.max(0, OPEN_PAGES - recentPages.length)
    out.push({
      id: 'pages',
      label: t('ui.palette.pages'),
      items: pages.value.map((page) => pageItem(page, 'page')),
      postFilter: (term, items) => (term ? items : items.filter((item) => !shown.has(String(item.id))).slice(0, room)),
    })
  }
  for (const module of search.modules.value) {
    const items: CommandPaletteItem[] = module.items.map((result) => {
      const item: CommandPaletteItem = {
        id: `server:${module.id}:${result.id}`,
        label: result.title,
        icon: result.icon ?? module.icon ?? 'i-lucide-search',
        onSelect: () => choose(() => runResult(result)),
      }
      if (result.subtitle) {
        item.suffix = result.subtitle
      }
      return item
    })
    // The server already matched the term: its results are not filtered again. Nuxt UI cuts every
    // group at `resultLimit` (50), so pages that grew past it continue in groups without a label.
    for (let start = 0; start < items.length; start += PALETTE_RESULT_LIMIT) {
      const chunk: CommandPaletteGroup = { id: `server:${module.id}:${start}`, items: items.slice(start, start + PALETTE_RESULT_LIMIT), ignoreFilter: true }
      if (start === 0) {
        chunk.label = module.title
      }
      out.push(chunk)
    }
    if (module.cursor !== undefined) {
      out.push({ id: `server-more:${module.id}`, ignoreFilter: true, items: [{
        id: `server:${module.id}:more`,
        label: t('ui.form.load_more'),
        icon: 'i-lucide-chevron-down',
        // Stays open: only the asked module grows.
        onSelect: (event: Event) => {
          event.preventDefault()
          search.loadMore(module.id)
        },
      }] })
    }
  }
  return out
})

let pending: (() => void) | undefined
let pendingTimer: ReturnType<typeof setTimeout> | undefined

/** Runs the choice once the palette has left, so a dialog it opens keeps the focus. */
function runPending(): void {
  clearTimeout(pendingTimer)
  const run = pending
  pending = undefined
  run?.()
}

function choose(run: () => void): void {
  pending = run
  open.value = false
  searchTerm.value = ''
  // `after:leave` normally comes first; the timer covers a close without an animation event.
  pendingTimer = setTimeout(runPending, transition.value ? 400 : 0)
}

function toggle(): void {
  if (!available.value) {
    return
  }
  if (!open.value) {
    recent.value = readRecent()
    // Nuxt UI's modal animation has no reduced-motion variant: it is switched off here instead.
    transition.value = motionOn && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  }
  open.value = !open.value
}

let apple = false

/** Another dialog (a confirmation, a modal form) is open: the palette stays out of its way. */
function otherDialogOpen(): boolean {
  return document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]') !== null
}

function onKeydown(event: KeyboardEvent): void {
  // An editor that handles Ctrl+K itself (a link shortcut) has already called preventDefault.
  if (event.defaultPrevented || event.altKey || event.shiftKey || !available.value) {
    return
  }
  // `code` keeps the chord working on Cyrillic and other non-Latin layouts.
  if (event.code !== 'KeyK' && event.key.toLowerCase() !== 'k') {
    return
  }
  // On Apple platforms Ctrl+K is the text fields' kill-line key: only Cmd+K opens the palette.
  if (!(event.metaKey || (event.ctrlKey && !apple))) {
    return
  }
  if (!open.value && otherDialogOpen()) {
    return
  }
  event.preventDefault()
  if (!event.repeat) {
    toggle()
  }
}

onMounted(() => {
  apple = /Mac|iPhone|iPad/.test(window.navigator.platform || window.navigator.userAgent)
  window.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  clearTimeout(pendingTimer)
})

const ui = { content: 'top-4 sm:top-[12dvh] translate-y-0 sm:max-w-xl max-h-[min(28rem,calc(100dvh-2rem))]' }
// The label is the button's name at every width (WCAG 2.5.3: the name holds the visible text, shortcut included).
const searchUi = { label: 'max-lg:sr-only truncate font-normal' }
const paletteUi = computed(() => ({
  // The highlighted item slides a hair to the side; Nuxt UI already fades its background.
  item: motion('transition-[color,background-color,translate] duration-150 motion-safe:data-highlighted:not-data-disabled:translate-x-0.5'),
}))
</script>

<template>
  <template v-if="available">
    <!-- A search field look from `lg` up, an icon on phones; either way it opens the palette. -->
    <UButton
      type="button"
      color="neutral"
      variant="ghost"
      icon="i-lucide-search"
      :label="t('ui.palette.open')"
      aria-haspopup="dialog"
      :aria-expanded="open"
      aria-keyshortcuts="Control+K Meta+K"
      :ui="searchUi"
      class="lg:w-full lg:max-w-sm lg:bg-elevated/50 lg:ring lg:ring-inset lg:ring-default lg:text-muted lg:hover:bg-elevated"
      data-xk="palette-button"
      @click="toggle"
    >
      <template #trailing>
        <span class="ms-auto hidden items-center gap-0.5 lg:inline-flex">
          <!-- `meta` reads ⌘ on macOS and Ctrl elsewhere. -->
          <UKbd value="meta" />
          <UKbd value="K" />
        </span>
      </template>
    </UButton>
    <UModal
      v-model:open="open"
      :title="t('ui.palette.open')"
      :transition="transition"
      :ui="ui"
      @after:leave="runPending"
    >
      <template #content>
        <UCommandPalette
          v-model:search-term="searchTerm"
          :groups="groups"
          :placeholder="t('ui.palette.placeholder')"
          :loading="search.loading.value"
          :ui="paletteUi"
          :fuse="{ resultLimit: PALETTE_RESULT_LIMIT, fuseOptions: { useTokenSearch: true } }"
          close
          class="min-h-0 flex-1"
          data-xk="palette"
          @update:open="open = $event"
        >
          <template #empty>
            <span role="status">{{ t('ui.state.no_results') }}</span>
          </template>
        </UCommandPalette>
      </template>
    </UModal>
  </template>
</template>
