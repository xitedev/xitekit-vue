import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

/**
 * Light/dark mode, stored like Nuxt UI's own color mode (VueUse
 * `useDark`: `localStorage['vueuse-color-scheme']` = `auto` | `light` |
 * `dark`, and the `dark` class on `<html>`), so the host's Nuxt UI
 * components and this toggle share one setting. Changes are announced and
 * heard through VueUse's same-document `vueuse-storage` event and the
 * cross-tab `storage` event, so either side follows the other at once.
 */
const KEY = 'vueuse-color-scheme'
type Stored = 'auto' | 'light' | 'dark'

function read(): Stored {
  return forcedColorScheme() ?? 'auto'
}

/** The theme the user forced with the toggle, or `undefined` while the system decides. */
export function forcedColorScheme(): 'light' | 'dark' | undefined {
  try {
    const value = window.localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' ? value : undefined
  } catch {
    return undefined
  }
}

/** Whether a `storage` or `vueuse-storage` event is about the colour scheme (`null`: storage cleared). */
export function isColorSchemeEvent(event: Event): boolean {
  const key = event instanceof StorageEvent ? event.key : (event as CustomEvent<{ key?: string } | undefined>).detail?.key
  return key === KEY || key === null
}

function systemDark(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches
}

function apply(dark: boolean): void {
  document.documentElement.classList.toggle('dark', dark)
}

/** `dark` is `undefined` until mounted (server rendering knows no preference). */
export function useDarkMode(): { dark: Ref<boolean | undefined>; set: (dark: boolean) => void } {
  const dark = ref<boolean>()
  let media: MediaQueryList | undefined
  const sync = () => {
    const stored = read()
    dark.value = stored === 'auto' ? systemDark() : stored === 'dark'
    apply(dark.value)
  }
  const heard = (event: Event) => {
    if (isColorSchemeEvent(event)) {
      sync()
    }
  }
  const follow = () => {
    if (read() === 'auto') {
      sync()
    }
  }
  onMounted(() => {
    sync()
    media = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : undefined
    media?.addEventListener?.('change', follow)
    window.addEventListener('storage', heard)
    window.addEventListener('vueuse-storage', heard)
  })
  onBeforeUnmount(() => {
    media?.removeEventListener?.('change', follow)
    window.removeEventListener('storage', heard)
    window.removeEventListener('vueuse-storage', heard)
  })

  function set(next: boolean): void {
    const oldValue = read()
    const newValue: Stored = next ? 'dark' : 'light'
    try {
      window.localStorage.setItem(KEY, newValue)
    } catch {
      // Private mode: the class still changes for this page.
    }
    apply(next)
    dark.value = next
    window.dispatchEvent(new CustomEvent('vueuse-storage', { detail: { key: KEY, oldValue, newValue, storageArea: window.localStorage } }))
  }

  return { dark, set }
}
