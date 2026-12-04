#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

// Permissive / MIT-compatible licenses. MPL-2.0 is file-level copyleft and
// comes from Tailwind 4's lightningcss native bindings. CC-BY-3.0 is the SPDX
// exception list shipped by the license checker itself.
const ALLOWED = [
  'MIT',
  'ISC',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'Apache-2.0',
  '0BSD',
  'CC0-1.0',
  'Unlicense',
  'BlueOak-1.0.0',
  'Python-2.0',
  'OFL-1.1',
  'MPL-2.0',
  'CC-BY-3.0',
].join(';')

// Nuxt UI drawer adapter. Upstream LICENSE is MIT; the published package.json
// omits the license field, so the checker reports UNKNOWN.
const EXCLUDE_PACKAGES = 'vaul-vue@0.4.1'

const licenseText = await readFile(join(ROOT, 'LICENSE'), 'utf8')
if (!licenseText.includes('MIT License') || !licenseText.includes('Copyright (c) 2026 xitedev')) {
  throw new Error('LICENSE must remain the MIT license of xitedev (2026)')
}

const result = spawnSync(
  'npx',
  [
    'license-checker-rseidelsohn',
    '--excludePrivatePackages',
    '--excludePackages',
    EXCLUDE_PACKAGES,
    '--onlyAllow',
    ALLOWED,
    '--summary',
  ],
  {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: 'inherit',
  },
)

if (result.status !== 0) {
  process.exit(result.status ?? 1)
}

console.log('Dependency licenses are MIT-compatible.')
