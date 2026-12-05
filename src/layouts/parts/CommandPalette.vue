<script setup lang="ts">
import type { CommandPaletteGroup, CommandPaletteItem, NavigationMenuItem } from '@nuxt/ui'
import UButton from '@nuxt/ui/components/Button.vue'
import UCommandPalette from '@nuxt/ui/components/CommandPalette.vue'
import UKbd from '@nuxt/ui/components/Kbd.vue'
import UModal from '@nuxt/ui/components/Modal.vue'
import { router } from '@inertiajs/vue3'
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useXitekitI18n } from '../../context'
import { useMotion, useMotionEnabled } from '../../motion'
import { PALETTE_KEY, paletteCommands, palettePages, readRecent, rememberRecent, type PalettePage } from '../palette'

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
    out.push({ id: 'pages', label: t('ui.palette.pages'), items: pages.value.map((page) => pageItem(page, 'page')) })
  }
  return out
})

/** Closes the palette, then runs the choice, so a dialog it opens takes the focus. */
function choose(run: () => void): void {
  open.value = false
  searchTerm.value = ''
  void nextTick(run)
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

function onKeydown(event: KeyboardEvent): void {
  // An editor that handles Ctrl+K itself (a link shortcut) has already called preventDefault.
  if (event.defaultPrevented || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'k') {
    return
  }
  if (!(event.metaKey || event.ctrlKey)) {
    return
  }
  event.preventDefault()
  toggle()
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))

const ui = { content: 'top-4 sm:top-[12dvh] translate-y-0 sm:max-w-xl max-h-[min(28rem,calc(100dvh-2rem))]' }
const paletteUi = computed(() => ({
  // The highlighted item slides a hair to the side; Nuxt UI already fades its background.
  item: motion('transition-[color,translate] duration-150 motion-safe:data-highlighted:not-data-disabled:translate-x-0.5'),
}))
</script>

<template>
  <template v-if="available">
    <UButton
      type="button"
      color="neutral"
      variant="ghost"
      icon="i-lucide-search"
      :aria-label="t('ui.palette.open')"
      :title="t('ui.palette.open')"
      aria-keyshortcuts="Control+K Meta+K"
      data-xk="palette-button"
      @click="toggle"
    >
      <template #trailing>
        <span class="hidden items-center gap-0.5 lg:inline-flex">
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
    >
      <template #content>
        <UCommandPalette
          v-model:search-term="searchTerm"
          :groups="groups"
          :placeholder="t('ui.palette.placeholder')"
          :ui="paletteUi"
          :fuse="{ fuseOptions: { useTokenSearch: true } }"
          close
          class="min-h-0 flex-1"
          data-xk="palette"
          @update:open="open = $event"
        >
          <template #empty>
            {{ t('ui.state.no_results') }}
          </template>
        </UCommandPalette>
      </template>
    </UModal>
  </template>
</template>
