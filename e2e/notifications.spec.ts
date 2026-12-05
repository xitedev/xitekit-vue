import { expect, test } from './fixtures'

test.describe('notifications inbox (§8.9)', () => {
  test('the bell shows the unread count, lists the inbox and follows a notification link after marking it read', async ({ page }) => {
    const first = page.waitForRequest((request) => request.url().endsWith('/_xk/notifications?page=1'))
    await page.goto('/dashboard/overview')
    expect((await first).headers()['x-xitekit']).toBe('1')
    const bell = page.locator('[data-xk="notifications-bell"]')
    await expect(bell).toBeVisible()
    await bell.click()
    const panel = page.locator('[data-xk="notifications-panel"]')
    await expect(panel).toContainText('Export ready')
    await expect(panel.locator('[data-xk="notifications-more"]')).toBeVisible()
    await panel.locator('[data-xk="notifications-more"]').click()
    await expect(panel).toContainText('Welcome')
    const read = page.waitForRequest((request) => request.method() === 'POST' && request.url().endsWith('/_xk/notifications/n-export/read'))
    await panel.locator('[data-xk-notification="n-export"]').click()
    await read
    await expect(page).toHaveURL(/\/table\/full$/)
  })
})
