// @vitest-environment happy-dom
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { iconLoaded } from '@iconify/vue'
import { createApp } from 'vue'
import { describe, expect, it } from 'vitest'
import { commandIcon, createXitekit, lucideIcons, submitIcon } from '../src/index.ts'
import { readCommand } from '../src/table/commands.ts'
import { readBulkCommand } from '../src/table/protocol.ts'

function lucideNames(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) {
      return lucideNames(path)
    }
    return path.endsWith('lucide.ts') ? [] : [...readFileSync(path, 'utf8').matchAll(/i-lucide-([a-z0-9-]+)/g)].map((match) => match[1]!)
  })
}

describe('offline icons', () => {
  it('bundles every Lucide icon the renderer names (run `npm run icons` after adding one)', () => {
    const bundled = new Set([...Object.keys(lucideIcons.icons), ...Object.keys(lucideIcons.aliases ?? {})])
    expect(lucideNames(join(__dirname, '../src')).filter((name) => !bundled.has(name))).toEqual([])
  })

  it('registers the set on install, so the icons need no Iconify API', () => {
    createApp({ render: () => null }).use(createXitekit())
    for (const name of ['log-in', 'trash-2', 'inbox', 'search-x', 'circle-check', 'chevron-down', 'loader-circle', 'grip-vertical']) {
      expect(iconLoaded(`lucide:${name}`)).toBe(true)
    }
  })
})

describe('default icons', () => {
  it('picks a command icon from the first known verb in the key', () => {
    expect(commandIcon('delete')).toBe('i-lucide-trash-2')
    expect(commandIcon('bulk_delete')).toBe('i-lucide-trash-2')
    expect(commandIcon('archive-selected')).toBe('i-lucide-archive')
    expect(commandIcon('exportCsv')).toBe('i-lucide-download')
    expect(commandIcon('restore_deleted')).toBe('i-lucide-rotate-ccw')
    expect(commandIcon('recalculate')).toBeUndefined()
    expect(commandIcon('remove')).toBeUndefined()
  })

  it('uses submit.icon, else the preset icon, else save', () => {
    expect(submitIcon({ preset: 'auth.login' })).toBe('i-lucide-log-in')
    expect(submitIcon({ preset: 'auth.login', submit: { icon: 'i-lucide-arrow-right' } })).toBe('i-lucide-arrow-right')
    expect(submitIcon({})).toBe('i-lucide-save')
  })

  it('keeps a server icon on commands and bulk commands, and adds one only without it', () => {
    expect(readCommand({ key: 'delete', kind: 'action', title: 'Delete', scope: 'row' }, 'row')?.icon).toBe('i-lucide-trash-2')
    expect(readCommand({ key: 'delete', kind: 'action', title: 'Delete', scope: 'row', icon: 'i-lucide-x' }, 'row')?.icon).toBe('i-lucide-x')
    expect(readBulkCommand({ key: 'export', kind: 'action', title: 'Export', scope: 'bulk' })?.icon).toBe('i-lucide-download')
    expect(readBulkCommand({ key: 'export', kind: 'action', title: 'Export', scope: 'bulk', icon: 'i-lucide-file' })?.icon).toBe('i-lucide-file')
  })
})
