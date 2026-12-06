import type { NavigationMenuItem } from '@nuxt/ui'
import { getCurrentInstance, onBeforeUnmount, inject, shallowRef, type InjectionKey, type ShallowRef } from 'vue'

/** A command the open page offers in the command palette. */
export interface PaletteCommand {
  /** Unique within the page, e.g. `table:create`. */
  id: string
  label: string
  icon?: string
  description?: string
  disabled?: boolean
  run: () => void
}

/** A menu link the palette can open. */
export interface PalettePage {
  /** The menu entry id. */
  id: string
  label: string
  /** The parent groups, outermost first. */
  path: string[]
  icon?: string
  href: string
  external: boolean
  target?: string
}

export interface PaletteRegistry {
  readonly sources: ShallowRef<ReadonlyArray<() => readonly PaletteCommand[]>>
}

export const PALETTE_KEY: InjectionKey<PaletteRegistry> = Symbol('xitekit-palette')

export function createPaletteRegistry(): PaletteRegistry {
  return { sources: shallowRef([]) }
}

/**
 * Offers `commands()` in the app layout's command palette while the calling
 * component is mounted. Call it in `setup()`; outside the app layout it does nothing.
 */
export function usePaletteCommands(commands: () => readonly PaletteCommand[]): void {
  const registry = getCurrentInstance() ? inject(PALETTE_KEY, undefined) : undefined
  if (!registry) {
    return
  }
  registry.sources.value = [...registry.sources.value, commands]
  onBeforeUnmount(() => {
    registry.sources.value = registry.sources.value.filter((source) => source !== commands)
  })
}

export function paletteCommands(registry: PaletteRegistry): PaletteCommand[] {
  return registry.sources.value.flatMap((source) => source())
}

/** Every menu entry with a link, groups flattened, in menu order. */
export function palettePages(groups: NavigationMenuItem[][]): PalettePage[] {
  const out: PalettePage[] = []
  const walk = (items: NavigationMenuItem[], path: string[]) => {
    for (const item of items) {
      const label = typeof item.label === 'string' ? item.label : ''
      if (typeof item.to === 'string' && typeof item.value === 'string' && label !== '') {
        const page: PalettePage = { id: item.value, label, path, href: item.to, external: item.external === true }
        if (typeof item.icon === 'string') {
          page.icon = item.icon
        }
        if (typeof item.target === 'string') {
          page.target = item.target
        }
        out.push(page)
      }
      if (item.children) {
        walk(item.children, label === '' ? path : [...path, label])
      }
    }
  }
  for (const group of groups) {
    walk(group, [])
  }
  return out
}

const RECENT_KEY = 'xitekit:palette-recent'
const RECENT_MAX = 5

/**
 * Menu entry ids opened from the palette, newest first. Only ids are kept:
 * labels and links always come from the current menu, so an entry the
 * server no longer sends is not offered.
 */
export function readRecent(): string[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? '[]')
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string').slice(0, RECENT_MAX) : []
  } catch {
    return []
  }
}

/**
 * Forgets the recent entries. The auth layout (sign-in and the like) calls
 * it, so on a shared device the next person to sign in never sees what the
 * previous one opened.
 */
export function forgetRecent(): void {
  try {
    window.localStorage.removeItem(RECENT_KEY)
  } catch {
    // Blocked storage holds nothing to forget.
  }
}

export function rememberRecent(id: string): void {
  try {
    const ids = [id, ...readRecent().filter((other) => other !== id)].slice(0, RECENT_MAX)
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(ids))
  } catch {
    // Storage may be full or blocked; recent items are a convenience.
  }
}
