import { expect, test } from './fixtures'

/** A fresh email per test: the mock host throttles by email for 60 s. */
function email(tag: string): string {
  return `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`
}

test.describe('auth login screen', () => {
  test('signs in and lands on the dashboard', async ({ page }) => {
    await page.goto('/auth/login')
    await page.locator('input[name="email"]').fill(email('ok'))
    await page.locator('input[name="password"]').fill('correct horse')
    await page.locator('[data-xk="submit"]').click()
    await expect(page).toHaveURL(/\/dashboard\/overview$/)
    await expect(page.locator('[data-xk="dashboard"]')).toBeVisible()
  })

  test('a failed sign-in shows the message under email and clears the password', async ({ page }) => {
    await page.goto('/auth/login')
    const address = email('fail')
    await page.locator('input[name="email"]').fill(address)
    await page.locator('input[name="password"]').fill('wrong-password')
    await page.locator('[data-xk="submit"]').click()
    const field = page.locator('[data-xk-field="email"]')
    await expect(field).toContainText('These credentials do not match our records.')
    await expect(page.locator('input[name="email"]')).toHaveValue(address)
    await expect(page.locator('input[name="password"]')).toHaveValue('')
  })

  test('a throttled sign-in shows the throttle message, keeps the email and clears the password', async ({ page }) => {
    await page.goto('/auth/login')
    const address = email('throttle')
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      await page.locator('input[name="email"]').fill(address)
      await page.locator('input[name="password"]').fill('wrong-password')
      await page.locator('[data-xk="submit"]').click()
      await expect(page.locator('input[name="password"]'), `attempt ${attempt}`).toHaveValue('')
      await expect(page.locator('[data-xk-field="email"]'), `attempt ${attempt}`).toContainText('These credentials do not match our records.')
    }
    await page.locator('input[name="password"]').fill('correct horse')
    await page.locator('[data-xk="submit"]').click()
    await expect(page.locator('[data-xk-field="email"]')).toContainText(/Too many login attempts/)
    await expect(page).toHaveURL(/\/auth\/login$/)
    await expect(page.locator('input[name="email"]')).toHaveValue(address)
    await expect(page.locator('input[name="password"]')).toHaveValue('')
  })
})
