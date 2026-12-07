import { afterEach, describe, expect, it } from 'vitest'
import { navigationItems } from '../src/layouts/chrome.ts'
import { readInboxPage } from '../src/notifications/inbox.ts'
import { applyMenuBadges, clearMenuBadges, liveMenuBadges, menuBadgesStamp, readMenuBadges, resetMenuBadges } from '../src/notifications/menuBadges.ts'
import type { Menu } from '../src/spec.ts'
import { fixture, fixtureDir, refusedFixtureDir } from './helpers/fixtures.ts'

afterEach(resetMenuBadges)

const tree = fixture<Menu>('menu/valid/tree.json')

function badgeOf(groups: ReturnType<typeof navigationItems>, id: string): unknown {
  const walk = (items: ReturnType<typeof navigationItems>[number]): unknown => {
    for (const item of items) {
      if (item.value === id) {
        return item.badge ?? null
      }
      const found = item.children ? walk(item.children) : undefined
      if (found !== undefined) {
        return found
      }
    }
    return undefined
  }
  return groups.map(walk).find((found) => found !== undefined)
}

describe('menu badges (D75)', () => {
  it.each(fixtureDir('notifications/valid').filter(([path]) => path.includes('menu-badges')))('reads %s', (_path, page) => {
    expect(readInboxPage(page)?.menuBadges).toBeDefined()
  })

  it.each(refusedFixtureDir('notifications/invalid').filter(([path]) => path.includes('menu-badge')))('refuses the whole answer %s', (_path, page) => {
    expect(readInboxPage(page)).toBeUndefined()
  })

  it('refuses prototype keys and raw colors', () => {
    expect(readMenuBadges({ __proto__: { text: '1' } })).toEqual({})
    expect(readMenuBadges(JSON.parse('{"__proto__": {"text": "1"}}'))).toBeUndefined()
    expect(readMenuBadges({ orders: { text: '1', color: 'rgb(0,0,0)' } })).toBeUndefined()
  })

  it('sets, keeps and removes badges at any depth; a full visit drops them', () => {
    expect(badgeOf(navigationItems(tree), 'catalog.items')).toMatchObject({ label: '3' })
    expect(applyMenuBadges({ dashboard: { text: '99+', color: 'error' }, 'catalog.items': null, unknown: { text: '1' } }, menuBadgesStamp())).toBe(true)
    const live = navigationItems(tree, undefined, liveMenuBadges.value)
    expect(badgeOf(live, 'dashboard')).toMatchObject({ label: '99+', color: 'error' })
    expect(badgeOf(live, 'catalog.items')).toBeNull()
    applyMenuBadges({ 'catalog.items': { text: '4' } }, menuBadgesStamp())
    expect(badgeOf(navigationItems(tree, undefined, liveMenuBadges.value), 'dashboard')).toMatchObject({ label: '99+' })
    clearMenuBadges()
    expect(badgeOf(navigationItems(tree, undefined, liveMenuBadges.value), 'catalog.items')).toMatchObject({ label: '3' })
  })

  it('drops an answer whose request started before a full visit or a user change', () => {
    const started = menuBadgesStamp()
    resetMenuBadges()
    expect(applyMenuBadges({ dashboard: { text: '1' } }, started)).toBe(false)
    expect(liveMenuBadges.value).toEqual({})
  })

  it('gives external and new-tab menu links no opener (D74)', () => {
    const docs = navigationItems(tree).flat().flatMap((item) => item.children ?? []).find((item) => item.value === 'catalog.docs')
    expect(docs?.rel).toBe('noopener noreferrer')
  })
})
