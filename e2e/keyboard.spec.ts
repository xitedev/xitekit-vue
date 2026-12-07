/// <reference lib="dom" />
import { expect, rows, test } from './fixtures'

/** Keyboard and focus paths of docs/a11y.md, and a right-to-left smoke run (roadmap P4.1). */
test.describe('keyboard and focus', () => {
  test('the skip link is the first stop and moves focus past the header and menu', async ({ page }) => {
    await page.goto('/dashboard/overview')
    await page.keyboard.press('Tab')
    const skip = page.locator('[data-xk="skip-link"]')
    await expect(skip).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(skip).not.toBeFocused()
    const focused = await page.evaluate(() => ({ outside: document.activeElement?.closest('header, nav') === null, body: document.activeElement === document.body }))
    expect(focused).toEqual({ outside: true, body: false })
  })

  test('Ctrl+K opens the palette, Escape closes it and focus returns', async ({ page }) => {
    await page.goto('/dashboard/overview')
    const button = page.locator('[data-xk="palette-button"]')
    await button.focus()
    await page.keyboard.press('Control+KeyK')
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('combobox').or(dialog.locator('input')).first()).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(button).toBeFocused()
  })

  test('a modal form traps focus, closes on Escape and returns focus to its command', async ({ page }) => {
    await page.goto('/table/full')
    const edit = rows(page).first().locator('[data-xk-command="edit"]')
    await edit.focus()
    await page.keyboard.press('Enter')
    const dialog = page.locator('[data-xk="dialog"]')
    await expect(dialog.locator('input[name="name"]')).toBeVisible()
    for (let i = 0; i < 25; i += 1) {
      await page.keyboard.press('Tab')
      expect(await page.evaluate(() => document.activeElement?.closest('[role="dialog"]') !== null)).toBe(true)
    }
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(edit).toBeFocused()
  })

  test('a failed submit focuses the first invalid field, which names its error', async ({ page }) => {
    await page.goto('/table/full')
    await rows(page).first().locator('[data-xk-command="edit"]').click()
    const dialog = page.locator('[data-xk="dialog"]')
    const name = dialog.locator('input[name="name"]')
    const original = await name.inputValue()
    await name.fill('')
    await dialog.locator('[data-xk="submit"]').click()
    await expect(dialog).toContainText('The name field is required.')
    await expect(name).toBeFocused()
    await expect(name).toHaveAttribute('aria-invalid', 'true')
    const described = await name.getAttribute('aria-describedby')
    expect(described).toBeTruthy()
    await name.fill(original)
    await page.keyboard.press('Escape')
  })
})

test.describe('right-to-left', () => {
  test('the dashboard, table and form pages mirror without overflow', async ({ page }) => {
    for (const url of ['/dashboard/overview', '/table/full', '/mock/form-all']) {
      await page.goto(url)
      await expect(page.locator('[data-xk-layout]').first()).toBeVisible()
      await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'))
      await page.waitForTimeout(200)
      const layout = await page.evaluate(() => {
        const nav = document.querySelector('[data-xk="menu"]')?.getBoundingClientRect()
        return { overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, navLeft: nav?.left ?? null, width: window.innerWidth }
      })
      expect(layout.overflow, url).toBeLessThanOrEqual(1)
      // The sidebar moves to the right edge.
      if (layout.navLeft !== null) expect(layout.navLeft, url).toBeGreaterThan(layout.width / 2)
    }
  })
})
