function readCookie(name: string): string | undefined {
  if (typeof document === 'undefined') {
    return undefined
  }
  for (const part of document.cookie.split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === name) {
      return decodeURIComponent(rest.join('='))
    }
  }
  return undefined
}

/**
 * Locale switch (§8.11): `POST {endpoint} {locale}` answers 204 and stores the
 * locale in the session; the page is then fully reloaded so every prop,
 * including `shared.xk.i18n`, comes back in the new locale.
 */
export async function switchLocale(
  endpoint: string,
  locale: string,
  reload: () => void = () => window.location.reload(),
): Promise<void> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  }
  // Laravel-style CSRF: echo the XSRF-TOKEN cookie when the host sets one.
  const xsrf = readCookie('XSRF-TOKEN')
  if (xsrf) {
    headers['X-XSRF-TOKEN'] = xsrf
  }
  const response = await fetch(endpoint, {
    method: 'POST',
    credentials: 'same-origin',
    headers,
    body: JSON.stringify({ locale }),
  })
  if (!response.ok) {
    throw new Error(`Locale switch failed with HTTP ${response.status}`)
  }
  reload()
}
