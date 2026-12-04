// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { FormRenderer, XitekitPage, type Form, type SharedProps } from '../src/index.ts'
import { fixture } from './helpers/fixtures.ts'
import { installInertiaServer, type StubServer } from './helpers/inertia-server.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

// These tests go through the real Inertia router: the visit is sent over a
// stubbed XMLHttpRequest, the stub server answers 303 + a new page object,
// and Inertia swaps the page the way it does in a browser.

const guest: SharedProps = { i18n: {}, locale: 'en', user: null }

let server: StubServer
let mounted: Mounted | undefined

beforeEach(() => {
  server = installInertiaServer()
})

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  server.restore()
})

function input(name: string): HTMLInputElement {
  const element = document.querySelector<HTMLInputElement>(`input[name="${name}"]`)
  if (!element) {
    throw new Error(`no input ${name}`)
  }
  return element
}

function type(name: string, value: string): void {
  const element = input(name)
  element.value = value
  element.dispatchEvent(new Event('input', { bubbles: true }))
}

async function submit(): Promise<void> {
  // Dispatched directly: required inputs would block requestSubmit() in happy-dom.
  document.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await flush(10)
}

function asPage(form: Form, values: Record<string, unknown>): Form {
  return { ...form, mode: 'page', values }
}

describe('save through the real Inertia router', () => {
  it('shows the next form with its own values after create redirects to edit', async () => {
    const create = { ...asPage(fixture<Form>('form/valid/create.json'), { name: '' }), submit: undefined }
    const edit = asPage(fixture<Form>('form/valid/with-model.json'), { name: 'Stored Beta' })
    server.route('POST', create.endpoint, () => ({ redirect: '/items/12/edit' }))
    server.route('GET', '/items/12/edit', () => ({
      page: { component: 'Test', url: '/items/12/edit', props: { schema: edit, xk: guest } },
    }))

    mounted = await mount(XitekitPage, { schema: create, xk: guest }, undefined, '/items/create')
    type('name', 'Typed on create')
    expect(input('name').value).toBe('Typed on create')
    await submit()

    expect(server.requests.map((request) => `${request.method} ${new URL(request.url, window.location.origin).pathname}`)).toEqual([
      'POST /_xk/form/admin.items.create-form',
      'GET /items/12/edit',
    ])
    expect(server.requests[0]?.body).toEqual({ values: { name: 'Typed on create' } })
    expect(document.querySelector('[data-xk-form="admin.items.edit-form"]')).not.toBeNull()
    expect(input('name').value).toBe('Stored Beta')
    expect(mounted.errors).toEqual([])
  })

  it('clears passwords and the reveal toggle when a save redirects back to the same page', async () => {
    const schema = fixture<Form>('auth/valid/profile-password.json')
    server.route('POST', schema.endpoint, () => ({ redirect: '/profile/password' }))
    server.route('GET', '/profile/password', () => ({
      page: { component: 'Test', url: '/profile/password', props: { schema, xk: guest } },
    }))

    mounted = await mount(XitekitPage, { schema, xk: guest }, undefined, '/profile/password')
    type('current_password', 'old-secret')
    type('password', 'new-secret')
    type('password_confirmation', 'new-secret')
    ;(document.querySelector('[data-xk-field="password"] button') as HTMLButtonElement).click()
    await flush()
    expect(input('password').type).toBe('text')
    await submit()

    expect(server.requests.map((request) => request.method)).toEqual(['POST', 'GET'])
    expect(server.requests[0]?.body).toEqual({
      values: { current_password: 'old-secret', password: 'new-secret', password_confirmation: 'new-secret' },
    })
    for (const name of ['current_password', 'password', 'password_confirmation']) {
      expect(input(name).value, name).toBe('')
      expect(input(name).type, name).toBe('password')
    }
  })

  it('does not keep login credentials when login redirects to the two-factor form', async () => {
    const login = fixture<Form>('auth/valid/login.json')
    const twofactor = fixture<Form>('auth/valid/twofactor.json')
    server.route('POST', login.endpoint, () => ({ redirect: '/two-factor' }))
    server.route('GET', '/two-factor', () => ({
      page: { component: 'Test', url: '/two-factor', props: { schema: twofactor, xk: guest } },
    }))

    mounted = await mount(XitekitPage, { schema: login, xk: guest }, undefined, '/login')
    type('email', 'user@example.com')
    type('password', 'secret')
    await submit()

    expect(document.querySelector('[data-xk-form="auth.twofactor"]')).not.toBeNull()
    expect(document.querySelector('input[name="email"]')).toBeNull()
    expect(document.querySelectorAll('input[type="password"]').length).toBe(0)
    expect(input('code').value).toBe('')
  })

  it('keeps the typed values and shows the errors when the redirect carries props.errors', async () => {
    const schema = fixture<Form>('auth/valid/login.json')
    server.route('POST', schema.endpoint, () => ({ redirect: '/login' }))
    let attempts = 0
    server.route('GET', '/login', () => {
      attempts += 1
      return {
        page: {
          component: 'Test',
          url: '/login',
          props: { schema, xk: guest, errors: { email: 'These credentials do not match our records.' } },
        },
      }
    })

    mounted = await mount(XitekitPage, { schema, xk: guest }, undefined, '/login')
    type('email', 'user@example.com')
    type('password', 'wrong')
    await submit()

    expect(attempts).toBe(1)
    expect(document.querySelector('[data-xk-field="email"]')?.textContent).toContain('do not match our records')
    expect(input('email').value).toBe('user@example.com')
    // Owner decision: a failed login keeps the email, not the password.
    expect(input('password').value).toBe('')
  })

  it('clears password inputs but keeps the other values after a validation failure on any form', async () => {
    const schema = fixture<Form>('auth/valid/profile-password.json')
    server.route('POST', schema.endpoint, () => ({ redirect: '/profile/password' }))
    server.route('GET', '/profile/password', () => ({
      page: {
        component: 'Test',
        url: '/profile/password',
        props: { schema, xk: guest, errors: { password: 'The password confirmation does not match.' } },
      },
    }))
    mounted = await mount(XitekitPage, { schema, xk: guest }, undefined, '/profile/password')
    type('current_password', 'old-secret')
    type('password', 'new-secret')
    type('password_confirmation', 'other')
    await submit()
    expect(document.querySelector('[data-xk-field="password"]')?.textContent).toContain('does not match')
    for (const name of ['current_password', 'password', 'password_confirmation']) {
      expect(input(name).value, name).toBe('')
    }
  })
})

