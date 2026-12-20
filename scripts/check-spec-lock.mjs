#!/usr/bin/env node
// Checks spec.lock and the vendored copy in vendor/xitekit-spec.
//
//   npm run check:spec                          verify lock + vendor against the locked commit
//   npm run check:spec -- --write               re-pin spec.lock to xitekit-spec main
//   npm run check:spec -- --write --commit SHA  re-pin spec.lock to SHA
//   ... --from ../xitekit-spec                  read from a local checkout instead of cloning
//
// After re-pinning, run `npm run sync:spec` to refresh vendor/xitekit-spec.
import { readFile, writeFile } from 'node:fs/promises'
import {
  LOCK_PATH,
  SPEC_REPO_URL,
  argValue,
  diffVendor,
  hasFlag,
  hashSchemaBundle,
  openSpec,
  readLock,
  resolveRemoteMain,
  specVersion,
} from './lib/spec-source.mjs'

const from = argValue('from') ?? process.env.XITEKIT_SPEC_DIR

if (hasFlag('write')) {
  const commit = argValue('commit') ?? resolveRemoteMain()
  const spec = await openSpec({ commit, from })
  try {
    const lock = {
      repo: SPEC_REPO_URL,
      version: specVersion(spec),
      commit: spec.commit,
      schemaSha256: hashSchemaBundle(spec),
    }
    await writeFile(LOCK_PATH, `${JSON.stringify(lock, null, 2)}\n`)
    console.log(`Wrote spec.lock for ${lock.commit} (${lock.version}). Run \`npm run sync:spec\` next.`)
  } finally {
    await spec.close()
  }
  process.exit(0)
}

const lock = await readLock()
const spec = await openSpec({ commit: lock.commit, from })
const mismatches = []
let vendorProblems

try {
  const version = specVersion(spec)
  const schemaSha256 = hashSchemaBundle(spec)
  if (version !== lock.version) {
    mismatches.push(`version: lock=${lock.version} spec=${version}`)
  }
  // D248: a backend's doctor reads the renderer's spec version from the installed package.
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
  if (pkg.xitekit?.spec !== lock.version) {
    mismatches.push(`package.json xitekit.spec: ${pkg.xitekit?.spec} lock=${lock.version}`)
  }
  if (spec.commit !== lock.commit) {
    mismatches.push(`commit: lock=${lock.commit} spec=${spec.commit}`)
  }
  if (schemaSha256 !== lock.schemaSha256) {
    mismatches.push(`schemaSha256: lock=${lock.schemaSha256} spec=${schemaSha256}`)
  }
  vendorProblems = await diffVendor(spec)
} finally {
  await spec.close()
}

if (mismatches.length > 0) {
  console.error('spec.lock does not match the referenced xitekit-spec commit:')
  for (const line of mismatches) {
    console.error(`  ${line}`)
  }
}
if (vendorProblems.length > 0) {
  console.error(`vendor/xitekit-spec does not match xitekit-spec@${lock.commit} (run \`npm run sync:spec\`):`)
  for (const line of vendorProblems) {
    console.error(`  ${line}`)
  }
}
if (mismatches.length > 0 || vendorProblems.length > 0) {
  process.exit(1)
}

console.log(`spec.lock matches xitekit-spec@${lock.commit} (${lock.version})`)
console.log('vendor/xitekit-spec matches the locked commit byte for byte')
