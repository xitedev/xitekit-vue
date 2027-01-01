import type { Page } from '@inertiajs/core'
import { isDevBuild } from './dev'
import { errorStatus, statusMessageKey } from './components/errorStatus'
import { presetTitleKey } from './form/model'
import { createPageTranslator } from './i18n/translator'
import { pageChrome } from './layouts/chrome'
import { forcedColorScheme, isColorSchemeEvent } from './layouts/colorMode'
import type { I18NDictionary, PageSchema, SharedProps } from './spec'
import { isAuthPreset, isFormSchema, isPageSchema, readSharedProps, schemaValue } from './spec'

/**
 * D125: the document head. The renderer applies `shared.xk.head` after
 * every full Inertia visit from an app-level listener (`createXitekit`),
 * and owns only the `<meta>` tags it marks `data-xk-head`.
 */
export interface HeadSettings {
  title?: string
  appName?: string
  titleTemplate?: string
  description?: string
  themeColor?: string | { light: string; dark: string }
  robots?: 'noindex' | 'index'
}

const UNSAFE = '\\u0000-\\u001F\\u007F-\\u009F\\u2028\\u2029\\u202A-\\u202E\\u2066-\\u2069'
const HEAD_UNSAFE = new RegExp(`[${UNSAFE}]`, 'gu')
const TEMPLATE_TEXT = `[^{}${UNSAFE}]*`
const TEMPLATE = new RegExp(
  `^${TEMPLATE_TEXT}(?:\\{title\\}${TEMPLATE_TEXT}(?:\\{app\\}${TEMPLATE_TEXT})?|\\{app\\}${TEMPLATE_TEXT}\\{title\\}${TEMPLATE_TEXT})$`,
  'u',
)
const HEX = /^#[0-9A-Fa-f]{6}$/
const DEFAULT_TEMPLATE = '{title} · {app}'
const TITLE_LIMIT = 200
const APP_LIMIT = 100

function codePoints(value: string): number {
  return Array.from(value).length
}

function themeColor(value: unknown): HeadSettings['themeColor'] {
  if (typeof value === 'string') {
    return HEX.test(value) ? value : undefined
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return undefined
  }
  const { light, dark } = value as Record<string, unknown>
  return typeof light === 'string' && typeof dark === 'string' && HEX.test(light) && HEX.test(dark)
    ? { light, dark }
    : undefined
}

/**
 * `shared.xk.head`, field by field: an invalid field counts as absent
 * (development builds warn), so a bad colour never costs an `app` page its
 * `noindex`. Texts are cleaned like the server cleans them (item 2) rather
 * than refused, so the first paint and the title after hydration agree.
 */
export function readHead(value: unknown): HeadSettings | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    if (value !== undefined && isDevBuild()) {
      console.warn('xitekit: invalid payload: shared.xk.head must be an object; ignored (D125).')
    }
    return undefined
  }
  const raw = value as Record<string, unknown>
  const head: HeadSettings = {}
  const title = typeof raw.title === 'string' ? raw.title : undefined
  const appName = typeof raw.appName === 'string' ? raw.appName : undefined
  const template =
    typeof raw.titleTemplate === 'string' && codePoints(raw.titleTemplate) <= 100 && TEMPLATE.test(raw.titleTemplate)
      ? raw.titleTemplate
      : undefined
  const description = headText(raw.description, 300) ?? undefined
  const color = themeColor(raw.themeColor)
  // D115 item 2: an unknown robots value counts as `noindex`.
  const robots = raw.robots === 'index' ? 'index' : raw.robots === undefined ? undefined : 'noindex'
  if (title !== undefined) head.title = title
  if (appName !== undefined) head.appName = appName
  if (template !== undefined) head.titleTemplate = template
  if (description !== undefined) head.description = description
  if (color !== undefined) head.themeColor = color
  if (robots !== undefined) head.robots = robots
  const dropped = Object.keys(raw).filter((key) => !Object.hasOwn(head, key) && !(key === 'description' && typeof raw.description === 'string'))
  if (dropped.length > 0 && isDevBuild()) {
    console.warn(`xitekit: invalid payload: shared.xk.head ${dropped.join(', ')} ignored (D125).`)
  }
  return head
}

