// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { XitekitPage, createXitekit, type Form, type Layout, type SharedProps } from '../src/index.ts'
import { rowIds } from '../src/motion.ts'
import { fixture } from './helpers/fixtures.ts'
import { mount, type Mounted } from './helpers/mount.ts'

const login = fixture<Form>('auth/valid/login.json')
const xk: SharedProps = { ...fixture<SharedProps>('shared-props/valid/auth-page.json'), layout: fixture<Layout>('layout/valid/auth.json') }
let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

describe('motion', () => {
  it('animates by default (reduced motion is handled by motion-safe / motion-reduce)', async () => {
    mounted = await mount(XitekitPage, { schema: login, xk, errors: { email: 'Wrong.' } }, createXitekit(), '/login')
    expect(mounted.root.querySelector('[data-xk="auth-content"]')?.className).toContain('starting:opacity-0')
    // The field error rises in.
    expect(mounted.root.innerHTML).toContain('motion-safe:animate')
  })

  it('createXitekit({ motion: false }) leaves the enter classes out', async () => {
    mounted = await mount(XitekitPage, { schema: login, xk, errors: { email: 'Wrong.' } }, createXitekit({ motion: false }), '/login')
    expect(mounted.root.querySelector('[data-xk="auth-content"]')?.className).not.toContain('starting:')
    expect(mounted.root.innerHTML).not.toContain('motion-safe:animate')
  })

  it('keys rows by record key, and by index when keys are missing or repeat', () => {
    expect(rowIds([{ key: 1 }, { key: 'a' }])?.({ key: 1 }, 0)).toBe('k:1')
    expect(rowIds([{ key: 1 }, { key: 1 }])).toBeUndefined()
    expect(rowIds([{ key: 1 }, {}])).toBeUndefined()
  })
})
