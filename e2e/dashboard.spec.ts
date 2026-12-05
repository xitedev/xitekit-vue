import { expect, test } from './fixtures'

test.describe('dashboard screens', () => {
  test('overview: stats with their deltas, and the embedded table', async ({ page }) => {
    await page.goto('/dashboard/overview')
    const dashboard = page.locator('[data-xk="dashboard"]')
    await expect(dashboard).toContainText('Orders today')
    await expect(dashboard.locator('[data-xk="stat-value"]').first()).toHaveText('128')
    await expect(dashboard).toContainText('$10,250.00')
    await expect(dashboard.locator('[data-xk="stat-delta"]').first()).toBeVisible()
    const widget = page.locator('[data-xk="table-widget"]')
    await expect(widget).toContainText('Recent orders')
    await expect(widget.locator('tbody tr')).toHaveCount(2)
    await expect(widget).toContainText('ORD-0042')
  })

  test('lazy table widget: loads by plain JSON and applies the search its features enable', async ({ page }) => {
    const first = page.waitForRequest((request) => request.url().includes('/_xk/dashboard/') && request.headers()['x-xitekit'] === '1')
    await page.goto('/dashboard/lazy-table-features')
    const initial = await first
    expect(initial.headers()['x-inertia']).toBeUndefined()
    const widget = page.locator('[data-xk="table-widget"]')
    await expect(widget.locator('[data-xk="table-range"]')).toContainText('1–5 of 23')
    await expect(widget.locator('tbody tr')).toHaveCount(5)

    const searched = page.waitForRequest((request) => request.url().includes('/_xk/dashboard/') && new URL(request.url()).searchParams.get('search') === 'ORD-0099')
    await widget.locator('[data-xk="table-search"] input, input[data-xk="table-search"]').first().fill('ORD-0099')
    await widget.locator('[data-xk="table-search-submit"]').click()
    await searched
    await expect(widget.locator('tbody tr')).toHaveCount(1)
    await expect(widget.locator('tbody')).toContainText('ORD-0099')
    // The page URL is not changed by a widget query.
    expect(new URL(page.url()).search).toBe('')
  })

  test('widget states: 403, 404, 500 and an HTML answer each show their state; a URL outside /_xk/ is never requested', async ({ page }) => {
    const requested: string[] = []
    page.on('request', (request) => requested.push(new URL(request.url()).pathname))
    await page.goto('/mock/dashboard-states')
    const widget = (name: string) => page.locator('[data-xk="table-widget"]').filter({ hasText: name })
    await expect(widget('/_xk/mock/widgets/forbidden').locator('[data-xk="widget-alert"]')).toContainText('You do not have access')
    await expect(widget('/_xk/mock/widgets/missing').locator('[data-xk="widget-alert"]')).toContainText('Not found')
    for (const name of ['/_xk/mock/widgets/error', '/_xk/mock/widgets/malformed']) {
      await expect(widget(name).locator('[data-xk="widget-alert"]'), name).toContainText('Something went wrong')
      await expect(widget(name).locator('[data-xk="widget-retry"]'), name).toBeVisible()
    }
    await expect(widget('Refused URL').locator('[data-xk="widget-alert"]')).toContainText('Something went wrong')
    expect(requested).not.toContain('/admin/logout')
  })
})