/** D125 item 2: unsafe characters become spaces, white space collapses, the ends are trimmed, then the cut. */
export function headText(value: unknown, limit: number): string | null {
  if (typeof value !== 'string') {
    return null
  }
  const text = value.replace(HEAD_UNSAFE, ' ').replace(/\p{White_Space}+/gu, ' ').trim()
  return text === '' ? null : Array.from(text).slice(0, limit).join('').trimEnd()
}

export interface TitleSources {
  head?: HeadSettings
  breadcrumb?: unknown
  payloadTitle?: unknown
  dictionaryTitle?: unknown
  brandTitle?: unknown
  defaultTitle?: string
}

function firstText(values: readonly unknown[], limit: number): string | null {
  for (const value of values) {
    const text = headText(value, limit)
    if (text !== null) {
      return text
    }
  }
  return null
}

function pageTitle(sources: TitleSources): string | null {
  const { head = {}, breadcrumb, payloadTitle, dictionaryTitle } = sources
  return firstText([head.title, breadcrumb, payloadTitle, dictionaryTitle], TITLE_LIMIT)
}

function appName(sources: TitleSources): string | null {
  return firstText([sources.head?.appName, sources.brandTitle], APP_LIMIT)
}

/** D125 item 2, the vectors of `fixtures/head/title/case.json`. */
export function documentTitle(sources: TitleSources): string {
  const page = pageTitle(sources)
  const app = appName(sources)
  if (page !== null && app !== null) {
    // One pass: substituted text is never rescanned (`$&` or `{app}` in a title stays literal).
    return (sources.head?.titleTemplate ?? DEFAULT_TEMPLATE).replace(/\{title\}|\{app\}/g, (token) => (token === '{title}' ? page : app))
  }
  return page ?? app ?? sources.defaultTitle ?? ''
}

/** One managed `<meta>`: `name` or `property`, its content, and an optional `media`. */
interface HeadTag {
  attr: 'name' | 'property'
  key: string
  content: string
  media?: string
}

/** The effective layout kind for robots (D18, D65); `none` is a page without `layout`. */
type HeadLayoutKind = 'app' | 'auth' | 'guest' | 'none'

function headLayoutKind(schema: PageSchema | undefined, shared: SharedProps | undefined): HeadLayoutKind {
  if (isFormSchema(schema) && isAuthPreset(schema.preset)) {
    return 'auth'
  }
  const kind = shared?.layout?.kind
  return kind === 'app' || kind === 'auth' || kind === 'guest' ? kind : 'none'
}

/** The forced theme of the toggle (`light` | `dark`), or `undefined` while the system decides. */
type ForcedTheme = 'light' | 'dark' | undefined

const NOINDEX: HeadTag = { attr: 'name', key: 'robots', content: 'noindex, nofollow' }

/** D125 item 3: the tags a page's head asks for. */
export function headTags(head: HeadSettings, kind: HeadLayoutKind, sources: TitleSources, forced: ForcedTheme): HeadTag[] {
  const tags: HeadTag[] = []
  if (head.description !== undefined) {
    tags.push({ attr: 'name', key: 'description', content: head.description })
  }
  const color = head.themeColor
  if (typeof color === 'string') {
    tags.push({ attr: 'name', key: 'theme-color', content: color })
  } else if (color !== undefined && forced !== undefined) {
    tags.push({ attr: 'name', key: 'theme-color', content: color[forced] })
  } else if (color !== undefined) {
    tags.push({ attr: 'name', key: 'theme-color', content: color.light, media: '(prefers-color-scheme: light)' })
    tags.push({ attr: 'name', key: 'theme-color', content: color.dark, media: '(prefers-color-scheme: dark)' })
  }
  if (kind === 'app' || kind === 'auth') {
    tags.push(NOINDEX)
  } else if (head.robots === 'index' && kind === 'guest') {
    const app = appName(sources)
    const title = pageTitle(sources) ?? app
    if (title !== null) tags.push({ attr: 'property', key: 'og:title', content: title })
    if (app !== null) tags.push({ attr: 'property', key: 'og:site_name', content: app })
    if (head.description !== undefined) tags.push({ attr: 'property', key: 'og:description', content: head.description })
    tags.push({ attr: 'property', key: 'og:type', content: 'website' })
  } else if (head.robots !== undefined) {
    // `noindex`, or `index` anywhere but an explicit `guest` layout.
    tags.push(NOINDEX)
  }
  return tags
}

