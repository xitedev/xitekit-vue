// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { router } from '@inertiajs/vue3'
import { defineComponent, h, nextTick, ref } from 'vue'
import { FormRenderer, XitekitPage, type Form, type SharedProps } from '../src/index.ts'
import { fixture } from './helpers/fixtures.ts'
import { installInertiaServer, type StubAnswer, type StubServer } from './helpers/inertia-server.ts'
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

function submitButton(): HTMLButtonElement {
  const element = document.querySelector<HTMLButtonElement>('form button[type="submit"]')
  if (!element) {
    throw new Error('no submit button')
  }
  return element
}

async function submit(): Promise<void> {
  // Dispatched directly: required inputs would block requestSubmit() in happy-dom.
  document.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await flush(10)
}

/** A form without a preset that has its own password inputs (inline, synthetic). */
const accountForm: Form = {
  $v: 1,
  kind: 'form',
  id: 'admin.accounts.credentials',
  mode: 'page',
  title: 'Account credentials',
  endpoint: '/_xk/form/admin.accounts.credentials',
  fields: [
    { type: 'text', name: 'username', label: 'Username' },
    { type: 'text', name: 'password', label: 'Password', inputType: 'password', confirmation: true, autocomplete: 'new-password' },
    { type: 'text', name: 'api_secret', label: 'API secret', inputType: 'password', autocomplete: 'off' },
  ],
  values: { username: '', password: '', password_confirmation: '', api_secret: '' },
} as Form

function passwordNames(form: Form): string[] {
  return form.fields.flatMap((field) =>
    field.type === 'text' && field.inputType === 'password'
      ? [field.name, ...('confirmation' in field && field.confirmation ? [`${field.name}_confirmation`] : [])]
      : [],
  )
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

  it.each([
    ['a form without a preset', accountForm, '/account', 'username'],
    ['an auth.* form', fixture<Form>('auth/valid/login.json'), '/login', 'email'],
    ['a profile.* form', fixture<Form>('auth/valid/profile-password.json'), '/profile/password', undefined],
  ])(
    'clears password inputs but keeps the other values after a validation failure on any form: %s',
    async (_name, schema, path, kept) => {
      server.route('POST', schema.endpoint, () => ({ redirect: path }))
      server.route('GET', path, () => ({
        page: { component: 'Test', url: path, props: { schema, xk: guest, errors: { password: 'Not accepted.' } } },
      }))
      mounted = await mount(XitekitPage, { schema, xk: guest }, undefined, path)
      if (kept) {
        type(kept, 'kept-value')
      }
      const secrets = passwordNames(schema)
      expect(secrets.length).toBeGreaterThan(0)
      for (const name of secrets) {
        type(name, 'typed-secret')
      }
      await submit()
      expect(server.requests.map((request) => request.method)).toEqual(['POST', 'GET'])
      expect(document.querySelector('[data-xk-field="password"]')?.textContent).toContain('Not accepted.')
      for (const name of secrets) {
        expect(input(name).value, name).toBe('')
      }
      if (kept) {
        expect(input(kept).value).toBe('kept-value')
      }
    },
  )
})

describe('errors no rendered field shows, through the real Inertia router', () => {
  it('shows props.errors on a hidden token input in the form alert after the 303', async () => {
    // Synthetic reset form: the token travels in a hidden input.
    const reset: Form = {
      $v: 1,
      kind: 'form',
      id: 'account.reset',
      mode: 'page',
      endpoint: '/_xk/form/account.reset',
      fields: [
        { type: 'text', name: 'token', inputType: 'hidden' },
        { type: 'text', name: 'email', label: 'Email', inputType: 'email' },
        { type: 'text', name: 'password', label: 'Password', inputType: 'password' },
      ],
      values: { token: 'synthetic-token-0000', email: 'user@example.com', password: '' },
    } as Form
    server.route('POST', reset.endpoint, () => ({ redirect: '/reset' }))
    server.route('GET', '/reset', () => ({
      page: { component: 'Test', url: '/reset', props: { schema: reset, xk: guest, errors: { token: 'expired' } } },
    }))
    mounted = await mount(XitekitPage, { schema: reset, xk: guest }, undefined, '/reset')
    expect(document.querySelector('[data-xk="form-alert"]')).toBeNull()
    type('password', 'typed-secret')
    await submit()
    expect(server.requests.map((request) => request.method)).toEqual(['POST', 'GET'])
    expect(server.requests[0]?.body).toEqual({ values: { token: 'synthetic-token-0000', email: 'user@example.com', password: 'typed-secret' } })
    const alert = document.querySelector('[data-xk="form-alert"]')
    expect(alert?.textContent).toContain('expired')
    expect(alert?.getAttribute('data-xk-level')).toBe('error')
    expect(document.body.innerHTML).not.toContain('synthetic-token-0000')
    expect(input('password').value).toBe('')
  })
})

