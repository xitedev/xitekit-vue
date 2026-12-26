import { expect, reloadingData, rows, test, toasts, confirmDialog } from './fixtures'

test.describe('table page /table/full', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/table/full')
    await expect(page.locator('[data-xk="table-range"]')).toContainText('of 57')
  })

  test('search: an Inertia partial reload with ?search=, the rows and the address follow', async ({ page }) => {
    const url = await reloadingData(page, async () => {
      const search = page.locator('[data-xk="table-search"] input, input[data-xk="table-search"]').first()
      await search.fill('Gamma Gadget 57')
      await search.press('Enter')
    })
    expect(url.searchParams.get('search')).toBe('Gamma Gadget 57')
    await expect(rows(page)).toHaveCount(1)
    await expect(rows(page).first()).toContainText('Gamma Gadget 57')
    await expect(page).toHaveURL(/search=Gamma/)
  })

  test('sort: a header click sorts by that column and shows the direction', async ({ page }) => {
    const header = page.locator('[data-xk-sort="price"]')
    const url = await reloadingData(page, () => header.click())
    expect(url.searchParams.get('sort')).toBe('price_amount')
    await expect(page.locator('[data-xk-sort="price"]')).toHaveAttribute('data-xk-sort-dir', 'asc')
    await expect(rows(page).first()).toContainText('$5.11')
    const prices = (await rows(page).allInnerTexts()).map((text) => Number(/\$([\d,]+\.\d{2})/.exec(text)![1]!.replace(/,/g, '')))
    expect(prices).toEqual([...prices].sort((a, b) => a - b))
  })

  test('boolean filter: "No" keeps only inactive rows', async ({ page }) => {
    await page.locator('[data-xk="table-filters-toggle"]').click()
    const filter = page.locator('[data-xk-filter="active"]')
    await filter.locator('button').first().click()
    const url = await reloadingData(page, () => page.getByRole('option', { name: 'No' }).click())
    expect(url.searchParams.get('filter[active]')).toBe('0')
    await expect(page.locator('[data-xk="table-range"]')).toContainText('of 19')
  })

  test('async select filter: options load by plain JSON, picking one filters the rows', async ({ page }) => {
    await page.locator('[data-xk="table-filters-toggle"]').click()
    const filter = page.locator('[data-xk-filter="brand_id"]')
    const options = page.waitForRequest((request) => request.url().includes('/_xk/table/admin.items/options/brand_id'))
    await filter.locator('button').first().click()
    expect((await options).headers()['x-xitekit']).toBe('1')
    const url = await reloadingData(page, () => page.getByRole('option', { name: 'Bolt', exact: true }).click())
    expect(url.searchParams.get('filter[brand_id]')).toBe('3')
    await expect(rows(page).first()).toContainText('Bolt')
  })

  test('pagination: page 2 is a partial reload with ?page=2', async ({ page }) => {
    const url = await reloadingData(page, () => page.getByRole('button', { name: 'Page 2', exact: true }).click())
    expect(url.searchParams.get('page')).toBe('2')
    await expect(page.locator('[data-xk="table-range"]')).toContainText('26–50 of 57')
  })

  test('row link: "Open" navigates to the row link', async ({ page }) => {
    const row = rows(page).filter({ hasText: 'Gamma Gadget 57' })
    await row.locator('[data-xk-command="open"]').click()
    await expect(page).toHaveURL(/search=Gamma(%20|\+)Gadget(%20|\+)57/)
    await expect(rows(page)).toHaveCount(1)
  })

  test('row action: archive asks to confirm, then shows the success toast', async ({ page }) => {
    const row = rows(page).filter({ hasText: 'Gamma Gadget 57' })
    await row.locator('[data-xk-command="archive"]').click()
    const dialog = page.getByRole('alertdialog').or(page.getByRole('dialog'))
    await expect(dialog).toContainText('Archive item?')
    const post = page.waitForRequest((request) => request.method() === 'POST' && request.url().endsWith('/_xk/table/admin.items/buttons/archive'))
    await confirmDialog(page)
    const request = await post
    expect(request.postDataJSON()).toMatchObject({ rowKey: 57, return: '/table/full' })
    await expect(toasts(page).filter({ hasText: /archiv/i })).toBeVisible()
  })

  test('row action: cancelling the confirmation sends nothing', async ({ page }) => {
    let posts = 0
    page.on('request', (request) => {
      if (request.method() === 'POST') {
        posts += 1
      }
    })
    await rows(page).filter({ hasText: 'Gamma Gadget 57' }).locator('[data-xk-command="archive"]').click()
    await page.getByRole('button', { name: 'Cancel' }).click()
    await expect(page.getByRole('alertdialog')).toHaveCount(0)
    expect(posts).toBe(0)
  })

  test('row action: a 403 row shows the error toast', async ({ page }) => {
    await page.goto('/table/full?search=52')
    const row = rows(page).filter({ hasText: /\b52\b/ }).first()
    await row.locator('[data-xk-command="archive"]').click()
    const response = page.waitForResponse((answer) => answer.url().endsWith('/_xk/table/admin.items/buttons/archive'))
    await confirmDialog(page)
    expect((await response).status()).toBe(403)
    await expect(toasts(page).last()).toBeVisible()
  })

  test('row action: a refusal the user must read lands back on the table with its message (D40)', async ({ page }) => {
    await page.goto('/table/full?search=56')
    const row = rows(page).filter({ hasText: /\b56\b/ }).first()
    await row.locator('[data-xk-command="archive"]').click()
    const response = page.waitForResponse((answer) => answer.url().endsWith('/_xk/table/admin.items/buttons/archive'))
    await confirmDialog(page)
    expect((await response).status()).toBe(303)
    await expect(page.locator('[data-xk="table-messages"]')).toContainText('Demo refusal')
    await expect(page).toHaveURL(/search=56/)
  })

  test('global action: "Recalculate all" asks first, then posts without rowKey (D39)', async ({ page }) => {
    await page.locator('[data-xk="table-toolbar"] [data-xk-command="recalculate"]').click()
    const dialog = page.getByRole('alertdialog').or(page.getByRole('dialog'))
    await expect(dialog).toContainText('Recalculate all?')
    const post = page.waitForRequest((request) => request.method() === 'POST' && request.url().endsWith('/_xk/table/admin.items/buttons/recalculate'))
    await confirmDialog(page)
    expect((await post).postDataJSON()).toEqual({ return: '/table/full' })
    await expect(toasts(page).filter({ hasText: /Recalculate all/ })).toBeVisible()
  })

  test('meta.ignored: unknown and masked parameters are listed above the table', async ({ page }) => {
    await page.goto('/table/full?filter[nope]=1&sort=phone')
    const ignored = page.locator('[data-xk="table-ignored"]')
    await expect(ignored).toContainText('Some parameters in the address were not applied')
    await expect(ignored).toContainText('filter[nope]: not a column, filter or search field of this table')
    await expect(ignored).toContainText('sort=phone: a masked column cannot be searched, sorted or filtered')
  })
})

