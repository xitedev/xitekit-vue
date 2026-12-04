#!/usr/bin/env node
// Copies the files listed in VENDOR_PATHS from xitekit-spec at the commit in
// spec.lock into vendor/xitekit-spec. Never edit the vendored files by hand.
//
//   npm run sync:spec                          clone the public repo
//   npm run sync:spec -- --from ../xitekit-spec  use a local checkout that has the commit
//   npm run sync:spec -- --check               only compare, exit 1 on drift
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import {
  VENDOR_DIR,
  VENDOR_PATHS,
  argValue,
  diffVendor,
  hasFlag,
  openSpec,
  readLock,
  specVersion,
} from './lib/spec-source.mjs'

const from = argValue('from') ?? process.env.XITEKIT_SPEC_DIR
const lock = await readLock()
const spec = await openSpec({ commit: lock.commit, from })

try {
  if (specVersion(spec) !== lock.version) {
    throw new Error(`spec.lock version ${lock.version} does not match SPEC_VERSION ${specVersion(spec)} at ${spec.commit}`)
  }

  if (hasFlag('check')) {
    const problems = await diffVendor(spec)
    if (problems.length > 0) {
      console.error(`vendor/xitekit-spec does not match xitekit-spec@${spec.commit}:`)
      for (const line of problems) {
        console.error(`  ${line}`)
      }
      process.exitCode = 1
    } else {
      console.log(`vendor/xitekit-spec matches xitekit-spec@${spec.commit}`)
    }
  } else {
    const files = spec.list(VENDOR_PATHS)
    await rm(VENDOR_DIR, { recursive: true, force: true })
    for (const path of files) {
      const target = join(VENDOR_DIR, path)
      await mkdir(dirname(target), { recursive: true })
      await writeFile(target, spec.read(path))
    }
    console.log(`Vendored ${files.length} files from xitekit-spec@${spec.commit} (${lock.version})`)
  }
} finally {
  await spec.close()
}
