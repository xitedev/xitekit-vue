import { expect, test } from './fixtures'

test.describe('form /mock/form-dependent', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/mock/form-dependent')
  })

  test('translatable title: one input per locale with its own value', async ({ page }) => {
    await expect(page.locator('input[name="title.uk"]')).toHaveValue('Замовлення')
    await expect(page.locator('input[name="title.en"]')).toHaveValue('Order')
    await expect(page.locator('[data-xk-field="title.en"]')).toContainText('Title (EN)')
  })

  test('dependent field: picking "Paid" resolves and shows the discount note', async ({ page }) => {
    await expect(page.locator('[data-xk-field="discount_note"]')).toHaveCount(0)
    const resolve = page.waitForRequest((request) => request.method() === 'POST' && request.url().endsWith('/_xk/form/mock.orders.edit/resolve'))
    await page.locator('[data-xk-field="status"] button').first().click()
    await page.getByRole('option', { name: 'Paid' }).click()
    const request = await resolve
    expect(request.postDataJSON()).toMatchObject({ changed: 'status', values: { status: 'paid' } })
    expect(request.headers()['x-xitekit']).toBe('1')
    await expect(page.locator('input[name="discount_note"]')).toBeVisible()
  })

  test('dependent options: the model waits for a brand, then lists that brand\'s models', async ({ page }) => {
    const model = page.locator('[data-xk-field="model_id"] button').first()
    await expect(model).toBeDisabled()
    await page.locator('[data-xk-field="brand_id"] button').first().click()
    await page.getByRole('option', { name: 'Bolt', exact: true }).click()
    await expect(model).toBeEnabled()
    const options = page.waitForRequest((request) => request.url().includes('/_xk/form/mock.orders.edit/options/model_id'))
    await model.click()
    expect(new URL((await options).url()).searchParams.get('values[brand_id]')).toBe('3')
    await expect(page.getByRole('option', { name: 'Bolt B1' })).toBeVisible()
  })

  test('tags and text_list (D60): a picked suggestion and a new alias are saved as string arrays', async ({ page }) => {
    const labels = page.locator('[data-xk-field="labels"]')
    await expect(labels).toContainText('vip')
    await labels.locator('input:not([type="hidden"])').first().click()
    await page.getByRole('option', { name: 'urgent' }).click()
    await page.keyboard.press('Escape')
    await page.locator('[data-xk="text-list-add"]').click()
    await page.locator('[data-xk-text-list="aliases"] input').first().fill('Order 42')
    const save = page.waitForRequest((request) => ['POST', 'PUT'].includes(request.method()) && request.url().includes('/_xk/form/mock.orders.edit'))
    await page.locator('[data-xk="submit"]').click()
    const body = (await save).postDataJSON() as { values: { labels: unknown; aliases: unknown } }
    expect(body.values.labels).toEqual(['vip', 'urgent'])
    expect(body.values.aliases).toEqual(['Order 42'])
  })
})
