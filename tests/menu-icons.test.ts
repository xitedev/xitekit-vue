import { addCollection } from '@iconify/vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import type { Menu } from '../src/index.ts'
import { menuIconNames, useMissingIcons } from '../src/layouts/menuIcons.ts'

const iconify = vi.hoisted(() => ({ load: vi.fn<(name: string) => Promise<unknown>>() }))
vi.mock('@iconify/vue', async (original) => ({ ...(await original<typeof import('@iconify/vue')>()), loadIcon: iconify.load }))

describe('menuIconNames', () => {
  it('collects icons of groups and links at every level, once each', () => {
    const menu: Menu = [
      { type: 'item', id: 'a', title: 'A', href: '/a', icon: 'i-lucide-house' },
      { type: 'divider', id: 'd' },
      {
        type: 'group',
        id: 'g',
        title: 'G',
        icon: 'i-lucide-folder',
        children: [{ type: 'group', id: 'h', title: 'H', children: [{ type: 'item', id: 'b', title: 'B', href: '/b', icon: 'i-lucide-house' }] }],
      },
    ]
    expect(menuIconNames(menu)).toEqual(['i-lucide-house', 'i-lucide-folder'])
    expect(menuIconNames(undefined)).toEqual([])
  })
})

describe('useMissingIcons', () => {
  beforeEach(() => vi.stubGlobal('window', {}))
  afterEach(() => {
    iconify.load.mockReset()
    vi.unstubAllGlobals()
  })

  it('asks nothing during a server render', () => {
    vi.unstubAllGlobals()
    const scope = effectScope()
    const missing = scope.run(() => useMissingIcons(() => ['i-mdi-gone']))!
    expect(iconify.load).not.toHaveBeenCalled()
    expect(missing.value.size).toBe(0)
    scope.stop()
  })

  it('marks only the icons Iconify cannot load, and asks for each once', async () => {
    addCollection({ prefix: 'xktest', icons: { here: { body: '<path d="M0 0"/>' } } })
    iconify.load.mockImplementation((name) => (name === 'mdi-gone' ? Promise.reject(new Error('missing')) : Promise.resolve({})))
    const names = ref(['i-xktest-here', 'i-mdi-gone', 'i-mdi-later'])
    const scope = effectScope()
    const missing = scope.run(() => useMissingIcons(() => names.value))!
    await vi.waitFor(() => expect([...missing.value]).toEqual(['i-mdi-gone']))
    expect(iconify.load.mock.calls.map(([name]) => name)).toEqual(['mdi-gone', 'mdi-later'])
    names.value = [...names.value, 'i-mdi-gone']
    await nextTick()
    expect(iconify.load).toHaveBeenCalledTimes(2)
    scope.stop()
  })

  it('ignores answers that come after its scope ended', async () => {
    let fail: (reason: Error) => void = () => {}
    iconify.load.mockReturnValue(new Promise((_, reject) => (fail = reject)))
    const scope = effectScope()
    const missing = scope.run(() => useMissingIcons(() => ['i-mdi-slow']))!
    scope.stop()
    fail(new Error('missing'))
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(missing.value.size).toBe(0)
  })
})
