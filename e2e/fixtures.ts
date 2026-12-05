import { test as base, expect, type Page } from '@playwright/test'

/**
 * Every page blocks requests that leave the mock host (Nuxt UI resolves
 * icons from a public API): the run stays offline and deterministic.
 */
export const test = base.extend<{ page: Page }>({
  page: async ({ page, baseURL }, use) => {
    const origin = new URL(baseURL!).origin
    await page.route(
      (url) => url.origin !== origin,
      (route) => route.abort(),
    )
    await use(page)
  },
})

export { expect }

/** The table on the page: its rows, one per data row. */
export function rows(page: Page) {
  return page.locator('[data-xk="table-view"] tbody tr')
}

/** Waits for the Inertia partial reload of the table data that `action` starts. */
export async function reloadingData(page: Page, action: () => Promise<unknown>): Promise<URL> {
  const [request] = await Promise.all([
    page.waitForRequest((request) => request.headers()['x-inertia-partial-data'] === 'data'),
    action(),
  ])
  const response = await request.response()
  expect(response?.status(), `partial reload ${request.url()}`).toBeLessThan(500)
  return new URL(request.url())
}

/** The toasts on the page (Nuxt UI toaster items). */
export function toasts(page: Page) {
  return page.locator('li[data-reka-collection-item][data-slot="base"]')
}