export interface HeadPageOptions {
  pageComponent: string
  errorComponent: string
  messages?: Readonly<Record<string, I18NDictionary>>
}

/** What a page asks of the document head; `undefined` head = the page sends none. */
interface HeadPlan {
  head: HeadSettings | undefined
  sources: TitleSources
  kind: HeadLayoutKind
  /** An error page's status message: its title even when it sends no head (as before D125). */
  errorTitle?: string
  /** Error pages: `noindex` even when the page sends no head. */
  noindex?: true
}

function lastCrumbTitle(schema: PageSchema | undefined, shared: SharedProps | undefined): unknown {
  try {
    const crumbs = pageChrome(schema, shared).breadcrumbs
    return crumbs.at(-1)?.title
  } catch {
    // A malformed breadcrumb list counts as none; robots and the rest still apply.
    return undefined
  }
}

function translated(shared: SharedProps | undefined, key: string | undefined, messages: HeadPageOptions['messages']): string | undefined {
  if (key === undefined) {
    return undefined
  }
  const text = createPageTranslator(shared?.locale, shared?.i18n, messages).t(key)
  // A missing message comes back as its key: no title rather than `ui.dashboard.title`.
  return text === key ? undefined : text
}

function dictionaryTitleKey(schema: PageSchema | undefined): string | undefined {
  if (schema?.kind === 'dashboard') {
    return 'ui.dashboard.title'
  }
  return isFormSchema(schema) ? presetTitleKey(schema.preset) : undefined
}

export function headPlan(page: Pick<Page, 'component' | 'props'>, options: HeadPageOptions, defaultTitle: string): HeadPlan {
  const props = (page.props ?? {}) as Record<string, unknown>
  const shared = readSharedProps(props.xk)
  const xitekitPage = page.component === options.pageComponent
  const schema = xitekitPage && isPageSchema(props.schema) ? props.schema : undefined
  const head = readHead(shared?.head)
  const key = page.component === options.errorComponent ? statusMessageKey(errorStatus(props.status)) : dictionaryTitleKey(schema)
  const dictionaryTitle = translated(shared, key, options.messages)
  const kind = headLayoutKind(schema, shared)
  return {
    head,
    ...(page.component === options.errorComponent && dictionaryTitle !== undefined ? { errorTitle: dictionaryTitle } : {}),
    ...(page.component === options.errorComponent ? { noindex: true as const } : {}),
    // `index` counts only on Xitekit pages; a host-local guest page is treated as layout-less.
    // An error page is never indexed, whatever its layout (it is drawn in its own `error` layout).
    kind: page.component === options.errorComponent ? 'app' : kind === 'guest' && !xitekitPage ? 'none' : kind,
    sources: {
      head,
      breadcrumb: lastCrumbTitle(schema, shared),
      // D256: the title of that page is fixed, in the tab too.
      payloadTitle: schemaValue(schema, 'preset') === 'auth.browser' ? undefined : schemaValue(schema, 'title'),
      dictionaryTitle,
      brandTitle: shared?.layout?.brand?.title,
      defaultTitle,
    },
  }
}

const MANAGED = 'meta[data-xk-head]'

function tagIdentity(attr: string, key: string, media: string | null | undefined): string {
  return `${attr}\u0000${key}\u0000${media ?? ''}`
}

function managedIdentity(meta: HTMLMetaElement): string {
  const attr = meta.hasAttribute('property') ? 'property' : 'name'
  return tagIdentity(attr, meta.getAttribute(attr) ?? '', meta.getAttribute('media'))
}

/**
 * Adds, updates or removes only `meta[data-xk-head]`; every value is set
 * as an attribute, never parsed as HTML.
 */
function syncHeadTags(doc: Document, tags: readonly HeadTag[]): void {
  const wanted = new Map(tags.map((tag) => [tagIdentity(tag.attr, tag.key, tag.media), tag]))
  for (const meta of Array.from(doc.head.querySelectorAll<HTMLMetaElement>(MANAGED))) {
    const identity = managedIdentity(meta)
    const tag = wanted.get(identity)
    if (tag === undefined) {
      meta.remove()
      continue
    }
    if (meta.getAttribute('content') !== tag.content) {
      meta.setAttribute('content', tag.content)
    }
    wanted.delete(identity)
  }
  for (const tag of wanted.values()) {
    const meta = doc.createElement('meta')
    meta.setAttribute(tag.attr, tag.key)
    if (tag.media !== undefined) {
      meta.setAttribute('media', tag.media)
    }
    meta.setAttribute('content', tag.content)
    meta.setAttribute('data-xk-head', '')
    doc.head.appendChild(meta)
  }
}

