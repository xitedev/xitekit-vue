import { expect, test, toasts } from './fixtures'

test.describe('detail page /page/detail (D54)', () => {
  test('sections of values, the back link, and widgets with a lazy stat (D56)', async ({ page }) => {
    const lazy = page.waitForRequest((request) => request.url().endsWith('/_xk/items/12/widgets/revenue') && request.headers()['x-xitekit'] === '1')
    await page.goto('/page/detail')
    const detail = page.locator('[data-xk="detail"]')
    await expect(detail.locator('[data-xk-item="name"] dd')).toHaveText('Alpha Widget')
    await expect(detail.locator('[data-xk-item="status"]')).toContainText('Draft')
    await expect(detail.locator('[data-xk-item="cost"]')).toContainText('$19.90')
    await expect(page.locator('[data-xk="back"]').first()).toHaveAttribute('href', '/items')
    await lazy
    await expect(detail.locator('[data-xk-widget="revenue"] [data-xk="stat-value"]')).not.toBeEmpty()
    await expect(detail.locator('[data-xk-widget="last-order"] [data-xk="stat-value"]')).toHaveText('Dec 1, 2026')
    await expect(detail.locator('[data-xk-widget="orders"] [data-xk="table-widget"] tbody tr').first()).toBeVisible()
  })

  test('reveal: a masked value shows only after the reveal call, and hides again', async ({ page }) => {
    await page.goto('/page/detail')
    const phone = page.locator('[data-xk-item="phone"]')
    await expect(phone).toContainText('•••• •• 4567')
    const reveal = page.waitForRequest((request) => request.method() === 'POST' && request.url().endsWith('/_xk/items/12/reveal'))
    await phone.locator('[data-xk="cell-reveal-toggle"]').click()
    expect((await reveal).postDataJSON()).toEqual({ key: 12, column: 'phone' })
    await expect(phone.locator('[data-xk="cell-revealed"]')).toHaveText('+1 555 010 4567')
    await phone.locator('[data-xk="cell-reveal-toggle"]').click()
    await expect(phone).not.toContainText('+1 555 010 4567')
  })

  test('action: archive asks first, posts {return} without rowKey, and lands back with a toast (D39, D40)', async ({ page }) => {
    await page.goto('/page/detail')
    await page.locator('button[data-xk-command="archive"]').click()
    const dialog = page.getByRole('alertdialog').or(page.getByRole('dialog'))
    await expect(dialog).toContainText('Archive this item?')
    const post = page.waitForRequest((request) => request.method() === 'POST' && request.url().endsWith('/_xk/items/12/buttons/archive'))
    await dialog.getByRole('button', { name: 'Confirm' }).click()
    expect((await post).postDataJSON()).toEqual({ return: '/page/detail' })
    await expect(toasts(page).filter({ hasText: /Archive/ })).toBeVisible()
    await expect(page).toHaveURL(/\/page\/detail$/)
  })

  test('a refusal in props.errors shows above the sections', async ({ page }) => {
    await page.goto('/page/detail-command-error')
    await expect(page.locator('[data-xk="detail-errors"]')).toContainText('Archived items cannot be archived again.')
  })
})
