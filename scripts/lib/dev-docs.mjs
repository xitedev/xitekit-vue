// D248 item 3: the renderer's docs index (`docs.json`), which a backend's development MCP server
// reads from the installed package. `devDocsPage` follows the spec's reference implementation
// (xitekit-spec scripts/lib.mjs, checked by the vectors in fixtures/dev-docs/page).
import { readdir, readFile } from 'node:fs/promises'
import { basename, join, relative, sep } from 'node:path'

const PAGE_ID = /^[a-z0-9][a-z0-9._-]*(\/[a-z0-9][a-z0-9._-]*)*$/

// Maintainers' notes, not docs for an application's agent.
const EXCLUDED = new Set(['backlog', 'ci', 'release'])

const codePoints = (text) => [...text].length

/** The `docsIndex` limits of `dev-mcp.schema.json` one page breaks, if any. */
function pageProblem(page) {
  if (!PAGE_ID.test(page.page) || page.page.length > 200) return 'its id does not match the page pattern'
  if (codePoints(page.title) < 1 || codePoints(page.title) > 200) return 'its title is empty or over 200 code points'
  for (const section of page.sections) {
    if (codePoints(section.heading) < 1 || codePoints(section.heading) > 200) {
      return `heading "${section.heading.slice(0, 40)}" is empty or over 200 code points`
    }
    if (codePoints(section.text) > 200000) return `section "${section.heading}" is over 200000 code points`
  }
  return null
}

/** One page of the docs index from one Markdown file. */
export function devDocsPage(page, markdown, fallbackTitle) {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n')
  const sections = []
  let current = null
  let fence = null
  let title = null
  const body = []
  const flush = () => {
    if (current) sections.push({ ...current, text: body.join('\n').trim() })
    body.length = 0
  }
  for (const line of lines) {
    // A fence closes only on the same character, at least as long, with no info string.
    const fenceMark = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line)
    let isFenceLine = false
    if (fenceMark) {
      if (fence === null && !(fenceMark[1][0] === '`' && fenceMark[2].includes('`'))) {
        fence = fenceMark[1]
        isFenceLine = true
      } else if (
        fence !== null &&
        fenceMark[1][0] === fence[0] &&
        fenceMark[1].length >= fence.length &&
        fenceMark[2].trim() === ''
      ) {
        fence = null
        isFenceLine = true
      }
    }
    const heading =
      fence === null && !isFenceLine ? /^ {0,3}(#{1,3})[ \t]+(.+?)(?:[ \t]+#+)?[ \t]*$/.exec(line) : null
    if (heading) {
      if (current || body.join('').trim() !== '') {
        if (!current) current = { heading: fallbackTitle, depth: 1 }
        flush()
      }
      current = { heading: heading[2].trim(), depth: heading[1].length }
      if (title === null && current.depth === 1) title = current.heading
    } else {
      body.push(line)
    }
  }
  if (!current) current = { heading: fallbackTitle, depth: 1 }
  flush()
  return { page, title: title ?? fallbackTitle, sections }
}

async function markdownFiles(dir) {
  const files = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) files.push(...(await markdownFiles(path)))
    else if (entry.name.endsWith('.md')) files.push(path)
  }
  return files
}

/** The renderer's docs index: every Markdown file under `dir`, as `renderer/<path>`. */
export async function buildDocsIndex(dir, version) {
  const files = (await markdownFiles(dir)).sort()
  const pages = []
  const seen = new Set()
  for (const file of files) {
    const id = relative(dir, file).slice(0, -'.md'.length).split(sep).join('/').toLowerCase()
    if (EXCLUDED.has(id)) continue
    const page = devDocsPage(`renderer/${id}`, await readFile(file, 'utf8'), basename(file, '.md'))
    const problem = seen.has(page.page) ? 'another file has the same id' : pageProblem(page)
    if (problem) throw new Error(`docs page ${page.page}: ${problem}`)
    seen.add(page.page)
    pages.push(page)
  }
  return { source: 'renderer', version, pages }
}
