// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { XitekitPage, createXitekit, type Form, type SharedProps } from '../src/index.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const guest: SharedProps = { i18n: {}, locale: 'en', user: null }
let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

describe('form inline text (§8.2)', () => {
  it('renders field help and the form description as inline text, and keeps the help described', async () => {
    const schema = {
      $v: 1,
      kind: 'form',
      id: 'admin.clients.create',
      mode: 'page',
      endpoint: '/_xk/form/admin.clients',
      title: 'Client',
      description: 'Fill <b>all</b> fields',
      fields: [{ type: 'text', name: 'name', label: 'Name', help: 'See <a href="/docs">docs</a> <a href="javascript:x()">bad</a> or <i>ask</i>, a < b' }],
      values: { name: '' },
    } as unknown as Form
    mounted = await mount(XitekitPage, { schema, xk: guest, errors: {} }, createXitekit())
    await flush()
    const root = mounted.root
    expect(root.querySelector('b')?.textContent).toBe('all')
    const input = root.querySelector<HTMLInputElement>('input[name="name"]')!
    const help = [...(input.getAttribute('aria-describedby') ?? '').split(' ')].map((id) => document.getElementById(id)).find((el) => el?.textContent?.includes('See'))
    expect(help).toBeDefined()
    expect(help!.textContent).toBe('See docs bad or ask, a < b')
    const links = help!.querySelectorAll('a')
    expect(links).toHaveLength(1)
    expect(links[0].getAttribute('href')).toBe('/docs')
    expect(links[0].getAttribute('target')).toBe('_blank')
    expect(links[0].getAttribute('rel')).toBe('noopener noreferrer')
    expect(help!.querySelector('i')?.textContent).toBe('ask')
  })
})