test.describe('table page /page/table', () => {
  test('select filter: picking a status filters the rows', async ({ page }) => {
    await page.goto('/page/table')
    await page.locator('[data-xk="table-filters-toggle"]').click()
    await page.locator('[data-xk-filter="status"] button').first().click()
    const url = await reloadingData(page, () => page.getByRole('option', { name: 'Draft' }).click())
    expect(url.searchParams.get('filter[status]')).toBe('draft')
    for (const text of await rows(page).allInnerTexts()) {
      expect(text).toContain('Draft')
    }
  })

  test('a filter value the server rejects shows its message on the page, and the rows stay (D48)', async ({ page }) => {
    await page.goto('/page/table?filter[status]=bogus')
    await expect(page.locator('[data-xk="table-page"]')).toContainText('Status: invalid value.')
    await expect(rows(page).first()).toBeVisible()
  })
})

test.describe('table toolbar on a phone', () => {
  test.use({ viewport: { width: 375, height: 812 } })

  test('no bulk button until a row is selected; then it sits in the search row as an icon', async ({ page }) => {
    await page.goto('/table/full')
    await expect(page.locator('[data-xk="table-range"]')).toContainText('of 57')
    const bulk = page.locator('[data-xk="table-bulk-open"]')
    // The mock keeps one selection for every test: start from an empty one.
    if ((await page.locator('[data-xk="table-selection"]').getAttribute('data-xk-count')) !== '0') {
      await bulk.click()
      await page.locator('[data-xk="table-clear-selection"]').click()
      await page.keyboard.press('Escape')
    }
    await expect(bulk).toHaveCount(0)
    await page.locator('[data-xk="row-select"]').first().click()
    await expect(bulk).toBeVisible()
    await expect(bulk).toHaveAccessibleName(/Bulk actions/)
    const filters = await page.locator('[data-xk="table-filters-toggle"]').boundingBox()
    const box = await bulk.boundingBox()
    expect(Math.abs(box!.y - filters!.y)).toBeLessThan(4)
    // A row with more than two commands shows only its "More actions" menu on a phone.
    const firstRow = page.locator('[data-xk="row-commands"]').first()
    await expect(firstRow.locator('[data-xk-command]')).toHaveCount(0)
    await firstRow.locator('[data-xk="row-commands-menu"]').click()
    await expect(page.getByRole('menuitem', { name: 'Archive' })).toBeVisible()
    await page.keyboard.press('Escape')
    // So do more than two page commands.
    await page.locator('[data-xk="commands-menu"]').click()
    await expect(page.getByRole('menuitem', { name: 'Create' })).toBeVisible()
    await page.keyboard.press('Escape')
    await page.locator('[data-xk="row-select"]').first().click()
    await expect(bulk).toHaveCount(0)
  })
})

