// @vitest-environment happy-dom
/* eslint-disable vue/one-component-per-file -- small host pages built per test */
import { defineComponent, h, ref, type Component } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitMcpSettings, XitekitSessionSettings, XitekitSocialSettings, XitekitTwoFactorSettings, type Form } from '../src/index.ts'
import { fixture } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const mcp = fixture<Form>('auth/valid/profile-mcp.json')
const sessions = fixture<Form>('auth/valid/profile-sessions.json')
const twoFactor = fixture<Form>('auth/valid/profile-twofactor-enabled.json')
const social = fixture<Form>('auth/valid/profile-social.json')

let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
})

function expectClosed(root: HTMLElement): void {
  expect(root.querySelector('[data-xk="form-invalid"]')?.getAttribute('data-xk-reason')).toBe('preset-mismatch')
  expect(root.querySelector('[data-xk-preset]')).toBeNull()
  expect(root.querySelector('button, form, input')).toBeNull()
}

/** An application's own profile page: its own heading, then one xitekit block. */
function customPage(block: Component, form: Form): Component {
  return defineComponent({
    render: () => h('main', [h('h1', { 'data-test': 'own-heading' }, 'My profile'), h(block, { form })]),
  })
}

describe('profile settings blocks on a custom page', () => {
  it.each([
    ['profile.mcp', XitekitMcpSettings, mcp],
    ['profile.sessions', XitekitSessionSettings, sessions],
    ['profile.twofactor', XitekitTwoFactorSettings, twoFactor],
    ['profile.social', XitekitSocialSettings, social],
  ] as const)('renders the %s block inside the page', async (preset, block, form) => {
    mounted = await mount(customPage(block, form))
    await flush()
    expect(mounted.root.querySelector('[data-test="own-heading"]')).not.toBeNull()
    expect(mounted.root.querySelector(`[data-xk-preset="${preset}"]`)).not.toBeNull()
    expect(mounted.root.querySelector('[data-xk="form-invalid"]')).toBeNull()
    expect(mounted.errors).toEqual([])
  })

  it.each([
    ['mcp block, two-factor form', XitekitMcpSettings, twoFactor],
    ['sessions block, mcp form', XitekitSessionSettings, mcp],
    ['sessions block, modal mode', XitekitSessionSettings, { ...sessions, mode: 'modal' } as Form],
    ['two-factor block, social form', XitekitTwoFactorSettings, social],
    ['social block, mcp form', XitekitSocialSettings, mcp],
    ['mcp block, consent page', XitekitMcpSettings, fixture<Form>('auth/valid/consent.json')],
    ['mcp block, modal mode', XitekitMcpSettings, { ...mcp, mode: 'modal' } as Form],
    ['mcp block, a table', XitekitMcpSettings, { ...mcp, kind: 'table' } as unknown as Form],
    ['mcp block, no form', XitekitMcpSettings, null as unknown as Form],
  ] as const)('fails closed: %s', async (_, block, form) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    mounted = await mount(customPage(block, form))
    await flush()
    expectClosed(mounted.root)
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('block is not rendered'))
  })

  it('closes when the form is swapped for one of another preset', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const form = ref<Form>(mcp)
    mounted = await mount(
      defineComponent({ render: () => h(XitekitMcpSettings, { form: form.value }) }),
    )
    await flush()
    expect(mounted.root.querySelector('[data-xk-preset="profile.mcp"]')).not.toBeNull()
    form.value = social
    await flush()
    expectClosed(mounted.root)
  })

  it('leaves a malformed form of the right preset to the renderer', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const fields = [...mcp.fields, mcp.fields[0]!]
    mounted = await mount(customPage(XitekitMcpSettings, { ...mcp, fields } as Form))
    await flush()
    expect(mounted.root.querySelector('[data-xk="form-invalid"]')?.getAttribute('data-xk-reason')).toBe('duplicate-names')
  })
})
