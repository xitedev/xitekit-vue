// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { XitekitPage, createXitekit, type SharedProps } from '../src/index.ts'
import { formatDateValue, cellView } from '../src/dashboard/cells.ts'
import { browserZone, datetimeView, instantOfWall, readDatetimeSettings, resolveTimeZone, setDatetimeSettings, zoneShortName } from '../src/datetime.ts'
import { axisLabel, fullLabel } from '../src/chart/format.ts'
import { fromInput, toInput } from '../src/form/temporal.ts'
import { linkPath, pageTabs, userMenuGroups } from '../src/layouts/pageLinks.ts'
import { appShared, fixture, fixtureDir } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const app = appShared<SharedProps>()
const sample = fixture<Record<string, unknown>>('shared-props/valid/app-tabs-user-menu-datetime.json')
const profile = fixture('auth/valid/profile-password.json')

let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  setDatetimeSettings(undefined)
})

async function render(xk: Record<string, unknown>, url = '/profile', xitekit = createXitekit()): Promise<Mounted> {
  mounted = await mount(XitekitPage, { schema: profile, xk }, xitekit, url)
  await flush(10)
  return mounted
}

async function openUserMenu(page: Mounted): Promise<void> {
  const trigger = page.root.querySelector<HTMLButtonElement>('[data-xk="user-menu"]')!
  trigger.dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true }))
  trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  await flush(20)
}

