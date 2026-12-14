#!/usr/bin/env node
// Keeps the agent docs honest (docs/agents/README in AGENTS.md):
// - every repository path in AGENTS.md, llms.txt and docs/agents/*.md exists;
// - README.md stays within 100 lines, and relative links in the human docs resolve;
// - docs/agents/contract-map.md has one row per spec decision from D35 on,
//   read at the pinned commit (spec.lock) from --from <dir>, XITEKIT_SPEC_DIR,
//   ../xitekit-spec, or a clone of the public repository.
//
//   node scripts/check-agents.mjs [--from ../xitekit-spec]
//   node scripts/check-agents.mjs --print-vue D125   the vue files that cite a decision
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { ROOT, argValue, openSpec, readLock } from './lib/spec-source.mjs'

const ROOTS = ['src/', 'docs/', 'scripts/', 'tests/', 'e2e/', 'playground/', 'vendor/', 'stub/', '.github/']
const ROOT_FILES = ['AGENTS.md', 'README.md', 'CHANGELOG.md', 'CONTRIBUTING.md', 'SECURITY.md', 'LICENSE', 'llms.txt', 'package.json']
const DOCS = ['AGENTS.md', 'llms.txt', ...readdirSync(join(ROOT, 'docs', 'agents')).filter((f) => f.endsWith('.md')).map((f) => `docs/agents/${f}`)]

function sources(dir = join(ROOT, 'src')) {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) return sources(path)
    return /\.(ts|vue)$/.test(entry) && !path.endsWith(join('icons', 'lucide.ts')) ? [path] : []
  })
}

const printVue = argValue('print-vue')
if (printVue) {
  const pattern = new RegExp(`\\b${printVue}\\b`)
  for (const path of sources()) {
    if (pattern.test(readFileSync(path, 'utf8'))) console.log(relative(ROOT, path))
  }
  process.exit(0)
}

const problems = []
for (const doc of DOCS) {
  const text = readFileSync(join(ROOT, doc), 'utf8')
  for (const [, raw] of text.matchAll(/`([^`\s]+)`/g)) {
    let path = raw.replace(/[…,]+$/, '')
    if (path.startsWith('fixtures/')) path = `vendor/xitekit-spec/${path}`
    if (!(ROOTS.some((root) => path.startsWith(root)) || ROOT_FILES.includes(path)) || /[*<>{}]/.test(path)) continue
    if (!existsSync(join(ROOT, path.replace(/:\d+$/, '')))) problems.push(`${doc}: ${raw} does not exist`)
  }
  for (const [, link] of text.matchAll(/\]\(([^)#\s]+)\)/g)) {
    if (/^[a-z]+:/i.test(link)) continue
    if (!existsSync(join(ROOT, link))) problems.push(`${doc}: link ${link} does not exist`)
  }
}

// The human docs: README stays a short entry point, and relative links resolve from each file.
const README_MAX_LINES = 100
const readmeLines = readFileSync(join(ROOT, 'README.md'), 'utf8').trimEnd().split('\n').length
if (readmeLines > README_MAX_LINES) problems.push(`README.md: ${readmeLines} lines (at most ${README_MAX_LINES}; usage goes into docs/guide/)`)
const markdownIn = (dir) => readdirSync(join(ROOT, dir)).filter((f) => f.endsWith('.md')).map((f) => join(dir, f))
const HUMAN_DOCS = ['README.md', 'CONTRIBUTING.md', 'SECURITY.md', ...markdownIn('docs'), ...markdownIn('docs/guide'), 'playground/vue-mock/README.md']
for (const doc of HUMAN_DOCS) {
  const text = readFileSync(join(ROOT, doc), 'utf8').replace(/^\s*(```|~~~)[\s\S]*?^\s*\1/gm, '').replace(/`[^`\n]*`/g, '')
  for (const [, link] of text.matchAll(/\]\(([^)#\s]+)(?:#[^)\s]*)?\)/g)) {
    if (/^[a-z]+:/i.test(link)) continue
    if (!existsSync(join(ROOT, dirname(doc), link))) problems.push(`${doc}: link ${link} does not exist`)
  }
}

const map = readFileSync(join(ROOT, 'docs', 'agents', 'contract-map.md'), 'utf8')
const rows = new Set([...map.matchAll(/^\| (D\d+) \|/gm)].map((m) => m[1]))
const localSpec = argValue('from') ?? process.env.XITEKIT_SPEC_DIR ?? join(ROOT, '..', 'xitekit-spec')
const lock = await readLock()
const spec = await openSpec({ commit: lock.commit, from: existsSync(join(localSpec, '.git')) ? localSpec : undefined })
try {
  const decisions = [...spec.read('docs/decisions.md').toString('utf8').matchAll(/^### (D(\d+))\./gm)].filter((m) => Number(m[2]) >= 35).map((m) => m[1])
  for (const id of decisions) if (!rows.has(id)) problems.push(`docs/agents/contract-map.md: no row for ${id}`)
  for (const id of rows) if (!decisions.includes(id)) problems.push(`docs/agents/contract-map.md: ${id} is not a spec decision`)
} finally {
  await spec.close()
}

if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`check:agents: ${DOCS.length} documents, ${rows.size} decision rows, all paths exist`)
