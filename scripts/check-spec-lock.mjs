#!/usr/bin/env node
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const SPEC_REPO = 'https://github.com/xitedev/xitekit-spec.git'
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const LOCK_PATH = join(ROOT, 'spec.lock')

async function listFiles(dir) {
  const out = []

  async function walk(current) {
    const entries = await readdir(current, { withFileTypes: true })
    for (const entry of entries) {
      const path = join(current, entry.name)
      if (entry.isDirectory()) {
        await walk(path)
        continue
      }
      if (entry.isFile()) {
        out.push(path)
      }
    }
  }

  await walk(dir)
  return out
}

async function hashSchemaBundle(schemaDir) {
  const files = await listFiles(schemaDir)
  const relativePaths = files
    .map((file) => relative(schemaDir, file).replaceAll('\\', '/'))
    .sort()
  const hash = createHash('sha256')

  for (const rel of relativePaths) {
    hash.update(rel)
    hash.update('\0')
    hash.update(await readFile(join(schemaDir, rel)))
    hash.update('\0')
  }

  return hash.digest('hex')
}

async function inspectSpec(commit) {
  let dir
  try {
    dir = await mkdtemp(join(tmpdir(), 'xitekit-spec-'))
    execFileSync('git', ['clone', '--filter=blob:none', SPEC_REPO, dir], {
      stdio: 'pipe',
    })
    execFileSync('git', ['checkout', '--detach', commit], {
      cwd: dir,
      stdio: 'pipe',
    })

    const version = (await readFile(join(dir, 'SPEC_VERSION'), 'utf8')).trim()
    const schemaSha256 = await hashSchemaBundle(join(dir, 'schema'))
    const resolvedCommit = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: dir,
      encoding: 'utf8',
    }).trim()

    return { version, schemaSha256, commit: resolvedCommit }
  } finally {
    if (dir) {
      await rm(dir, { recursive: true, force: true })
    }
  }
}

function resolveMainCommit() {
  return execFileSync(
    'git',
    ['ls-remote', SPEC_REPO, 'refs/heads/main'],
    { encoding: 'utf8' },
  )
    .trim()
    .split('\t')[0]
}

async function readLock() {
  const raw = await readFile(LOCK_PATH, 'utf8')
  return JSON.parse(raw)
}

async function writeLock(lock) {
  await writeFile(LOCK_PATH, `${JSON.stringify(lock, null, 2)}\n`)
}

const writeMode = process.argv.includes('--write')

if (writeMode) {
  const commit = resolveMainCommit()
  const inspected = await inspectSpec(commit)
  const lock = {
    repo: 'https://github.com/xitedev/xitekit-spec',
    version: inspected.version,
    commit: inspected.commit,
    schemaSha256: inspected.schemaSha256,
  }
  await writeLock(lock)
  console.log(`Wrote spec.lock for ${lock.commit} (${lock.version})`)
  process.exit(0)
}

const lock = await readLock()

if (typeof lock.version !== 'string' || typeof lock.commit !== 'string' || typeof lock.schemaSha256 !== 'string') {
  throw new Error('spec.lock must include version, commit, and schemaSha256')
}

const inspected = await inspectSpec(lock.commit)

const mismatches = []
if (inspected.version !== lock.version) {
  mismatches.push(`version: lock=${lock.version} spec=${inspected.version}`)
}
if (inspected.commit !== lock.commit) {
  mismatches.push(`commit: lock=${lock.commit} spec=${inspected.commit}`)
}
if (inspected.schemaSha256 !== lock.schemaSha256) {
  mismatches.push(`schemaSha256: lock=${lock.schemaSha256} spec=${inspected.schemaSha256}`)
}

if (mismatches.length > 0) {
  console.error('spec.lock does not match the referenced xitekit-spec commit:')
  for (const line of mismatches) {
    console.error(`  ${line}`)
  }
  process.exit(1)
}

console.log(`spec.lock matches xitekit-spec@${lock.commit} (${lock.version})`)