describe('password inputs after any other failure', () => {
  const login = fixture<Form>('auth/valid/login.json')
  const failures: [string, StubAnswer][] = [
    ['419', { status: 419, body: { message: 'Page Expired' } }],
    ['409', { status: 409, body: { conflict: true } }],
    ['401', { status: 401, body: { message: 'Unauthenticated.' } }],
    ['500', { status: 500, body: '<html>Server Error</html>' }],
    ['a 200 that is not a save answer', { status: 200, body: '<html><body>Sign in</body></html>' }],
    ['a 200 with an invalid save answer', { status: 200, body: { status: 'done' } }],
    ['a network error', { networkError: true }],
  ]
  const forms: [string, Form, string, string][] = [
    ['a form without a preset', accountForm, '/account', 'username'],
    ['an auth.* form', login, '/login', 'email'],
  ]
  const cases = forms.flatMap(([formName, schema, path, kept]) =>
    failures.map(([failure, answer]) => [formName, failure, schema, path, kept, answer] as const),
  )

  it.each(cases)('%s: clears them after %s and keeps the other values', async (_form, _failure, schema, path, kept, answer) => {
    server.route('POST', schema.endpoint, () => answer)
    server.route('GET', path, () => ({ page: { component: 'Test', url: path, props: { schema, xk: guest } } }))
    mounted = await mount(XitekitPage, { schema, xk: guest }, undefined, path)
    type(kept, 'kept-value')
    for (const name of passwordNames(schema)) {
      type(name, 'typed-secret')
    }
    await submit()
    expect(server.requests[0]?.method).toBe('POST')
    expect(document.querySelector('[data-xk="form-alert"]')).not.toBeNull()
    for (const name of passwordNames(schema)) {
      expect(input(name).value, name).toBe('')
    }
    expect(input(kept).value).toBe('kept-value')
    expect(document.body.innerHTML).not.toContain('typed-secret')
  })
})

describe('a save interrupted by another visit', () => {
  it.each([
    ['router.cancelAll()', () => router.cancelAll()],
    ['a sync visit to the same page', () => router.visit('/account', { preserveState: true, preserveScroll: true })],
  ])('clears the passwords and stops processing after %s', async (_name, interrupt) => {
    let answered = 0
    server.route('POST', accountForm.endpoint, () => {
      answered += 1
      return { status: 500, body: 'unexpected' }
    })
    server.route('GET', '/account', () => ({ page: { component: 'Test', url: '/account', props: { schema: accountForm, xk: guest } } }))
    mounted = await mount(XitekitPage, { schema: accountForm, xk: guest }, undefined, '/account')
    type('username', 'kept-value')
    for (const name of passwordNames(accountForm)) {
      type(name, 'typed-secret')
    }
    document.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    // Let the visit start (onStart) without letting the stub server answer.
    for (let i = 0; i < 5; i += 1) {
      await nextTick()
    }
    expect(submitButton().disabled).toBe(true)
    interrupt()
    await flush(10)
    expect(answered).toBe(0)
    for (const name of passwordNames(accountForm)) {
      expect(input(name).value, name).toBe('')
    }
    expect(input('username').value).toBe('kept-value')
    expect(submitButton().disabled).toBe(false)
    expect(document.body.innerHTML).not.toContain('typed-secret')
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

  it('reloads the page props on 419, keeps the typed values and clears the password', async () => {
    const schema = fixture<Form>('auth/valid/login.json')
    server.route('POST', schema.endpoint, () => ({ status: 419, body: { message: 'Page Expired' } }))
    server.route('GET', '/login', () => ({ page: { component: 'Test', url: '/login', props: { schema, xk: guest } } }))
    mounted = await mount(XitekitPage, { schema, xk: guest }, undefined, '/login')
    type('email', 'user@example.com')
    type('password', 'typed-secret')
    await submit()
    expect(server.requests.map((request) => request.method)).toEqual(['POST', 'GET'])
    expect(document.querySelector('[data-xk="form-alert"]')).not.toBeNull()
    expect(input('email').value).toBe('user@example.com')
    expect(input('password').value).toBe('')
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
