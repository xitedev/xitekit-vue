// Release readiness of the tree for one version (release.yml, docs/release.md):
// package.json and src/version.ts carry it, spec.lock pins a released spec
// (no prerelease), and CHANGELOG.md has a dated heading for it.
//
//   node scripts/check-release.mjs 1.0.0
import { readFileSync } from 'node:fs'

const version = process.argv[2] ?? ''
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const problems = []

if (!/^\d+\.\d+\.\d+$/.test(version)) {
  problems.push(`not a release version: "${version}"`)
}
if (JSON.parse(read('package.json')).version !== version) {
  problems.push(`package.json version is not ${version}`)
}
if (read('src/version.ts').trim() !== `export const version = '${version}'`) {
  problems.push(`src/version.ts is not ${version}`)
}
const lock = JSON.parse(read('spec.lock'))
if (!/^\d+\.\d+\.\d+$/.test(lock.version ?? '')) {
  problems.push(`spec.lock pins a prerelease or unknown spec version (${lock.version})`)
}
const heading = `## [${version}] - `
const dated = read('CHANGELOG.md')
  .split('\n')
  .some((line) => line.startsWith(heading) && /^\d{4}-\d{2}-\d{2}$/.test(line.slice(heading.length)))
if (!dated) {
  problems.push(`CHANGELOG.md has no "${heading}YYYY-MM-DD" heading`)
}

if (problems.length > 0) {
  for (const problem of problems) {
    console.error(`check-release: ${problem}`)
  }
  process.exit(1)
}
console.log(`check-release: ${version} is ready (spec ${lock.version})`)
