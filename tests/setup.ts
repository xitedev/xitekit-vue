import { afterEach, vi } from 'vitest'
import { forgetShownToasts } from '../src/layouts/toasts.ts'

// Tests are offline. Iconify (behind UIcon) fetches icon data through the
// global fetch; answer 404 for everything. Installed before any test module
// is imported, so modules that capture `fetch` early get the stub too.
const offlineFetch = vi.fn(
  async () => new Response('{}', { status: 404, headers: { 'Content-Type': 'application/json' } }),
)
globalThis.fetch = offlineFetch as typeof fetch
if (typeof window !== 'undefined') {
  window.fetch = offlineFetch as typeof fetch
}

afterEach(() => {
  forgetShownToasts()
  if (typeof document !== 'undefined') {
    document.body.innerHTML = ''
  }
})
