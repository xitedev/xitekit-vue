import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'

export type MockPage = {
  component: string
  props: Record<string, unknown>
}

const VERSION = 'dev'

const pages: Record<string, MockPage> = {
  '/': {
    component: 'Hello',
    props: {
      title: 'Hello xitekit',
    },
  },
}

function pathOf(url: string): string {
  const path = url.split('?')[0] ?? '/'
  return path.length === 0 ? '/' : path
}

function resolvePage(url: string): MockPage {
  const path = pathOf(url)
  return pages[path] ?? pages['/']!
}

function pageObject(url: string) {
  const page = resolvePage(url)
  return {
    component: page.component,
    props: page.props,
    url: pathOf(url),
    version: VERSION,
    encryptHistory: false,
    clearHistory: false,
  }
}

function isViteInternal(url: string): boolean {
  return (
    url.startsWith('/@') ||
    url.startsWith('/node_modules') ||
    url.startsWith('/src/') ||
    url.startsWith('/playground/')
  )
}

function sendInertiaJson(res: ServerResponse, url: string): void {
  const body = JSON.stringify(pageObject(url))
  res.statusCode = 200
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('X-Inertia', 'true')
  res.setHeader('X-Inertia-Version', VERSION)
  res.setHeader('Vary', 'X-Inertia')
  res.end(body)
}

export function inertiaMockHost(): Plugin {
  return {
    name: 'inertia-mock-host',
    configureServer(server) {
      server.middlewares.use((req: IncomingMessage, res: ServerResponse, next: () => void) => {
        const url = req.url ?? '/'
        if (isViteInternal(url) || req.headers['x-inertia'] !== 'true') {
          next()
          return
        }
        sendInertiaJson(res, url)
      })
    },
    transformIndexHtml(html) {
      const page = JSON.stringify(pageObject('/'))
      const script = `<script data-page="app" type="application/json">${page}</script>`
      if (html.includes('data-page="app"')) {
        return html
      }
      return html.replace('</body>', `    ${script}\n  </body>`)
    },
  }
}
