#!/usr/bin/env node
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

const ALLOWED = new Set([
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
  'CC-BY-3.0',
  'MIT AND CC-BY-3.0',
  '(MIT AND CC-BY-3.0)',
])

// Per-package exceptions. These IDs stay in the checker inventory; they are
// never passed to --excludePackages. A future UNKNOWN package still fails.
const PACKAGE_EXCEPTIONS = {
  'vaul-vue@0.4.1': {
    allowUnknown: true,
    reason:
      'Published tarball omits the license field. Upstream LICENSE is MIT (unovue/vaul-vue@fafb0507c8845c34d232ebed51068428685329f1).',
    licenseUrl:
      'https://raw.githubusercontent.com/unovue/vaul-vue/fafb0507c8845c34d232ebed51068428685329f1/LICENSE',
    licenseSha256: 'ba02930e278b4ed6b564150a261b50319b5cef2a965b7470ae13498ece835944',
  },
  // Owner decision (roadmap P4.1, 2026-12-07): axe-core is MPL-2.0 and allowed
  // as a dev dependency only, for the accessibility checks in e2e. Neither is
  // bundled into the library or the playground; the check below fails if the
  // lockfile ever marks them as non-dev.
  '@axe-core/playwright@4.14.1': {
    devOnlyLicense: 'MPL-2.0',
    reason: 'Accessibility checks in e2e (e2e/a11y.spec.ts); dev dependency only, never shipped.',
  },
  'axe-core@4.14.1': {
    devOnlyLicense: 'MPL-2.0',
    reason: 'Rule engine of @axe-core/playwright; dev dependency only, never shipped.',
  },
}

const lock = JSON.parse(await readFile(join(ROOT, 'package-lock.json'), 'utf8'))

function isDevOnly(id) {
  const name = id.slice(0, id.lastIndexOf('@'))
  const version = id.slice(id.lastIndexOf('@') + 1)
  const entries = Object.entries(lock.packages ?? {}).filter(([path, entry]) => path.endsWith(`node_modules/${name}`) && entry.version === version)
  return entries.length > 0 && entries.every(([, entry]) => entry.dev === true)
}

const licenseText = await readFile(join(ROOT, 'LICENSE'), 'utf8')
if (!licenseText.includes('MIT License') || !licenseText.includes('Copyright (c) 2026 xitedev')) {
  throw new Error('LICENSE must remain the MIT license of xitedev (2026)')
}

function licenseNames(value) {
  if (Array.isArray(value)) {
    return value.flatMap(licenseNames)
  }
  if (typeof value !== 'string' || value.length === 0 || value === 'UNKNOWN') {
    return []
  }
  return [value]
}

function isLightningcss(id) {
  return id.startsWith('lightningcss@') || id.startsWith('lightningcss-')
}

function isAllowed(id, licenses) {
  if (isLightningcss(id)) {
    return licenses.length === 1 && licenses[0] === 'MPL-2.0'
  }
  return licenses.length > 0 && licenses.every((license) => ALLOWED.has(license))
}

async function verifyPinnedMit(exception) {
  const response = await fetch(exception.licenseUrl)
  if (!response.ok) {
    throw new Error(`Failed to fetch exception LICENSE (${response.status}): ${exception.licenseUrl}`)
  }
  const hash = createHash('sha256')
    .update(Buffer.from(await response.arrayBuffer()))
    .digest('hex')
  if (hash !== exception.licenseSha256) {
    throw new Error(`Exception LICENSE hash ${hash} does not match pinned MIT text ${exception.licenseSha256}`)
  }
}

const result = spawnSync(
  'npx',
  [
    'license-checker-rseidelsohn',
    '--excludePrivatePackages',
    '--json',
  ],
  {
    cwd: ROOT,
    encoding: 'utf8',
  },
)

if (result.status !== 0) {
  process.stderr.write(result.stderr)
  process.exit(result.status ?? 1)
}

const inventory = JSON.parse(result.stdout)
const rejected = []
const appliedExceptions = []

for (const [id, info] of Object.entries(inventory)) {
  const licenses = licenseNames(info.licenses)
  const exception = PACKAGE_EXCEPTIONS[id]

  if (exception?.allowUnknown && licenses.length === 0) {
    await verifyPinnedMit(exception)
    appliedExceptions.push(`${id}: ${exception.reason}`)
    continue
  }

  if (exception?.devOnlyLicense && licenses.length === 1 && licenses[0] === exception.devOnlyLicense) {
    if (!isDevOnly(id)) {
      rejected.push(`${id}: ${exception.devOnlyLicense} is allowed for a dev dependency only`)
      continue
    }
    appliedExceptions.push(`${id}: ${exception.reason}`)
    continue
  }

  if (!isAllowed(id, licenses)) {
    rejected.push(`${id}: ${licenses.join(', ') || 'UNKNOWN'}`)
  }
}

if (rejected.length > 0) {
  console.error('Disallowed dependency licenses:')
  for (const line of rejected) {
    console.error(`  ${line}`)
  }
  process.exit(1)
}

for (const line of appliedExceptions) {
  console.log(`license exception: ${line}`)
}

console.log('Dependency licenses are MIT-compatible.')
