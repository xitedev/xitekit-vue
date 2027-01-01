/// <reference lib="dom" />
import AxeBuilder from '@axe-core/playwright'
import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, rows, test } from './fixtures'

/**
 * axe over every kind of playground page, in light and dark mode (roadmap
 * P4.1). A `serious` or `critical` violation fails, unless
 * `e2e/a11y-baseline.json` lists it (page, rule, reason, review date).
 */

interface BaselineEntry {
  page: string
  rule: string
  reason: string
  review: string
}

const baseline: BaselineEntry[] = JSON.parse(readFileSync(new URL('./a11y-baseline.json', import.meta.url), 'utf8')).entries

interface Screen {
  name: string
  url: string
  open?: (page: Page) => Promise<void>
}

const SCREENS: Screen[] = [
  { name: 'auth-login', url: '/auth/login' },
  { name: 'auth-register', url: '/auth/register' },
  { name: 'auth-twofactor', url: '/auth/twofactor' },
  { name: 'auth-browser', url: '/auth/browser-remember' },
  { name: 'profile-sessions', url: '/auth/profile-sessions' },
  { name: 'profile-twofactor', url: '/auth/profile-twofactor-enabled' },
  { name: 'dashboard', url: '/dashboard/overview' },
  { name: 'table', url: '/table/full' },
  { name: 'form', url: '/mock/form-all' },
  { name: 'detail', url: '/mock/detail-all' },
  { name: 'charts', url: '/mock/charts' },
  {
    name: 'modal',
    url: '/table/full',
    open: async (page) => {
      await rows(page).first().locator('[data-xk-command="edit"]').click()
      await expect(page.locator('[data-xk="dialog"] input[name="name"]')).toBeVisible()
    },
  },
  {
    name: 'table-views',
    url: '/table/full',
    open: async (page) => {
      await page.locator('[data-xk="table-views"]').click()
      await expect(page.locator('[data-xk="table-views-menu"]')).toBeVisible()
    },
  },
  {
    name: 'table-view-save',
    url: '/table/full',
    open: async (page) => {
      await page.locator('[data-xk="table-views"]').click()
      await page.locator('[data-xk="table-views-save"]').click()
      await expect(page.locator('[data-xk="table-view-form"] input[name="name"]')).toBeVisible()
    },
  },
  {
    name: 'palette',
    url: '/dashboard/overview',
    open: async (page) => {
      await page.keyboard.press('Control+KeyK')
      await expect(page.getByRole('dialog')).toBeVisible()
    },
  },
  {
    name: 'notifications',
    url: '/dashboard/overview',
    open: async (page) => {
      await page.locator('[data-xk="notifications-bell"]').click()
      await expect(page.locator('[data-xk="notifications-panel"]')).toContainText('Export ready')
    },
  },
]

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`axe, ${scheme} mode`, () => {
    for (const screen of SCREENS) {
      test(`${screen.name}: no serious or critical violation outside the baseline`, async ({ page }) => {
        await page.addInitScript((value) => window.localStorage.setItem('vueuse-color-scheme', value), scheme)
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
        await page.goto(screen.url)
        await expect(page.locator('html')).toHaveClass(scheme === 'dark' ? /\bdark\b/ : /^(?!.*\bdark\b)/)
        await expect(page.locator('[data-xk-layout]').first()).toBeVisible()
        await page.waitForLoadState('networkidle')
        await screen.open?.(page)
        // Let enter transitions settle, so colours are read at their final values.
        await page.waitForTimeout(300)
        const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
        const failing = results.violations
          .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
          .filter((violation) => !baseline.some((entry) => (entry.page === screen.name || entry.page === '*') && entry.rule === violation.id))
          .map((violation) => ({
            rule: violation.id,
            impact: violation.impact,
            help: violation.help,
            targets: violation.nodes.slice(0, 5).map((node) => node.target.join(' ')),
          }))
        expect(failing, JSON.stringify(failing, null, 2)).toEqual([])
      })
    }
  })
}
