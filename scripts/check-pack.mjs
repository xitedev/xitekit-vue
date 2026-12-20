#!/usr/bin/env node
// Checks what `npm publish` would upload, without publishing (docs/release.md):
// - the tarball holds exactly the expected files (no sources, tests, vendor,
//   playground, maps or env files);
// - dist/index.js imports only declared peers and dependencies;
// - dist/index.d.ts points at no repository path (vendor/, src/);
// - the package metadata a registry page and a consumer need is present.
//
//   npm run build && npm run check:pack
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.cwd()
const problems = []
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))

for (const file of ['dist/index.js', 'dist/index.d.ts', 'docs.json']) {
  if (!existsSync(join(ROOT, file))) {
    console.error(`check:pack: ${file} is missing; run \`npm run build\` first`)
    process.exit(1)
  }
}

// npm 10 runs `prepare` (a rebuild of dist/) even with --ignore-scripts, and its build log shares stdout with the JSON;
// so the check reads a fresh build. Build errors go to stderr.
const output = execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
const start = output.search(/^\[\s*$/m)
if (start === -1) {
  console.error('check:pack: npm pack printed no JSON')
  process.exit(1)
}
const packed = JSON.parse(output.slice(start))
const files = packed[0].files.map((file) => file.path).sort()
const expected = ['LICENSE', 'README.md', 'THIRD-PARTY-NOTICES.md', 'dist/index.d.ts', 'dist/index.js', 'docs.json', 'package.json']
if (JSON.stringify(files) !== JSON.stringify(expected)) {
  problems.push(`tarball files: ${files.join(', ')}; expected ${expected.join(', ')}`)
}

const allowed = new Set([...Object.keys(pkg.peerDependencies ?? {}), ...Object.keys(pkg.dependencies ?? {})])
const packageOf = (id) => (id.startsWith('@') ? id.split('/').slice(0, 2).join('/') : id.split('/')[0])
// Module specifiers: `import … from`, `export … from`, bare `import '…'`, `import('…')`, anywhere on a line
// (so a minified bundle is read too), and in the types `/// <reference …>` and `declare module '…'`.
const imports = (text) => [
  ...[...text.matchAll(/(?<![\w$.])(?:import|export)\b[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]/g)].map((match) => match[1]),
  ...[...text.matchAll(/(?<![\w$.])import\s*['"]([^'"]+)['"]/g)].map((match) => match[1]),
  ...[...text.matchAll(/(?<![\w$.])import\(\s*['"`]([^'"`]+)['"`]\s*\)/g)].map((match) => match[1]),
  ...[...text.matchAll(/\/\/\/\s*<reference\s+(?:types|path)=['"]([^'"]+)['"]/g)].map((match) => match[1]),
  ...[...text.matchAll(/\bdeclare\s+module\s+['"]([^'"]+)['"]/g)].map((match) => match[1]),
]

for (const id of new Set(imports(readFileSync(join(ROOT, 'dist/index.js'), 'utf8')))) {
  if (id.startsWith('.') || id.startsWith('/')) {
    problems.push(`dist/index.js imports a file path: ${id}`)
  } else if (!allowed.has(packageOf(id))) {
    problems.push(`dist/index.js imports ${id}, which is neither a peer nor a dependency`)
  }
}

const types = readFileSync(join(ROOT, 'dist/index.d.ts'), 'utf8')
for (const id of new Set(imports(types))) {
  if (id.startsWith('.') || id.startsWith('/') || !allowed.has(packageOf(id))) {
    problems.push(`dist/index.d.ts refers to ${id}`)
  }
}

// D248: the docs index and spec version a backend's development MCP server reads.
const docs = JSON.parse(readFileSync(join(ROOT, 'docs.json'), 'utf8'))
if (docs.source !== 'renderer' || docs.version !== pkg.version || !Array.isArray(docs.pages) || docs.pages.length === 0) {
  problems.push('docs.json must be the renderer docs index of this version (npm run build)')
}
if (docs.pages?.some((page) => !page.page.startsWith('renderer/'))) {
  problems.push('docs.json page ids must start with renderer/')
}
if (typeof pkg.xitekit?.spec !== 'string') {
  problems.push('package.json has no "xitekit": { "spec": … }')
}

const entry = pkg.exports?.['.']
if (entry === undefined || Object.keys(entry)[0] !== 'types' || entry.types !== './dist/index.d.ts' || entry.import !== './dist/index.js' || entry.default !== './dist/index.js') {
  problems.push('exports["."] must list "types" (./dist/index.d.ts) first, then import and default (./dist/index.js)')
}
if (pkg.main !== './dist/index.js' || pkg.module !== './dist/index.js' || pkg.types !== './dist/index.d.ts') {
  problems.push('main, module and types must point at ./dist/index.js and ./dist/index.d.ts')
}
for (const key of ['name', 'description', 'license', 'repository', 'homepage', 'bugs', 'keywords', 'engines', 'peerDependencies']) {
  if (pkg[key] === undefined) {
    problems.push(`package.json has no "${key}"`)
  }
}
if (pkg.publishConfig?.access !== 'public' || pkg.publishConfig?.provenance !== true) {
  problems.push('publishConfig must be { access: "public", provenance: true }')
}
if (pkg.sideEffects !== false) {
  problems.push('sideEffects must stay false (the bundle registers nothing on import)')
}

if (problems.length > 0) {
  console.error('check:pack:')
  for (const line of problems) console.error(`  ${line}`)
  process.exit(1)
}
console.log(`check:pack: ${files.length} files, ${packed[0].size} bytes packed; imports and metadata ok`)