describe('page tabs (D85)', () => {
  it('reads the valid fixtures; the current tab is `active`, else the first with the URL path', () => {
    const tabs = fixture<{ tabs: unknown }>('layout/defs/page/valid/tabs.json').tabs
    expect(pageTabs(tabs, '/elsewhere').filter((tab) => tab.current).length).toBe(1)
    const plain = fixture<{ tabs: unknown }>('layout/defs/page/valid/tabs-without-active.json').tabs
    expect(pageTabs(plain, '/profile/password/?page=2#top').map((tab) => tab.current)).toEqual([false, true, false])
    expect(pageTabs(plain, '/profile/password//').map((tab) => tab.current)).toEqual([false, false, false])
    expect(pageTabs(plain, '/nowhere').some((tab) => tab.current)).toBe(false)
  })

  it.each(fixtureDir('layout/defs/page/invalid').filter(([path]) => path.includes('tabs')))('never shows a broken tab of %s', (_path, page) => {
    const tabs = pageTabs((page as { tabs: unknown }).tabs, '/profile')
    expect(tabs.every((tab) => tab.href.startsWith('/') && !tab.href.startsWith('//'))).toBe(true)
    expect(new Set(tabs.map((tab) => tab.id)).size).toBe(tabs.length)
    expect(tabs.filter((tab) => tab.current).length).toBeLessThanOrEqual(1)
  })

  it('drops tabs that leave the app; fewer than two left shows no bar', () => {
    const tab = (id: string, href: string) => ({ id, title: id, href })
    expect(pageTabs([tab('a', '/a'), tab('b', 'https://evil.example/b')], '/a')).toEqual([])
    expect(pageTabs([tab('a', '/a'), tab('b', '//evil.example'), tab('c', 'javascript:alert(1)'), tab('d', '/d')], '/a').map((entry) => entry.id)).toEqual(['a', 'd'])
    expect(pageTabs([tab('a', '/a'), tab('a', '/b')], '/a')).toEqual([])
    expect(linkPath('/')).toBe('/')
    expect(linkPath('/a/')).toBe('/a')
  })

  it('renders a tab bar named "Page sections" under the trail, the current tab marked', async () => {
    const page = await render({ ...app, page: sample.page })
    const nav = page.root.querySelector('[data-xk="page-tabs"]')!
    expect(nav.tagName).toBe('NAV')
    expect(nav.getAttribute('aria-label')).toBe('Page sections')
    const links = [...nav.querySelectorAll('a')]
    expect(links.map((link) => [link.textContent?.trim(), link.getAttribute('href'), link.getAttribute('aria-current')])).toEqual([
      ['Profile', '/profile', 'page'],
      ['Password', '/profile/password', null],
      ['Two-factor', '/profile/two-factor', null],
    ])
    expect(page.root.querySelector('[data-xk="page-nav"]')!.compareDocumentPosition(nav) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('ignores tabs in the guest layout', async () => {
    const page = await render(fixture('shared-props/valid/guest-with-tabs-ignored.json'))
    expect(page.root.querySelector('[data-xk="page-tabs"]')).toBeNull()
  })
})

describe('server user menu (D86)', () => {
  it('reads entries into groups split at dividers; hostile, duplicate and malformed entries are dropped', () => {
    const groups = userMenuGroups(sample.userMenu, '/profile/api-keys')!
    expect(groups.map((group) => group.map((link) => [link.id, link.current]))).toEqual([[['profile', false], ['api-keys', true]], [['help', false]]])
    expect(groups[0]![1]!.badge).toEqual({ text: '2', color: 'neutral' })
    expect(userMenuGroups(undefined, '/')).toBeUndefined()
    expect(userMenuGroups([], '/')).toEqual([])
    const hostile = [
      { type: 'divider', id: 'd0' },
      { type: 'item', id: 'out', title: 'Out', href: 'https://evil.example' },
      { type: 'item', id: 'logout', title: 'Logout', href: '//evil.example/logout' },
      { type: 'group', id: 'g', title: 'G', children: [] },
      { type: 'item', id: 'ok', title: 'OK', href: '/ok' },
      { type: 'item', id: 'ok', title: 'Again', href: '/again' },
      { type: 'item', id: 'blank', title: ' ', href: '/blank' },
      { type: 'divider', id: 'd1' },
    ]
    expect(userMenuGroups(hostile, '/')!.map((group) => group.map((link) => link.id))).toEqual([['ok']])
  })

  it('shows the server entries above Sign out instead of the host links', async () => {
    const xitekit = createXitekit({ userMenu: [{ label: 'Billing', href: '/billing' }] })
    const page = await render({ ...app, userMenu: sample.userMenu }, '/help', xitekit)
    await openUserMenu(page)
    const links = [...document.querySelectorAll<HTMLAnchorElement>('[role="menu"] a[href]')]
    expect(links.map((link) => [link.textContent?.trim(), link.getAttribute('href')])).toEqual([
      ['Profile', '/profile'],
      ['API keys2', '/profile/api-keys'],
      ['Help', '/help'],
    ])
    expect(document.querySelector('[data-xk-user-link="/help"]')?.getAttribute('aria-current')).toBe('page')
    expect(document.querySelector('[data-xk-user-link="/billing"]')).toBeNull()
    const items = [...document.querySelectorAll('[role="menuitem"]')].map((item) => item.textContent?.trim())
    expect(items.at(-1)).toBe('Sign out')
  })

  it('keeps the host links when the server sends no user menu', async () => {
    const xitekit = createXitekit({ userMenu: [{ label: 'Billing', href: '/billing' }] })
    const page = await render({ ...app }, '/profile', xitekit)
    await openUserMenu(page)
    expect([...document.querySelectorAll('[role="menu"] a[href]')].map((link) => link.getAttribute('href'))).toEqual(['/billing'])
  })
})

describe('brand version (D89)', () => {
  const layout = fixture<Record<string, unknown>>('layout/valid/app-brand-version.json')

  it('shows the version small next to the brand in the app layout', async () => {
    const page = await render({ ...app, layout: { ...layout, showNotifications: false } })
    const version = page.root.querySelector('[data-xk="brand"] [data-xk="brand-version"]')
    expect(version?.textContent).toBe('0.2.0')
    expect(version?.getAttribute('title')).toBe('0.2.0+81a1f5a')
    expect(version?.closest('a')?.getAttribute('href')).toBe('/admin')
  })

  it.each([['<b>1</b>'], ['1.0 beta'], ['x'.repeat(33)], ['-1.0']])('never shows a version that breaks the pattern: %s', async (version) => {
    const page = await render({ ...app, layout: { ...layout, showNotifications: false, brand: { ...(layout.brand as object), version } } })
    expect(page.root.querySelector('[data-xk="brand-version"]')).toBeNull()
  })

  it('never shows it outside the app layout', async () => {
    const guest = fixture<Record<string, unknown>>('shared-props/valid/guest-with-tabs-ignored.json')
    const page = await render({ ...guest, layout: { kind: 'guest', brand: layout.brand } })
    expect(page.root.querySelector('[data-xk="brand"]')).not.toBeNull()
    expect(page.root.querySelector('[data-xk="brand-version"]')).toBeNull()
  })
})

describe('time zone and hour cycle (D88)', () => {
  it('reads the settings fixtures; a broken key is left out', () => {
    for (const [, value] of fixtureDir('shared-props/defs/datetimeSettings/valid')) {
      const view = readDatetimeSettings(value)
      expect(view.zoneSent).toBe('timeZone' in (value as object))
      expect(view.fallbackZone).toBeUndefined()
    }
    expect(readDatetimeSettings({ hourCycle: 'h24' })).toEqual({ dateStyle: 'medium', zoneSent: false })
    expect(readDatetimeSettings({ timeZone: '+02:00' })).toEqual({ dateStyle: 'medium', zoneSent: true, fallbackZone: browserZone() })
    expect(readDatetimeSettings({ pattern: 'dd.MM.yyyy' })).toEqual({ dateStyle: 'medium', zoneSent: false })
    expect(readDatetimeSettings({ dateStyle: 'long', hourCycle: 'h12' })).toEqual({ dateStyle: 'long', hourCycle: 'h12', zoneSent: false })
  })

  it('resolves a zone or its renamed alias, else falls back to the named browser zone', () => {
    expect(['Europe/Kyiv', 'Europe/Kiev']).toContain(resolveTimeZone('Europe/Kyiv'))
    expect(resolveTimeZone('Mars/Olympus_Mons')).toBeUndefined()
    expect(readDatetimeSettings({ timeZone: 'Mars/Olympus_Mons' }).fallbackZone).toBe(browserZone())
  })

  it('moves a wall time in a spring-forward gap forward, and takes the earlier of two at fall-back', () => {
    const zone = resolveTimeZone('Europe/Kyiv')!
    // 2026-03-29 03:00 local jumps to 04:00 (UTC+2 -> UTC+3).
    expect(new Date(instantOfWall({ year: 2026, month: 3, day: 29, hour: 3, minute: 30, second: 0 }, zone)).toISOString()).toBe('2026-03-29T01:30:00.000Z')
    // 2026-10-25 04:00 local falls back to 03:00 (UTC+3 -> UTC+2): 03:30 happens twice.
    expect(new Date(instantOfWall({ year: 2026, month: 10, day: 25, hour: 3, minute: 30, second: 0 }, zone)).toISOString()).toBe('2026-10-25T00:30:00.000Z')
    expect(new Date(instantOfWall({ year: 2026, month: 7, day: 1, hour: 12, minute: 0, second: 5 }, zone)).toISOString()).toBe('2026-07-01T09:00:05.000Z')
  })

  it('edits a datetime input as wall time in the zone and sends the UTC instant', () => {
    const zone = resolveTimeZone('Europe/Kyiv')!
    expect(toInput('2026-07-01T09:00:00Z', true, zone)).toBe('2026-07-01T12:00')
    expect(toInput('2026-07-01T09:00:07Z', true, zone)).toBe('2026-07-01T12:00:07')
    expect(fromInput('2026-07-01T12:00', true, zone)).toBe('2026-07-01T09:00:00Z')
    expect(toInput('2026-07-01T09:00:00Z', true, 'America/Argentina/Buenos_Aires')).toBe('2026-07-01T06:00')
    expect(fromInput('2026-07-01', false, zone)).toBe('2026-07-01')
  })

  it('shows instants in the zone with the hour cycle, dates unconverted, and keeps a pattern’s layout', () => {
    setDatetimeSettings({ timeZone: 'Europe/Kyiv', hourCycle: 'h12', dateStyle: 'long' })
    expect(datetimeView().hourCycle).toBe('h12')
    expect(formatDateValue('2026-07-01T21:30:00Z', 'datetime', 'en')).toBe('July 2, 2026 at 12:30 AM')
    expect(formatDateValue('2026-07-01', 'date', 'en')).toBe('July 1, 2026')
    expect(formatDateValue('2026-07-01T21:30:00Z', 'datetime', 'en', 'dd.MM.yyyy HH:mm')).toBe('02.07.2026 00:30')
    setDatetimeSettings({ timeZone: 'UTC', hourCycle: 'h23' })
    expect(formatDateValue('2026-07-01T21:30:00Z', 'datetime', 'en-US')).toBe('Jul 1, 2026, 21:30')
  })

  it('formats dates in the formatting locale and the numeric style (D252)', () => {
    expect(readDatetimeSettings(fixture('shared-props/defs/datetimeSettings/valid/uk-numeric.json'))).toMatchObject({ dateStyle: 'numeric', locale: 'uk', hourCycle: 'h23' })
    expect(readDatetimeSettings({ locale: 'en_US' })).toEqual({ dateStyle: 'medium', zoneSent: false })
    expect(readDatetimeSettings({ locale: 'zz' })).toEqual({ dateStyle: 'medium', zoneSent: false })
    expect(readDatetimeSettings({ dateStyle: 'digits' })).toEqual({ dateStyle: 'medium', zoneSent: false })
    setDatetimeSettings(fixture('shared-props/valid/app-datetime-locale.json').datetime)
    expect(formatDateValue('2026-12-26T13:04:00Z', 'datetime', 'en')).toBe('26.12.2026, 15:04')
    expect(formatDateValue('2026-12-26', 'date', 'en')).toBe('26.12.2026')
    expect(formatDateValue('2026-12-26T13:04:00Z', 'datetime', 'en', 'd MMM yyyy')).toMatch(/^26 груд/)
    expect(axisLabel('2026-12-26', 'date', 'day', 'en')).toBe('26.12')
    expect(axisLabel('2026-12-01', 'date', 'month', 'en')).toBe('12.2026')
    expect(fullLabel('2026-12-26T13:00:00Z', 'datetime', 'hour', 'en')).toBe('26.12.2026, 15:00')
    setDatetimeSettings({ locale: 'en-GB', dateStyle: 'numeric', timeZone: 'UTC' })
    expect(formatDateValue('2026-12-26T13:04:00Z', 'datetime', 'uk')).toBe('26/12/2026, 13:04')
    setDatetimeSettings({ dateStyle: 'numeric', timeZone: 'UTC', hourCycle: 'h12' })
    expect(formatDateValue('2026-12-26T13:04:00Z', 'datetime', 'en-US')).toBe('12/26/2026, 1:04 PM')
    setDatetimeSettings({ locale: 'uk', timeZone: 'UTC' })
    expect(formatDateValue('2026-12-26', 'date', 'en')).toMatch(/^26 груд\. 2026/)
    setDatetimeSettings(undefined)
  })

  it('applies the hour cycle to time columns, never converting them', () => {
    const cell = (v: string) => cellView({ type: 'text', name: 't', format: 'time' } as never, { v } as never, 'en-US').text
    expect(cell('14:05')).toBe('14:05')
    setDatetimeSettings({ hourCycle: 'h12', timeZone: 'Asia/Tokyo' })
    expect(cell('14:05')).toBe('2:05 PM')
    setDatetimeSettings({ hourCycle: 'h23' })
    expect(cell('14:05:09')).toBe('14:05:09')
    expect(cellView({ type: 'text', name: 't', format: 'time' } as never, { v: '09:05' } as never, 'uk').text).toBe('09:05')
  })

  it('draws datetime chart labels in the zone; date labels stay unconverted', () => {
    setDatetimeSettings({ timeZone: 'Asia/Tokyo', hourCycle: 'h23' })
    expect(fullLabel('2026-07-01T21:30:00Z', 'datetime', 'hour', 'en-US')).toBe('Jul 2, 2026, 06:30')
    expect(axisLabel('2026-12-31T20:00:00Z', 'datetime', 'quarter', 'en-US')).toBe('Q1 2027')
    expect(fullLabel('2026-07-01', 'date', 'day', 'en-US')).toBe('Jul 1, 2026')
  })

  it('names the zone of a datetime input whenever the server sends one', async () => {
    const form = {
      $v: 1,
      kind: 'form',
      id: 'events.edit',
      mode: 'page',
      title: 'Event',
      fields: [{ type: 'datetime', name: 'starts_at', label: 'Starts', time: true }],
      values: { starts_at: '2026-07-01T09:00:00Z' },
    }
    mounted = await mount(XitekitPage, { schema: form, xk: { ...app, datetime: { timeZone: 'Europe/Kyiv' } } }, createXitekit(), '/events/1')
    await flush(10)
    expect(mounted.root.querySelector<HTMLInputElement>('input[name="starts_at"]')!.value).toBe('2026-07-01T12:00')
    // The name at the edited value (summer time), not at today's date.
    expect(mounted.root.querySelector('[data-xk="datetime-zone"]')?.textContent).toBe(zoneShortName(resolveTimeZone('Europe/Kyiv'), 'en', new Date('2026-07-01T09:00:00Z')))
    expect(mounted.root.querySelector('[data-xk="datetime-formatted"]')?.textContent?.trim()).toContain('12:00')
    expect(mounted.root.querySelector<HTMLInputElement>('input[name="starts_at"]')!.max).toBe('')
    mounted.unmount()
    mounted = await mount(XitekitPage, { schema: form, xk: { ...app } }, createXitekit(), '/events/1')
    await flush(10)
    expect(mounted.root.querySelector('[data-xk="datetime-zone"]')).toBeNull()
  })

  it('names the browser zone once in the page chrome when the server zone cannot be resolved', async () => {
    const page = await render({ ...app, datetime: { timeZone: 'Mars/Olympus_Mons' } })
    expect(page.root.querySelector('[data-xk="time-zone-note"]')?.textContent?.trim()).toBe(browserZone())
  })
})
