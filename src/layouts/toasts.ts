import type { Toast } from '../spec'

const COLORS = {
  success: 'success',
  info: 'info',
  warning: 'warning',
  error: 'error',
} as const

/** Shape passed to Nuxt UI `useToast().add()`. */
export interface NuxtToastInput {
  id: string
  title: string
  description?: string
  color: (typeof COLORS)[keyof typeof COLORS]
  duration: number
}

/**
 * Maps a spec flash toast (`shared.xk.notify[]`) to a Nuxt UI toast.
 * `timeout: null` keeps the toast until dismissed; a missing `timeout` uses
 * the Nuxt UI default (5 s).
 */
export function toNuxtToast(toast: Toast): NuxtToastInput {
  const out: NuxtToastInput = {
    id: `xk-${toast.id}`,
    title: toast.message,
    color: COLORS[toast.type],
    duration: toast.timeout === null ? Number.POSITIVE_INFINITY : (toast.timeout ?? 5000),
  }
  if (toast.description) {
    out.description = toast.description
  }
  return out
}
