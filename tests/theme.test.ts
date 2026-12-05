// @vitest-environment happy-dom
/* eslint-disable vue/one-component-per-file -- small throwaway apps per test */
import UBadge from '@nuxt/ui/components/Badge.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h } from 'vue'
import { createXitekit, themeCss } from '../src/index.ts'

const GRADIENT = 'linear-gradient(135deg, #7c3aed, #c026d3)'

afterEach(() => {
  document.head.querySelector('style[data-xk-theme]')?.remove()
})

function surfaces(css: string): string {
  const layer = css.split('\n').find((rule) => rule.startsWith('@layer components { '))!
  return layer.slice('@layer components { '.length).split(' { ')[0]!
}

describe('gradient primary theme', () => {
  it('sets the gradient and the solid fallback, and paints only solid primary surfaces', () => {
    const css = themeCss({ primaryGradient: GRADIENT, primary: '#7c3aed' })
    expect(css).toContain(`:root, :host, .light, .dark { --xk-primary-gradient: ${GRADIENT}; --ui-primary: #7c3aed; --xk-primary-foreground: #fff; }`)
    expect(css).toContain('background-image: var(--xk-primary-gradient); background-origin: border-box; background-repeat: no-repeat;')
    expect(css).toContain('@layer components')
    // Solid buttons keep the foreground in dark mode too, over Nuxt UI's `text-inverted` utility.
    expect(css).toContain('@layer utilities { [class~="bg-primary"][class~="text-inverted"] { color: var(--xk-primary-foreground); } }')
    expect(themeCss({ primary: 'oklch(0.6 0.25 300)' })).toBe(':root, :host, .light, .dark { --ui-primary: oklch(0.6 0.25 300); }')
    expect(themeCss({ primaryGradient: GRADIENT, primaryGradientDark: 'linear-gradient(#a78bfa, #f0abfc)', primaryDark: '#a78bfa', primaryForeground: '#111' })).toContain(
      '.dark { --xk-primary-gradient: linear-gradient(#a78bfa, #f0abfc); --ui-primary: #a78bfa; }',
    )
    expect(themeCss(undefined)).toBe('')
  })

  it('refuses values that are not a gradient or could break out of the style sheet', () => {
    for (const bad of [
      '#7c3aed',
      'url(x)',
      'linear-gradient(red, blue); } body { display: none',
      'linear-gradient(red, blue)</style><script>',
      'linear-gradient(red /* x */, blue)',
      'linear-gradient(red, blue), url(https://example.com/x.png)',
      'linear-gradient((red, blue)',
      'linear-gradient(red, "blue)',
      'linear-gradient(red, blue !important)',
      '',
    ]) {
      expect(themeCss({ primaryGradient: bad }), bad).toBe('')
    }
    for (const bad of ['red; } * { color: red', 'linear-gradient(red, blue)', 'rgb(1 2 3) url(x)', 'var(x)']) {
      expect(themeCss({ primary: bad }), bad).toBe('')
    }
  })

  it('matches solid primary buttons and badges, not tints or other colours', () => {
    const selector = surfaces(themeCss({ primaryGradient: GRADIENT }))
    const host = document.createElement('div')
    document.body.append(host)
    const app = createApp({
      render: () => [
        h(UButton, { color: 'primary', label: 'Save', 'data-test': 'solid' }),
        h(UButton, { color: 'primary', variant: 'soft', label: 'Soft', 'data-test': 'soft' }),
        h(UButton, { color: 'neutral', label: 'Other', 'data-test': 'neutral' }),
        h(UBadge, { color: 'primary', label: 'New', 'data-test': 'badge' }),
      ],
    })
    app.mount(host)
    const matches = (name: string) => host.querySelector(`[data-test="${name}"]`)!.matches(selector)
    expect(matches('solid')).toBe(true)
    expect(matches('badge')).toBe(true)
    expect(matches('soft')).toBe(false)
    expect(matches('neutral')).toBe(false)
    app.unmount()
    host.remove()
  })

  it('matches the other primary surfaces Nuxt UI paints solid', () => {
    const selector = surfaces(themeCss({ primaryGradient: GRADIENT }))
    const element = (html: string) => {
      const host = document.createElement('div')
      host.innerHTML = html
      return host.querySelector('[data-test]')!
    }
    expect(element('<button class="border-2 data-[state=checked]:bg-primary" data-state="checked" data-test></button>').matches(selector)).toBe(true)
    expect(element('<button class="border-2 data-[state=checked]:bg-primary" data-state="unchecked" data-test></button>').matches(selector)).toBe(false)
    expect(element('<div class="data-selected:bg-primary" data-selected="" data-test></div>').matches(selector)).toBe(true)
    expect(element('<div class="data-selected:bg-primary" data-test></div>').matches(selector)).toBe(false)
    expect(element('<div class="group" data-state="completed"><span class="group-data-[state=completed]:bg-primary" data-test></span></div>').matches(selector)).toBe(true)
    expect(element('<div class="group" data-state="inactive"><span class="group-data-[state=active]:bg-primary" data-test></span></div>').matches(selector)).toBe(false)
    expect(themeCss({ primaryGradient: GRADIENT })).toContain('[class~="after:bg-primary"]::after')
  })

  it('adds the style element on install, once', () => {
    const xitekit = createXitekit({ theme: { primaryGradient: GRADIENT } })
    createApp({ render: () => null }).use(xitekit)
    createApp({ render: () => null }).use(xitekit)
    const styles = document.head.querySelectorAll('style[data-xk-theme]')
    expect(styles).toHaveLength(1)
    expect(styles[0]!.textContent).toContain(GRADIENT)
    createApp({ render: () => null }).use(createXitekit())
    expect(document.head.querySelectorAll('style[data-xk-theme]')).toHaveLength(1)
    createApp({ render: () => null }).use(createXitekit({ theme: {} }))
    expect(document.head.querySelector('style[data-xk-theme]')).toBeNull()
  })
})

describe('offline icons', () => {
  it('registers the renderer icons on install, so they need no Iconify API', async () => {
    const { iconLoaded } = await import('@iconify/vue')
    const { createApp } = await import('vue')
    const { createXitekit } = await import('../src/index.ts')
    createApp({ render: () => null }).use(createXitekit())
    for (const name of ['log-in', 'trash-2', 'inbox', 'search-x', 'circle-check', 'chevron-down', 'loader-circle']) {
      expect(iconLoaded(`lucide:${name}`)).toBe(true)
    }
  })

  it('picks default icons only where the server sends none', async () => {
    const { commandIcon, submitIcon } = await import('../src/index.ts')
    expect(commandIcon('delete')).toBe('i-lucide-trash-2')
    expect(commandIcon('users.export')).toBe('i-lucide-download')
    expect(commandIcon('bulk_archive')).toBe('i-lucide-archive')
    expect(commandIcon('archive-selected')).toBe('i-lucide-archive')
    expect(commandIcon('recalculate')).toBeUndefined()
    expect(submitIcon('auth.login', false)).toBe('i-lucide-log-in')
    expect(submitIcon(undefined, true)).toBe('i-lucide-save')
    expect(submitIcon(undefined, false)).toBe('i-lucide-plus')
  })
})
