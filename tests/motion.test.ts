// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, shallowRef } from 'vue'
import { XitekitPage, XitekitTableView, createXitekit, type Form, type Layout, type SharedProps, type Table, type TableData } from '../src/index.ts'
import { queryFromMeta, tableControls } from '../src/table/query.ts'
import { fixture } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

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

  it('rises in only rows new to the page on a reload, not on first render or a full page change', async () => {
    const table = fixture<Table>('table/valid/full.json')
    const first = fixture<TableData>('table-data/valid/full.json')
    const controls = tableControls(table)
    const data = shallowRef<TableData>(first)
    const Host = defineComponent({ setup: () => () => h(XitekitTableView, { table, data: data.value, controls, query: queryFromMeta(data.value.meta, controls) }) })
    mounted = await mount(Host)
    const rising = () => mounted!.root.querySelectorAll('tbody tr[class*="motion-safe:animate"]').length
    expect(rising()).toBe(0)
    const [kept] = first.rows
    data.value = { ...first, rows: [{ ...kept!, key: 'brand-new' }, ...first.rows] }
    await flush()
    expect(rising()).toBe(1)
    data.value = { ...first, rows: first.rows.map((row, index) => ({ ...row, key: `other-${index}` })) }
    await flush()
    expect(rising()).toBe(0)
  })
})
