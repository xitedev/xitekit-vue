import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

/**
 * Light/dark mode, stored like Nuxt UI's own color mode (VueUse
 * `useColorMode`: `localStorage['vueuse-color-scheme']` = `auto` | `light` |
 * `dark`, and the `light` / `dark` class on `<html>`), so the host's Nuxt UI
 * components and this toggle share one setting. A change is also announced
 * with VueUse's same-document `vueuse-storage` event, so a `useColorMode`
 * elsewhere on the page follows at once.
 */
const KEY = 'vueuse-color-scheme'
type Stored = 'auto' | 'light' | 'dark'

function read(): Stored {
  try {
    const value = window.localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' ? value : 'auto'
  } catch {
    return 'auto'
  }
}

function systemDark(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches
}

function apply(dark: boolean): void {
  const root = document.documentElement
  root.classList.toggle('dark', dark)
  root.classList.toggle('light', !dark)
}

/** `dark` is `undefined` until mounted (server rendering knows no preference). */
export function useDarkMode(): { dark: Ref<boolean | undefined>; set: (dark: boolean) => void } {
  const dark = ref<boolean>()
  let media: MediaQueryList | undefined
  const follow = () => {
    if (read() === 'auto') {
      dark.value = systemDark()
    }
  }
  onMounted(() => {
    const stored = read()
    dark.value = stored === 'auto' ? systemDark() : stored === 'dark'
    media = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : undefined
    media?.addEventListener?.('change', follow)
  })
  onBeforeUnmount(() => media?.removeEventListener?.('change', follow))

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
