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

const VAUL_VUE_ID = 'vaul-vue@0.4.1'
const VAUL_VUE_LICENSE_COMMIT = 'fafb0507c8845c34d232ebed51068428685329f1'
const VAUL_VUE_LICENSE_SHA256 = 'ba02930e278b4ed6b564150a261b50319b5cef2a965b7470ae13498ece835944'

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

function isAllowed(id, licenses) {
  if (id.startsWith('lightningcss@') || id.startsWith('lightningcss-')) {
    return licenses.length === 1 && licenses[0] === 'MPL-2.0'
  }
  return licenses.length > 0 && licenses.every((license) => ALLOWED.has(license))
}

async function verifyVaulVueMit() {
  const url = `https://raw.githubusercontent.com/unovue/vaul-vue/${VAUL_VUE_LICENSE_COMMIT}/LICENSE`
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Failed to fetch ${VAUL_VUE_ID} LICENSE (${response.status})`)
  }
  const hash = createHash('sha256')
    .update(Buffer.from(await response.arrayBuffer()))
    .digest('hex')
  if (hash !== VAUL_VUE_LICENSE_SHA256) {
    throw new Error(`${VAUL_VUE_ID} LICENSE hash ${hash} does not match pinned MIT text`)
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
let vaulVueUnknown = false

for (const [id, info] of Object.entries(inventory)) {
  const licenses = licenseNames(info.licenses)
  if (id === VAUL_VUE_ID && licenses.length === 0) {
    vaulVueUnknown = true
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

if (vaulVueUnknown) {
  await verifyVaulVueMit()
}

console.log('Dependency licenses are MIT-compatible.')
