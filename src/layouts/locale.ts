import { xitekitHeaders } from '../http'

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
    headers: xitekitHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ locale }),
  })
  if (!response.ok) {
    throw new Error(`Locale switch failed with HTTP ${response.status}`)
  }
  reload()
}
