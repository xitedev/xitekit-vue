import { shallowRef, watch, type ShallowRef } from 'vue'

/**
 * The last value of `source` that was not `undefined` (or `undefined` until
 * there is one). Used by dialogs whose `open` follows a value that is
 * cleared on close, so the content keeps its texts while it animates out.
 */
export function useLastDefined<T>(source: () => T | undefined): Readonly<ShallowRef<T | undefined>> {
  const last = shallowRef<T | undefined>(source())
  watch(
    source,
    (value) => {
      if (value !== undefined) {
        last.value = value
      }
    },
    { flush: 'sync' },
  )
  return last
}
