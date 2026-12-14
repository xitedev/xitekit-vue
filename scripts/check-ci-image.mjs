// Every job that runs repository code runs inside a container whose image is
// pinned by digest, and the Playwright image matches @playwright/test
// (docs/ci.md "Job container"). The release `publish` and `publish-stub` jobs
// are the exception: GitHub-hosted Node 24, OIDC trusted publishing, no
// container (`publish` has no checkout; `publish-stub` publishes stub/ only).
// The job set is fixed here, so a new job (or one this reader cannot parse)
// fails until it is listed.
//
//   node scripts/check-ci-image.mjs
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const playwright = JSON.parse(read('package.json')).devDependencies['@playwright/test']
const expected = { 'ci.yml': ['ci', 'e2e', 'gitleaks'], 'release.yml': ['check', 'publish', 'publish-stub'] }
const exempt = new Set(['release.yml:publish', 'release.yml:publish-stub'])
const problems = []

for (const [file, names] of Object.entries(expected)) {
  const text = read(`.github/workflows/${file}`).replace(/\r\n/g, '\n')
  const start = text.indexOf('\njobs:\n')
  if (start < 0) {
    problems.push(`${file} has no top-level jobs:`)
    continue
  }
  const chunks = text.slice(start + 7).split(/\n(?= {2}\S)/)
  const found = []
  for (const chunk of chunks) {
    if (/^\s*(#.*)?$/.test(chunk)) continue
    const name = chunk.match(/^ {2}([A-Za-z_][\w-]*):\n/)?.[1]
    if (!name) {
      problems.push(`${file}: cannot read job "${chunk.split('\n')[0].trim()}"`)
      continue
    }
    found.push(name)
    if (exempt.has(`${file}:${name}`)) continue
    const image = chunk.match(/^ {6}image: (\S+)$/m)?.[1]
    if (!/^ {4}container:$/m.test(chunk) || !image) {
      problems.push(`${file} job ${name} has no container image`)
      continue
    }
    if (!/@sha256:[0-9a-f]{64}$/.test(image)) {
      problems.push(`${file} job ${name}: image not pinned by digest (${image})`)
    }
    const tag = image.match(/^mcr\.microsoft\.com\/playwright:v([\d.]+)-/)?.[1]
    if (tag !== playwright) {
      problems.push(`${file} job ${name}: image is not mcr.microsoft.com/playwright:v${playwright}-*`)
    }
  }
  if (found.join() !== names.join()) {
    problems.push(`${file}: jobs ${found.join(', ')}, expected ${names.join(', ')} (update this script)`)
  }
}

if (problems.length > 0) {
  for (const problem of problems) console.error(`check-ci-image: ${problem}`)
  process.exit(1)
}
console.log('check-ci-image: every job runs in a digest-pinned container')
