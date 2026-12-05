import { defineConfig, devices } from '@playwright/test'

const PORT = 4173

/**
 * Browser E2E against the vue-mock playground (synthetic data only). The
 * playground is built and served with `vite preview`, whose middleware is
 * the same mock Inertia host as the dev server. One worker: the host keeps
 * in-memory state (login throttle, selection) shared by every page.
 */
export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: '../playwright-report' }]] : 'list',
  outputDir: '../test-results',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
    screenshot: 'only-on-failure',
    locale: 'en-US',
    timezoneId: 'UTC',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run build -w @xitedev/xitekit-playground-vue-mock && npm run preview -w @xitedev/xitekit-playground-vue-mock -- --port ${PORT} --strictPort`,
    cwd: '..',
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { VITE_CONFIG_NATIVE_IGNORE_WARNING: 'true' },
    stdout: 'ignore',
    stderr: 'pipe',
  },
})
