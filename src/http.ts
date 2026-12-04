/**
 * Plain-JSON requests the renderer makes itself (not Inertia visits).
 *
 * D24: every plain-JSON call under `/_xk/` carries `X-Xitekit: 1`; the
 * server answers 400 without it. The renderer sends it on every plain call
 * it makes (the locale switch, lazy widgets), with `Accept: application/json`
 * and, when the host sets one, the Laravel-style `XSRF-TOKEN` cookie echoed
 * as `X-XSRF-TOKEN`. Inertia visits (`router.visit`) are unaffected.
 */

/** Name of the D24 request header. */
export const XITEKIT_HEADER = 'X-Xitekit'

export function readCookie(name: string): string | undefined {
  if (typeof document === 'undefined') {
    return undefined
  }
  for (const part of document.cookie.split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === name) {
      try {
        return decodeURIComponent(rest.join('='))
      } catch {
        return undefined
      }
    }
  }
  return undefined
}

/** Headers of a plain-JSON request: `Accept`, `X-Xitekit: 1`, and the XSRF token if any. */
export function xitekitHeaders(extra: Readonly<Record<string, string>> = {}): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...extra,
    [XITEKIT_HEADER]: '1',
  }
  const xsrf = readCookie('XSRF-TOKEN')
  if (xsrf) {
    headers['X-XSRF-TOKEN'] = xsrf
  }
  return headers
}
