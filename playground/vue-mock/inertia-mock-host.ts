import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Connect, IndexHtmlTransformContext, Plugin, PreviewServer, ViteDevServer } from 'vite'

export type MockPage = {
  component: string
  props: Record<string, unknown>
}

export type InertiaPageObject = {
  component: string
  props: Record<string, unknown>
  url: string
  version: string
  encryptHistory: boolean
  clearHistory: boolean
}

export const MOCK_VERSION = 'dev'

const pages: Record<string, MockPage> = {
  '/': {
    component: 'Hello',
    props: {
      title: 'Hello xitekit',
    },
  },
}

export function pathOf(url: string): string {
  const path = url.split('?')[0] ?? '/'
  return path.length === 0 ? '/' : path
}

export function lookupPage(url: string): MockPage | undefined {
  return pages[pathOf(url)]
}

export function buildPageObject(url: string): InertiaPageObject | undefined {
  const page = lookupPage(url)
  if (!page) {
    return undefined
  }

  return {
    component: page.component,
    props: page.props,
    url: pathOf(url),
    version: MOCK_VERSION,
    encryptHistory: false,
    clearHistory: false,
  }
}

export function serializeInertiaPage(page: InertiaPageObject): string {
  return JSON.stringify(page).replace(/</g, '\\u003c')
}

export function htmlRequestPath(ctx: Pick<IndexHtmlTransformContext, 'originalUrl' | 'path'>): string {
  if (ctx.originalUrl) {
    return pathOf(ctx.originalUrl)
  }
  if (ctx.path === '/index.html' || ctx.path === 'index.html') {
    return '/'
  }
  return pathOf(ctx.path)
}

function isViteInternal(url: string): boolean {
  const path = pathOf(url)
  return (
    path.startsWith('/@') ||
    path.startsWith('/node_modules') ||
    path.startsWith('/src/') ||
    path.startsWith('/playground/') ||
    path.startsWith('/assets/')
  )
}

function sendJson(res: ServerResponse, status: number, body: string): void {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('X-Inertia', 'true')
  res.setHeader('X-Inertia-Version', MOCK_VERSION)
  res.setHeader('Vary', 'X-Inertia')
  res.end(body)
}

function mockHostMiddleware(req: IncomingMessage, res: ServerResponse, next: Connect.NextFunction): void {
  const url = req.url ?? '/'
  if (isViteInternal(url)) {
    next()
    return
  }

  const page = buildPageObject(url)
  const inertia = req.headers['x-inertia'] === 'true'

  if (!page) {
    if (inertia) {
      sendJson(res, 404, JSON.stringify({ message: 'Not Found' }))
      return
    }
    res.statusCode = 404
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    res.end('Not Found')
    return
  }

  if (inertia) {
    sendJson(res, 200, serializeInertiaPage(page))
    return
  }

  next()
}

function attachMockHost(server: ViteDevServer | PreviewServer): void {
  server.middlewares.use(mockHostMiddleware)
}

export function inertiaMockHost(): Plugin {
  return {
    name: 'inertia-mock-host',
    configureServer(server) {
      attachMockHost(server)
    },
    configurePreviewServer(server) {
      attachMockHost(server)
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const page = buildPageObject(htmlRequestPath(ctx))
        if (!page || html.includes('data-page="app"')) {
          return html
        }
        const script = `<script data-page="app" type="application/json">${serializeInertiaPage(page)}</script>`
        return html.replace('</body>', `    ${script}\n  </body>`)
      },
    },
  }
}
