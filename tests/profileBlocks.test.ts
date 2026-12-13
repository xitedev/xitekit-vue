// @vitest-environment happy-dom
import { defineComponent, h, type Component } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { XitekitMcpSettings, XitekitSocialSettings, XitekitTwoFactorSettings, type Form } from '../src/index.ts'
import { fixture } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const mcp = fixture<Form>('auth/valid/profile-mcp.json')
const twoFactor = fixture<Form>('auth/valid/profile-twofactor-enabled.json')
const social = fixture<Form>('auth/valid/profile-social.json')

let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

/** An application's own profile page: its own heading, then one xitekit block. */
function customPage(block: Component, form: Form): Component {
  return defineComponent({
    render: () => h('main', [h('h1', { 'data-test': 'own-heading' }, 'My profile'), h(block, { form })]),
  })
}

describe('profile settings blocks on a custom page', () => {
  it.each([
    ['profile.mcp', XitekitMcpSettings, mcp],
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

  it('fails closed on a form of another preset', async () => {
    mounted = await mount(customPage(XitekitMcpSettings, twoFactor))
    await flush()
    const invalid = mounted.root.querySelector('[data-xk="form-invalid"]')
    expect(invalid?.getAttribute('data-xk-reason')).toBe('preset-mismatch')
    expect(mounted.root.querySelector('[data-xk-preset]')).toBeNull()
    expect(mounted.root.querySelector('button[type="submit"], form')).toBeNull()
  })
})
