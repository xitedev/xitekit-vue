import type { Page } from '@inertiajs/core'
import { App as InertiaApp } from '@inertiajs/vue3'
import ui from '@nuxt/ui/vue-plugin'
import { createApp, h, nextTick, type DefineComponent } from 'vue'
import { createXitekit, type Xitekit } from '../../src/index.ts'

export interface Mounted {
  root: HTMLElement
  /** Errors caught by Vue's errorHandler during mount and updates. */
  errors: unknown[]
  /** Vue runtime warnings. */
  warnings: string[]
  /** Text of the whole document body (dialogs and toasts are teleported there). */
  bodyText(): string
  unmount(): void
}

export async function flush(times = 5): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

/**
 * Mounts a page component the way an Inertia host does: Inertia's own App
 * with an initial page object (so `usePage()` and Inertia links work), plus
 * the Nuxt UI and xitekit plugins.
 */
export async function mount(
  component: DefineComponent | object,
  props: Record<string, unknown> = {},
  xitekit: Xitekit = createXitekit(),
  url = '/test',
): Promise<Mounted> {
  const root = document.createElement('div')
  document.body.appendChild(root)
  const errors: unknown[] = []
  const warnings: string[] = []
  const initialPage: Page = {
    component: 'Test',
    props: { errors: {}, ...props },
    url,
    version: 'test',
    encryptHistory: false,
    clearHistory: false,
    rescuedProps: [],
    flash: {},
    rememberedState: {},
  }
  const app = createApp({
    render: () =>
      h(InertiaApp, {
        initialPage,
        initialComponent: component as DefineComponent,
        resolveComponent: () => component as DefineComponent,
      }),
  })
  app.config.errorHandler = (error) => {
    errors.push(error)
  }
  app.config.warnHandler = (message) => {
    warnings.push(message)
  }
  app.use(ui).use(xitekit)
  app.mount(root)
  await flush()
  return {
    root,
    errors,
    warnings,
    bodyText: () => document.body.textContent ?? '',
    unmount: () => {
      app.unmount()
      root.remove()
      document.body.innerHTML = ''
    },
  }
}
