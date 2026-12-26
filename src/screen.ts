import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

/** Below Tailwind's `sm` breakpoint (`40rem`, so it follows the browser's font size as CSS does): the phone layout. */
export const PHONE_QUERY = 'not all and (min-width: 40rem)'

/**
 * `true` on a phone-sized screen, following resizes. `false` on the server
 * and until mount, so the first client render matches the SSR markup.
 */
export function usePhoneScreen(): Ref<boolean> {
  const phone = ref(false)
  let media: MediaQueryList | undefined
  const update = (): void => {
    phone.value = media?.matches === true
  }
  onMounted(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    media = window.matchMedia(PHONE_QUERY)
    update()
    media.addEventListener?.('change', update)
  })
  onBeforeUnmount(() => media?.removeEventListener?.('change', update))
  return phone
}
