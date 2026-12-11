import { iconLoaded, loadIcon } from '@iconify/vue'
import { onScopeDispose, shallowRef, watch, type Ref } from 'vue'
import type { Menu, MenuEntry } from '../spec'

/** Icon names of a menu tree, groups and links, at every level. */
export function menuIconNames(menu: Menu | undefined): string[] {
  const names = new Set<string>()
  const walk = (entries: readonly MenuEntry[]): void => {
    for (const entry of entries) {
      if (entry.type === 'divider') {
        continue
      }
      if (entry.icon) {
        names.add(entry.icon)
      }
      if (entry.type === 'group') {
        walk(entry.children)
      }
    }
  }
  walk(menu ?? [])
  return [...names]
}

/**
 * Menu icons that no Iconify collection has and that the Iconify API could
 * not deliver (unknown name, no network, or a CSP that blocks the API).
 * Nuxt UI draws such an icon as an empty box of icon size, so the title
 * sits where a nested entry's would and the menu levels blur (XIT-390); the
 * menu shows a generic fallback in its place instead.
 */
export function useMissingIcons(names: () => readonly string[]): Readonly<Ref<ReadonlySet<string>>> {
  const missing = shallowRef<ReadonlySet<string>>(new Set())
  const asked = new Set<string>()
  let live = true
  onScopeDispose(() => {
    live = false
  })
  watch(
    names,
    (list) => {
      for (const name of list) {
        const id = name.replace(/^i-/, '')
        if (asked.has(name) || iconLoaded(id)) {
          continue
        }
        asked.add(name)
        loadIcon(id).catch(() => {
          if (live) {
            missing.value = new Set([...missing.value, name])
          }
        })
      }
    },
    { immediate: true },
  )
  return missing
}