function defaultTitleOf(doc: Document): string {
  return doc.querySelector('title[data-xk-default]')?.getAttribute('data-xk-default') ?? ''
}

/**
 * Applies a page's head. A page without head removes every managed tag and,
 * once a head has set the title in this document (or the root template
 * marks its default title), restores the default title. Returns whether the
 * title is now the renderer's.
 */
export function applyHeadPlan(doc: Document, plan: HeadPlan, forced: ForcedTheme, ownsTitle = false): boolean {
  if (plan.head === undefined) {
    // Nothing of a previous page survives (D125 item 4), and an app that
    // never adopted D125 keeps its own head.
    syncHeadTags(doc, plan.noindex ? [NOINDEX] : [])
    if (plan.errorTitle !== undefined) {
      doc.title = plan.errorTitle
      return true
    }
    if (ownsTitle || doc.querySelector('title[data-xk-default]') !== null) {
      doc.title = plan.sources.defaultTitle ?? ''
    }
    return false
  }
  doc.title = documentTitle(plan.sources)
  syncHeadTags(doc, headTags(plan.head, plan.kind, plan.sources, forced))
  return true
}

export interface HeadRouter {
  on(type: 'navigate' | 'success' | 'error', callback: (event: CustomEvent<{ page?: Page }>) => void): () => void
}

/**
 * The app-level visit listener (D125 item 4): applies the head after the
 * first render and after every full visit, history visits included, and
 * follows the theme toggle for a `{light, dark}` theme colour. Partial
 * reloads keep the `xk` Inertia already has, so applying again changes
 * nothing. Returns a function that stops listening.
 */
let stopListening: (() => void) | undefined

/**
 * Inertia's head manager removes, on every update, each `data-inertia`
 * element of the head that no `<Head>` renders. A server that marks the
 * renderer's own title and tags that way would see them removed right after
 * they are set, so the renderer takes them back before Inertia mounts (the
 * plugin installs this listener in the same task). Never hand them to
 * Inertia's `serverHead` too: Inertia would then add copies of its own.
 */
function releaseFromInertia(doc: Document): void {
  doc.head
    .querySelectorAll(`title[data-xk-default][data-inertia], ${MANAGED}[data-inertia]`)
    .forEach((element) => element.removeAttribute('data-inertia'))
}

export function listenToHead(router: HeadRouter, options: HeadPageOptions): () => void {
  // One listener per document: a second install (HMR, a second app) replaces the first.
  stopListening?.()
  const doc = window.document
  releaseFromInertia(doc)
  // Read once: a host `<Head title>` may later replace the root template's title element.
  const defaultTitle = defaultTitleOf(doc)
  let current: Pick<Page, 'component' | 'props'> | undefined
  let ownsTitle = false
  const apply = () => {
    if (current !== undefined) {
      ownsTitle = applyHeadPlan(doc, headPlan(current, options, defaultTitle), forcedColorScheme(), ownsTitle) || ownsTitle
    }
  }
  const onPage = (event: CustomEvent<{ page?: Page }>) => {
    if (event.detail.page !== undefined) {
      current = event.detail.page
      apply()
    }
  }
  const onTheme = (event: Event) => {
    if (isColorSchemeEvent(event)) {
      apply()
    }
  }
  // `navigate`: the first render, push and history visits; `success` and
  // `error`: replace and same-URL visits, which fire no `navigate`. Partial
  // reloads keep the `xk` Inertia has, so applying again changes nothing.
  const stops = [router.on('navigate', onPage), router.on('success', onPage), router.on('error', onPage)]
  window.addEventListener('storage', onTheme)
  window.addEventListener('vueuse-storage', onTheme)
  const stop = () => {
    stops.forEach((off) => off())
    window.removeEventListener('storage', onTheme)
    window.removeEventListener('vueuse-storage', onTheme)
    if (stopListening === stop) {
      stopListening = undefined
    }
  }
  stopListening = stop
  return stop
}