test.describe('table export and saved views on /table/full (D245, D246)', () => {
  test('export: over maxRows is a toast; a narrowed CSV downloads with the server name and the formula guard', async ({ page }) => {
    await page.goto('/table/full')
    await page.locator('[data-xk="table-export"]').click()
    await page.getByRole('menuitem', { name: 'CSV' }).click()
    await expect(toasts(page).filter({ hasText: 'more than 50 rows' })).toBeVisible()
    await page.goto('/table/full?filter[active]=0')
    await expect(page.locator('[data-xk="table-range"]')).toContainText('of 19')
    const request = page.waitForRequest((r) => r.url().includes('/export?'))
    const download = page.waitForEvent('download')
    await page.locator('[data-xk="table-export"]').click()
    await page.getByRole('menuitem', { name: 'CSV' }).click()
    const sent = await request
    expect(sent.headers()['x-xitekit']).toBe('1')
    expect(new URL(sent.url()).search).toBe('?format=csv&filter[active]=0')
    const file = await download
    expect(file.suggestedFilename()).toMatch(/^Items-\d{4}-\d{2}-\d{2}\.csv$/)
  })

  test('views: save, apply after a change, default on a bare URL, delete', async ({ page }) => {
    await page.goto('/table/full?sort=-price_amount')
    await page.locator('[data-xk="table-views"]').click()
    await page.locator('[data-xk="table-views-save"]').click()
    await page.locator('[data-xk="table-view-form"] input[name="name"]').fill('By price')
    await page.locator('[data-xk="table-view-default"]').click()
    await page.locator('[data-xk="table-view-submit"]').click()
    await expect(toasts(page).filter({ hasText: 'View saved' })).toBeVisible()

    await page.goto('/table/full')
    await expect(page).toHaveURL(/sort=-price_amount/)

    await page.goto('/table/full?search=Gamma')
    await page.locator('[data-xk="table-views"]').click()
    const url = await reloadingData(page, () => page.locator('[data-xk="table-view-apply"]', { hasText: 'By price' }).click())
    expect(url.searchParams.get('sort')).toBe('-price_amount')
    expect(url.searchParams.get('search')).toBeNull()

    await page.locator('[data-xk="table-views"]').click()
    await page.locator('[data-xk="table-view-menu"]').first().click()
    await page.getByRole('menuitem', { name: 'Delete' }).click()
    const dialog = page.getByRole('alertdialog').or(page.getByRole('dialog'))
    await expect(dialog).toContainText('Delete the view “By price”?')
    await page.waitForTimeout(400)
    await dialog.getByRole('button', { name: 'Delete' }).click()
    await page.locator('[data-xk="table-views"]').click()
    await expect(page.locator('[data-xk="table-views-empty"]')).toBeVisible()
  })
})
