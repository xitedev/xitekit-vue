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
  return css.split('\n').find((rule) => rule.includes('background-image'))!.split(' { ')[0]!
}

describe('gradient primary theme', () => {
  it('sets the gradient and the solid fallback, and paints only solid primary surfaces', () => {
    const css = themeCss({ primaryGradient: GRADIENT, primary: '#7c3aed' })
    expect(css).toContain(`:root:root, :root:root.dark { --xk-primary-gradient: ${GRADIENT}; --ui-primary: #7c3aed; }`)
    expect(css).toContain('background-image: var(--xk-primary-gradient)')
    expect(themeCss({ primary: 'oklch(0.6 0.25 300)' })).toBe(':root:root, :root:root.dark { --ui-primary: oklch(0.6 0.25 300); }')
    expect(themeCss(undefined)).toBe('')
  })

  it('refuses values that are not a gradient or could break out of the style sheet', () => {
    for (const bad of ['#7c3aed', 'url(x)', 'linear-gradient(red, blue); } body { display: none', 'linear-gradient(red, blue)</style><script>', 'linear-gradient(red /* x */, blue)', '']) {
      expect(themeCss({ primaryGradient: bad }), bad).toBe('')
    }
    expect(themeCss({ primary: 'red; } * { color: red' })).toBe('')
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
