// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest'
import { installInertiaServer } from './helpers/inertia-server.ts'

afterEach(() => {
  vi.unstubAllGlobals()
})

// A test that ends with a visit on its way must not hand that answer to the
// next test: it once pushed a stale `?sort=` into the next test's URL.
it('an answer still on its way when the server is restored never arrives', async () => {
  const server = installInertiaServer({ delay: 20 })
  server.route('GET', '/items', () => ({ status: 200, body: {} }))
  const xhr = new XMLHttpRequest()
  const onload = vi.fn()
  xhr.onload = onload
  xhr.open('GET', '/items')
  xhr.send()
  server.restore()
  await new Promise((resolve) => setTimeout(resolve, 60))
  expect(onload).not.toHaveBeenCalled()
  expect(server.requests).toEqual([])
})

it('an answer arrives while the server is installed', async () => {
  const server = installInertiaServer({ delay: 5 })
  server.route('GET', '/items', () => ({ status: 200, body: {} }))
  const xhr = new XMLHttpRequest()
  const loaded = new Promise<void>((resolve) => {
    xhr.onload = () => resolve()
  })
  xhr.open('GET', '/items')
  xhr.send()
  await loaded
  expect(xhr.status).toBe(200)
  server.restore()
})
