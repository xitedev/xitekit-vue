import { expect, rows, test, toasts } from './fixtures'

test.describe('modal commands (D59) on /table/full', () => {
  test('edit loads the row form, a 422 keeps it open, a save closes it and reloads the rows', async ({ page }) => {
    await page.goto('/table/full')
    await expect(page.locator('[data-xk="table-range"]')).toContainText('of 57')
        const load = page.waitForRequest((request) => request.url().includes('/_xk/form/admin.items.edit-form?key='))
    await rows(page).first().locator('[data-xk-command="edit"]').click()
    const loaded = await load
    expect(loaded.headers()['x-xitekit']).toBe('1')
    const key = new URL(loaded.url()).searchParams.get('key')
    const dialog = page.locator('[data-xk="dialog"]')
    await expect(dialog).toContainText('Edit item')
    const name = dialog.locator('input[name="name"]')
    const original = await name.inputValue()
    await expect(rows(page).first()).toContainText(original)

    await name.fill('')
    await dialog.locator('[data-xk="submit"]').click()
    await expect(dialog).toContainText('The name field is required.')

    await name.fill('Renamed item')
    const save = page.waitForRequest((request) => request.method() === 'PUT' && request.url().endsWith(`/_xk/form/admin.items/${key}`))
    const reload = page.waitForRequest((request) => request.headers()['x-inertia-partial-data'] === 'data')
    await dialog.locator('[data-xk="submit"]').click()
    await save
    await reload
    await expect(dialog).toHaveCount(0)
    await expect(toasts(page).filter({ hasText: 'Item saved' })).toHaveCount(1)
    await expect(rows(page).first()).toContainText('Renamed item')

    // Put the shared mock state back for the other specs.
    await rows(page).first().locator('[data-xk-command="edit"]').click()
    await page.locator('[data-xk="dialog"] input[name="name"]').fill(original)
    await page.locator('[data-xk="dialog"] [data-xk="submit"]').click()
    await expect(page.locator('[data-xk="dialog"]')).toHaveCount(0)
  })

  test('cancel closes the dialog and sends nothing', async ({ page }) => {
    await page.goto('/table/full')
    await rows(page).first().locator('[data-xk-command="edit"]').click()
    const dialog = page.locator('[data-xk="dialog"]')
    await expect(dialog.locator('input[name="name"]')).toBeVisible()
    let saved = false
    page.on('request', (request) => {
      if (request.method() === 'PUT') {
        saved = true
      }
    })
    await dialog.locator('[data-xk="modal-cancel"]').click()
    await expect(dialog).toHaveCount(0)
    expect(saved).toBe(false)
  })
})
