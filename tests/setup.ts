import { afterEach, vi } from 'vitest'
import { forgetShownToasts } from '../src/layouts/toasts.ts'
import { confirmGrace } from '../src/table/confirmGrace.ts'

// D87's double-click guard is tested on its own (tests/table-commands.test.ts, "default confirmation (D87)").
confirmGrace.ms = 0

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
  confirmGrace.ms = 0
  forgetShownToasts()
  if (typeof document !== 'undefined') {
    document.body.innerHTML = ''
  }
})
