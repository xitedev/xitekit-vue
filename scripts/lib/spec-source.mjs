// Shared helpers for spec.lock and the vendored xitekit-spec copy.
//
// Every read goes through git plumbing (`git ls-tree`, `git cat-file`) at the
// locked commit, so the bytes come from the commit itself and never from a
// working tree that might have local edits.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const SPEC_REPO = 'https://github.com/xitedev/xitekit-spec.git'
export const SPEC_REPO_URL = 'https://github.com/xitedev/xitekit-spec'
export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
export const LOCK_PATH = join(ROOT, 'spec.lock')
export const VENDOR_DIR = join(ROOT, 'vendor', 'xitekit-spec')

// Paths copied from the spec into vendor/xitekit-spec. A directory entry takes
// every file below it. Keep this list to what the renderer and its tests use.
export const VENDOR_PATHS = [
  'LICENSE',
  'SPEC_VERSION',
  'types/index.d.ts',
  'i18n/en.json',
  'i18n/uk.json',
  'fixtures/auth', // gitleaks:allow (generic-api-key false positive on "auth")
  'fixtures/case-protocol/invalid/too-many-requests-with-location.json',
  'fixtures/column',
  'fixtures/widget-query',
  'fixtures/command',
  'fixtures/common/defs/can',
  'fixtures/common/defs/endpoint',
  'fixtures/common/defs/errorBody',
  'fixtures/common/defs/formRef',
  'fixtures/common/defs/href',
  'fixtures/common/defs/key',
  'fixtures/common/defs/localHref',
  'fixtures/common/defs/mask',
  'fixtures/common/defs/navHref',
  'fixtures/common/defs/parentHandle',
  'fixtures/dashboard',
  'fixtures/detail',
  'fixtures/dev-docs/page',
  'fixtures/envelope',
  'fixtures/field',
  'fixtures/filter',
  'fixtures/form',
  'fixtures/head',
  'fixtures/i18n',
  'fixtures/layout',
  'fixtures/mask',
  'fixtures/menu',
  'fixtures/notifications',
  'fixtures/options',
  'fixtures/upload',
  'fixtures/page',
  'fixtures/phone',
  'fixtures/shared-props',
  'fixtures/table',
  'fixtures/table-data',
  'fixtures/validation-error',
]

function git(cwd, args, options = {}) {
  return execFileSync('git', args, { cwd, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024, ...options })
}

/**
 * Parses `--name value` and `--name=value` from argv.
 */
export function argValue(name) {
  const argv = process.argv.slice(2)
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === `--${name}`) {
      return argv[i + 1]
    }
    if (arg.startsWith(`--${name}=`)) {
      return arg.slice(name.length + 3)
    }
  }
  return undefined
}

export function hasFlag(name) {
  return process.argv.slice(2).includes(`--${name}`)
}

export async function readLock() {
  const lock = JSON.parse(await readFile(LOCK_PATH, 'utf8'))
  if (typeof lock.version !== 'string' || typeof lock.commit !== 'string' || typeof lock.schemaSha256 !== 'string') {
    throw new Error('spec.lock must include version, commit, and schemaSha256')
  }
  return lock
}

export function resolveRemoteMain() {
  return execFileSync('git', ['ls-remote', SPEC_REPO, 'refs/heads/main'], { encoding: 'utf8' })
    .trim()
    .split('\t')[0]
}

/**
 * Opens the spec at `commit`.
 *
 * With `from` (a local xitekit-spec checkout or worktree that contains the
 * commit) nothing is downloaded. Otherwise the public repository is cloned
 * into a temporary directory. Call `close()` when done.
 */
export async function openSpec({ commit, from }) {
  let dir
  let temporary = false

  if (from) {
    dir = resolve(from)
  } else {
    dir = await mkdtemp(join(tmpdir(), 'xitekit-spec-'))
    temporary = true
    git(dir, ['clone', '--filter=blob:none', '--no-checkout', SPEC_REPO, dir])
    // Checking out fetches every blob of the commit in one batch.
    git(dir, ['checkout', '--detach', commit])
  }

  let resolved
  try {
    resolved = git(dir, ['rev-parse', '--verify', `${commit}^{commit}`], { encoding: 'utf8' }).trim()
  } catch (error) {
    if (temporary) {
      await rm(dir, { recursive: true, force: true })
    }
    throw new Error(`xitekit-spec commit ${commit} not found in ${from ?? SPEC_REPO}`, { cause: error })
  }

  return {
    commit: resolved,
    /** Files (blobs) under `paths` at the commit, as sorted repo-relative paths. */
    list(paths) {
      const out = git(dir, ['ls-tree', '-r', '-z', '--full-tree', resolved, '--', ...paths], { encoding: 'utf8' })
      const files = []
      for (const entry of out.split('\0')) {
        if (!entry) {
          continue
        }
        const [meta, path] = entry.split('\t')
        const [mode, type] = meta.split(' ')
        if (type !== 'blob') {
          continue
        }
        if (mode === '120000') {
          throw new Error(`symlinks are not supported in vendored spec paths: ${path}`)
        }
        files.push(path)
      }
      for (const path of paths) {
        if (!files.some((file) => file === path || file.startsWith(`${path}/`))) {
          throw new Error(`xitekit-spec@${resolved} has no ${path}`)
        }
      }
      return files.sort()
    },
    /** Raw bytes of `path` at the commit. */
    read(path) {
      return git(dir, ['cat-file', 'blob', `${resolved}:${path}`])
    },
    async close() {
      if (temporary) {
        await rm(dir, { recursive: true, force: true })
      }
    },
  }
}

/**
 * Same hash as R1.1: sha256 over `rel \0 bytes \0` for every file of `schema/`,
 * sorted by path relative to `schema/`.
 */
export function hashSchemaBundle(spec) {
  const hash = createHash('sha256')
  for (const path of spec.list(['schema'])) {
    hash.update(path.slice('schema/'.length))
    hash.update('\0')
    hash.update(spec.read(path))
    hash.update('\0')
  }
  return hash.digest('hex')
}

export function specVersion(spec) {
  return spec.read('SPEC_VERSION').toString('utf8').trim()
}

async function listVendorFiles(dir) {
  const out = []
  async function walk(current) {
    let entries
    try {
      entries = await readdir(current, { withFileTypes: true })
    } catch (error) {
      if (error.code === 'ENOENT') {
        return
      }
      throw error
    }
    for (const entry of entries) {
      const path = join(current, entry.name)
      if (entry.isDirectory()) {
        await walk(path)
      } else {
        out.push(relative(dir, path).replaceAll('\\', '/'))
      }
    }
  }
  await walk(dir)
  return out.sort()
}

/**
 * Compares vendor/xitekit-spec with the spec commit byte for byte.
 * Returns a list of human-readable problems; empty means identical.
 */
export async function diffVendor(spec) {
  const expected = spec.list(VENDOR_PATHS)
  const actual = await listVendorFiles(VENDOR_DIR)
  const actualSet = new Set(actual)
  const expectedSet = new Set(expected)
  const problems = []

  for (const path of expected) {
    if (!actualSet.has(path)) {
      problems.push(`missing: ${path}`)
      continue
    }
    const bytes = await readFile(join(VENDOR_DIR, path))
    if (!bytes.equals(spec.read(path))) {
      problems.push(`differs: ${path}`)
    }
  }
  for (const path of actual) {
    if (!expectedSet.has(path)) {
      problems.push(`extra: ${path}`)
    }
  }
  return problems
}
