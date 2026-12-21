// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { XitekitChangesBlock, detailBody, type Detail, type DetailBlockView } from '../src/index.ts'
import { fixture } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

function changes(path: string): DetailBlockView | undefined {
  return detailBody(fixture<Detail>(path))?.blocks?.find((block) => block.id === 'changes')
}

describe('changes block (D249, XIT-574)', () => {
  it('reads the items of an update, a masked one without a value', () => {
    const block = changes('detail/valid/blocks-changes.json')
    expect(block).toMatchObject({
      type: 'changes',
      event: 'updated',
      title: 'Changes',
      items: [
        { name: 'name', label: 'Name', masked: false, old: 'Alpha', new: 'Alpha Widget' },
        { name: 'note', label: 'Note', masked: false, old: null, new: 'Fragile' },
        { name: 'price', label: 'Price', masked: true },
      ],
    })
  })

  it('keeps a created or deleted block, and an empty one', () => {
    expect(changes('detail/valid/blocks-changes-created.json')).toMatchObject({ type: 'changes', event: 'created' })
    expect(changes('detail/valid/blocks-changes-deleted-empty.json')).toMatchObject({ type: 'changes', event: 'deleted', items: [] })
  })

  it.each([
    'changes-unknown-event.json',
    'changes-number-value.json',
    'changes-duplicate-field.json',
  ])('leaves out the block of %s', (name) => {
    expect(changes(`detail/invalid/${name}`)).toBeUndefined()
  })

  it('never shows a value beside a masked flag', () => {
    const block = changes('detail/invalid/changes-masked-with-value.json')
    expect(block?.type === 'changes' ? block.items : []).toEqual([{ name: 'price', label: 'Price', masked: true }])
  })

  it('reads any masked member as masked', () => {
    const block = changes('detail/invalid/changes-masked-false.json')
    expect(block?.type === 'changes' ? block.items.every((item) => item.masked) : false).toBe(true)
  })

  it('ignores a before value on a created item and an after value on a deleted one', () => {
    const created = changes('detail/invalid/changes-created-with-old.json')
    const deleted = changes('detail/invalid/changes-deleted-with-new.json')
    expect(created?.type === 'changes' ? created.items.map((item) => (item.masked ? undefined : item.old)) : ['x']).toEqual(created?.type === 'changes' ? created.items.map(() => null) : [])
    expect(deleted?.type === 'changes' ? deleted.items.map((item) => (item.masked ? undefined : item.new)) : ['x']).toEqual(deleted?.type === 'changes' ? deleted.items.map(() => null) : [])
  })

  it('draws no value of a masked item that carries one', async () => {
    const block = changes('detail/invalid/changes-masked-with-value.json')
    if (block?.type !== 'changes') throw new Error('no block')
    mounted = await mount(XitekitChangesBlock, { event: block.event, items: block.items })
    await flush()
    expect(mounted.root.textContent).not.toContain('10.00')
    expect(mounted.root.querySelector('[data-xk-change="price"] [data-xk="change-old"]')?.textContent?.trim()).toBe('Changed (hidden)')
  })

  it('cuts a value over 1000 code points', () => {
    const long = '😀'.repeat(1200)
    const body = detailBody({
      kind: 'detail',
      id: 'x',
      endpoint: '/_xk/x',
      title: 'X',
      blocks: [{ type: 'changes', id: 'changes', event: 'updated', items: [{ name: 'note', label: 'Note', old: long, new: 'b' }] }],
    } as unknown as Detail)
    const block = body?.blocks?.[0]
    const old = block?.type === 'changes' && !block.items[0]!.masked ? block.items[0]!.old : undefined
    expect(Array.from(old ?? '')).toHaveLength(1000)
    expect(old?.endsWith('…')).toBe(true)
  })

  it('draws field, before and after, the masked text and the empty text', async () => {
    const block = changes('detail/valid/blocks-changes.json')
    if (block?.type !== 'changes') throw new Error('no block')
    mounted = await mount(XitekitChangesBlock, { event: block.event, items: block.items, title: block.title })
    await flush()
    const root = mounted.root
    expect(root.querySelector('[data-xk="changes-event"]')?.textContent?.trim()).toBe('Updated')
    expect([...root.querySelectorAll('thead th')].map((th) => th.textContent?.trim())).toEqual(['Field', 'Before', 'After'])
    expect(root.querySelector('[data-xk-change="name"] [data-xk="change-new"]')?.textContent?.trim()).toBe('Alpha Widget')
    expect(root.querySelector('[data-xk-change="note"] [data-xk="change-old"]')?.textContent?.trim()).toBe('—')
    expect(root.querySelector('[data-xk-change="price"] [data-xk="change-old"]')?.textContent?.trim()).toBe('Changed (hidden)')
  })

  it('has no before column for a created entry', async () => {
    const block = changes('detail/valid/blocks-changes-created.json')
    if (block?.type !== 'changes') throw new Error('no block')
    mounted = await mount(XitekitChangesBlock, { event: block.event, items: block.items })
    await flush()
    expect(mounted.root.querySelector('[data-xk="change-old"]')).toBeNull()
    expect([...mounted.root.querySelectorAll('thead th')]).toHaveLength(2)
  })
})
