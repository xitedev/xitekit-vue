import { xitekitHeaders } from '../http'

/**
 * A failed locale switch. `message` is the server's `{message}` of a 429
 * (D50), plain text to show escaped; the switch is not retried by itself.
 */
export class LocaleSwitchError extends Error {
  constructor(
    readonly status: number,
    readonly serverMessage?: string,
  ) {
    super(`Locale switch failed with HTTP ${status}`)
    this.name = 'LocaleSwitchError'
  }
}

async function throttleText(response: Response): Promise<string | undefined> {
  try {
    const body = (await response.json()) as unknown
    const message = typeof body === 'object' && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>).message : undefined
    return typeof message === 'string' && message.length <= 4000 && message.trim() !== '' ? message : undefined
  } catch {
    return undefined
  }
}

/**
 * Locale switch (§8.11): `POST {endpoint} {locale}` answers 204 and stores the
 * locale in the session; the page is then fully reloaded so every prop,
 * including `shared.xk.i18n`, comes back in the new locale. A plain-JSON call
 * under `/_xk/`, so it carries `X-Xitekit: 1` (D24).
 */
export async function switchLocale(
  endpoint: string,
  locale: string,
  reload: () => void = () => window.location.reload(),
): Promise<void> {
  const response = await fetch(endpoint, {
    method: 'POST',
    credentials: 'same-origin',
    redirect: 'error',
    headers: xitekitHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ locale }),
  })
  if (!response.ok) {
    throw new LocaleSwitchError(response.status, response.status === 429 ? await throttleText(response) : undefined)
  }
  reload()
}