describe('error answers to a save', () => {
  it('lets Inertia render an Inertia error page instead of a form alert', async () => {
    const schema = fixture<Form>('auth/valid/login.json')
    server.route('POST', schema.endpoint, () => ({
      status: 403,
      page: { component: 'Test', url: '/login', props: { schema: { kind: 'forbidden-page' }, xk: guest } },
    }))
    mounted = await mount(XitekitPage, { schema, xk: guest }, undefined, '/login')
    await submit()
    expect(document.querySelector('[data-xk="unknown-kind"]')?.getAttribute('data-xk-kind')).toBe('forbidden-page')
    expect(document.querySelector('[data-xk="form-alert"]')).toBeNull()
  })

  it('reloads the page props and keeps the typed values on 419', async () => {
    const schema = fixture<Form>('auth/valid/login.json')
    server.route('POST', schema.endpoint, () => ({ status: 419, body: { message: 'Page Expired' } }))
    server.route('GET', '/login', () => ({ page: { component: 'Test', url: '/login', props: { schema, xk: guest } } }))
    mounted = await mount(XitekitPage, { schema, xk: guest }, undefined, '/login')
    type('email', 'user@example.com')
    await submit()
    expect(server.requests.map((request) => request.method)).toEqual(['POST', 'GET'])
    expect(document.querySelector('[data-xk="form-alert"]')).not.toBeNull()
    expect(input('email').value).toBe('user@example.com')
  })
})

describe('a form component reused for another schema', () => {
  it('re-initialises its values from the new schema', async () => {
    const first = asPage(fixture<Form>('form/valid/create.json'), { name: 'First' })
    const second = asPage(fixture<Form>('form/valid/with-model.json'), { name: 'Second' })
    const schema = ref<Form>(first)
    // Renders FormRenderer without a key, as a host that keeps state would.
    const Host = defineComponent({ setup: () => () => h(FormRenderer, { schema: schema.value, errors: {} }) })
    mounted = await mount(Host)
    type('name', 'Typed')
    schema.value = second
    await flush()
    expect(input('name').value).toBe('Second')
  })
})
