import { inject } from 'vue'
import { XITEKIT_KEY } from './context'

/**
 * Enter animations, written out in full so Tailwind sees them in the
 * bundle. They use Nuxt UI's own keyframes (from `@import "@nuxt/ui"`) and
 * the `motion-safe:` variant, so `prefers-reduced-motion` turns them off.
 */
export const MOTION = {
  /** A row, value or message that appears: a 4px rise and a fade. */
  rise: 'motion-safe:animate-[slide-in-from-bottom-and-fade_250ms_ease-out]',
  /** Content that replaces a skeleton. */
  fade: 'motion-safe:animate-[fade-in_250ms_ease-out]',
  /** Rows dimmed while a table reloads. */
  dim: 'motion-safe:transition-opacity motion-safe:duration-200',
  /** The auth form rising in on load (CSS `@starting-style`, so hydration does not replay it). */
  enter: 'transition duration-500 ease-out starting:translate-y-3 starting:opacity-0 motion-reduce:transition-none',
} as const

/** `motion(classes)`: the classes, or `undefined` under `createXitekit({ motion: false })`. */
export function useMotion(): (classes: string) => string | undefined {
  const on = inject(XITEKIT_KEY, undefined)?.options.motion !== false
  return (classes) => (on ? classes : undefined)
}

/**
 * Row ids for the table: the record key, so a row keeps its DOM across
 * reloads and only rows that are new to the page mount (and rise in). Falls
 * back to the index when keys are missing or repeat.
 */
export function rowIds(rows: readonly { key?: unknown }[]): ((row: { key?: unknown }, index: number) => string) | undefined {
  const seen = new Set<string>()
  for (const row of rows) {
    if ((typeof row.key !== 'string' && typeof row.key !== 'number') || seen.has(String(row.key))) {
      return undefined
    }
    seen.add(String(row.key))
  }
  return (row) => `k:${String(row.key)}`
}
