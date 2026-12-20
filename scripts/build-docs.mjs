#!/usr/bin/env node
// Writes docs.json, the renderer's docs index (D248 item 3), at the package root: the docs
// under docs/ except the maintainers' notes (backlog, ci, release). `npm run build`
// runs it; the file ships in the package so a backend's development MCP server can search it.
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { buildDocsIndex } from './lib/dev-docs.mjs'

const root = new URL('..', import.meta.url)
const pkg = JSON.parse(await readFile(new URL('package.json', root), 'utf8'))
const index = await buildDocsIndex(fileURLToPath(new URL('docs', root)), pkg.version)
const json = `${JSON.stringify(index)}\n`
if (Buffer.byteLength(json) > 16 * 1024 * 1024) throw new Error('docs.json is over 16 MiB')
await writeFile(new URL('docs.json', root), json)
console.log(`docs.json: ${index.pages.length} pages`)
