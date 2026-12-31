// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { getFile, postJson } from '../src/http'
import PasswordConfirm from '../src/layouts/parts/PasswordConfirm.vue'
import { formDescription, formTitle, submitLabel } from '../src/form/model'
import { createTranslator } from '../src/i18n/translator'
import { createXitekit } from '../src/index'
import { dictionary } from './helpers/fixtures.ts'
import { awaitPassword, CONFIRM_ENDPOINT, endPasswordConfirmation, resetPasswordConfirmation, sessionWarningShown, setPasswordConfirmer, type ConfirmOutcome } from '../src/passwordConfirm'
import { uploadFile } from '../src/form/upload'
import type { Form } from '../src/spec'
import { flush, mount } from './helpers/mount'
import confirmFixture from '../vendor/xitekit-spec/fixtures/auth/valid/confirm.json'

const LOCKED = (): Response => new Response(JSON.stringify({ message: 'Password confirmation required.' }), { status: 423, headers: { 'X-Xitekit-Confirm': 'password', 'Content-Type': 'application/json' } })
const OK = (): Response => new Response(JSON.stringify({ done: true }), { status: 200 })

function answers(...list: (() => Response)[]) {
  const queue = [...list]
  return vi.fn<typeof fetch>(async () => (queue.shift() ?? OK)())
}

function confirmer(outcome: ConfirmOutcome | Promise<ConfirmOutcome>) {
  const open = vi.fn(() => Promise.resolve(outcome))
  const end = vi.fn()
  setPasswordConfirmer({ open, end })
  return { open, end }
}

afterEach(() => {
  resetPasswordConfirmation()
  vi.unstubAllGlobals()
})

describe('D253: a 423 asking for the password', () => {
  it('sends a prompting call once more after the confirmation, with fresh headers', async () => {
    const dialog = confirmer({ type: 'confirmed' })
    const fetch = answers(LOCKED, OK)
    const answer = await postJson('/_xk/form/keys', { a: 1 }, { fetch, prompt: true })
    expect(dialog.open).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(fetch.mock.calls[1]?.[1]).toMatchObject({ method: 'POST', body: JSON.stringify({ a: 1 }) })
    expect(answer).toMatchObject({ status: 200, body: { done: true } })
  })

  it('never prompts for a background call, a 423 without the header, or without the dialog', async () => {
    const dialog = confirmer({ type: 'confirmed' })
    expect(await postJson('/_xk/x', {}, { fetch: answers(LOCKED) })).toMatchObject({ status: 423, body: { message: 'Password confirmation required.' } })
    const plain = (): Response => new Response('{"message":"Locked."}', { status: 423 })
    expect(await postJson('/_xk/x', {}, { fetch: answers(plain), prompt: true })).toMatchObject({ status: 423 })
    expect(dialog.open).not.toHaveBeenCalled()
    resetPasswordConfirmation()
    const fetch = answers(LOCKED)
    expect(await postJson('/_xk/x', {}, { fetch, prompt: true })).toMatchObject({ status: 423 })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('keeps the 423 when the confirmation is refused, and a second 423 opens no new dialog', async () => {
    const refused = confirmer({ type: 'refused' })
    const fetch = answers(LOCKED)
    expect(await postJson('/_xk/x', {}, { fetch, prompt: true })).toMatchObject({ status: 423 })
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(refused.open).toHaveBeenCalledTimes(1)

    const confirmed = confirmer({ type: 'confirmed' })
    const twice = answers(LOCKED, LOCKED)
    expect(await postJson('/_xk/x', {}, { fetch: twice, prompt: true })).toMatchObject({ status: 423 })
    expect(twice).toHaveBeenCalledTimes(2)
    expect(confirmed.open).toHaveBeenCalledTimes(1)
  })

  it('answers the 401 or 419 of a session that ended during the dialog', async () => {
    confirmer({ type: 'expired', status: 419 })
    const fetch = answers(LOCKED)
    expect(await postJson('/_xk/x', {}, { fetch, prompt: true })).toMatchObject({ status: 419 })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('lets calls refused together wait on one dialog, each sent again once', async () => {
    let resolve: (outcome: ConfirmOutcome) => void = () => undefined
    const dialog = confirmer(new Promise<ConfirmOutcome>((done) => (resolve = done)))
    const first = answers(LOCKED, OK)
    const second = answers(LOCKED, OK)
    const calls = Promise.all([postJson('/_xk/a', {}, { fetch: first, prompt: true }), getFile('/_xk/export', 'text/csv', { fetch: second, prompt: true })])
    await flush(2)
    expect(dialog.open).toHaveBeenCalledTimes(1)
    resolve({ type: 'confirmed' })
    const [a, b] = await calls
    expect(a).toMatchObject({ status: 200 })
    expect(b).toMatchObject({ status: 200 })
    expect(first).toHaveBeenCalledTimes(2)
    expect(second).toHaveBeenCalledTimes(2)
  })

  it('ends a wait whose call was abandoned and closes the dialog once nobody waits', async () => {
    const dialog = confirmer(new Promise<ConfirmOutcome>(() => undefined))
    const controller = new AbortController()
    const waiting = awaitPassword(controller.signal)
    await flush(1)
    controller.abort()
    expect(await waiting).toEqual({ type: 'refused' })
    expect(dialog.end).toHaveBeenCalledWith({ type: 'refused' })
  })
})

describe('D253: pages and uploads', () => {
  it('neither prompts nor replays a 423 that arrives after a visit to another page', async () => {
    const dialog = confirmer({ type: 'confirmed' })
    let release: () => void = () => undefined
    const fetch = vi.fn<typeof globalThis.fetch>(
      () =>
        new Promise<Response>((resolve) => {
          release = () => resolve(LOCKED())
        }),
    )
    const call = postJson('/_xk/x', {}, { fetch, prompt: true })
    await flush(1)
    document.dispatchEvent(new CustomEvent('inertia:navigate', { detail: { page: { url: '/elsewhere' } } }))
    release()
    expect(await call).toMatchObject({ status: 423 })
    expect(dialog.open).not.toHaveBeenCalled()
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('an upload refused by the confirmation is locked, not failed, so the queue stops', async () => {
    confirmer({ type: 'refused' })
    const fetch = answers(LOCKED)
    const result = await uploadFile('/_xk/upload/f', new File(['x'], 'a.txt'), 'file', { fetch, prompt: true })
    expect(result).toEqual({ type: 'locked', message: 'Password confirmation required.' })
  })

  it('ends every wait with the session status when the idle session ends', async () => {
    const end = vi.fn()
    setPasswordConfirmer({ open: () => new Promise(() => undefined), end })
    endPasswordConfirmation({ type: 'expired', status: 401 })
    expect(end).toHaveBeenCalledWith({ type: 'expired', status: 401 })
  })
})

describe('D253: the renderer dialog', () => {
  const user = { id: 7, name: 'Ada Example', email: 'ada@example.test' }
  const Host = defineComponent({ render: () => h(PasswordConfirm, { user }) })

  function input(): HTMLInputElement {
    const element = document.body.querySelector<HTMLInputElement>('[data-xk="password-confirm-input"] input, input[data-xk="password-confirm-input"]')
    if (!element) throw new Error('no password input')
    return element
  }

  async function type(value: string): Promise<void> {
    const element = input()
    element.value = value
    element.dispatchEvent(new Event('input'))
    await flush(2)
  }

  async function send(): Promise<void> {
    document.body.querySelector<HTMLFormElement>('[data-xk="password-confirm-form"]')?.dispatchEvent(new Event('submit', { cancelable: true }))
    await flush(4)
  }

  it('asks with dictionary texts, posts only to the fixed endpoint and confirms on 204', async () => {
    const fetch = vi.fn(async () => new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetch)
    const page = await mount(Host)
    const outcome = awaitPassword()
    await flush(4)
    expect(page.bodyText()).toContain('Confirm your password')
    expect(page.bodyText()).toContain('For your security, please confirm your password to continue.')
    expect(page.bodyText()).toContain('Ada Example')
    expect(input().getAttribute('autocomplete')).toBe('current-password')
    const dialogElement = document.body.querySelector('[data-xk="password-confirm"]')
    expect(dialogElement?.getAttribute('role')).toBe('dialog')
    expect(dialogElement?.getAttribute('aria-modal')).toBe('true')
    await type('right-password')
    await send()
    expect(await outcome).toEqual({ type: 'confirmed' })
    expect(fetch).toHaveBeenCalledTimes(1)
    const [target, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(target).toBe(CONFIRM_ENDPOINT)
    expect(init.body).toBe(JSON.stringify({ password: 'right-password' }))
    expect((init.headers as Record<string, string>)['X-Xitekit']).toBe('1')
    page.unmount()
  })

  it('keeps the dialog on 422 with the dictionary message and clears the password', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ message: 'Server text', errors: { password: ['Server text'] } }), { status: 422 })))
    const page = await mount(Host)
    const outcome = awaitPassword()
    await flush(4)
    await type('wrong-password')
    await send()
    expect(page.bodyText()).toContain('This password is incorrect.')
    expect(page.bodyText()).not.toContain('Server text')
    expect(input().value).toBe('')
    document.body.querySelector<HTMLButtonElement>('[data-xk="password-confirm-cancel"]')?.click()
    await flush(4)
    expect(await outcome).toEqual({ type: 'refused' })
    page.unmount()
  })

  it('keeps submit off until Retry-After after a 429 and steps aside under the idle warning', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ message: 'Too many attempts.' }), { status: 429, headers: { 'Retry-After': '30' } })))
    const page = await mount(Host)
    void awaitPassword()
    await flush(4)
    await type('some-password')
    await send()
    expect(page.bodyText()).toContain('Too many attempts.')
    await type('again-password')
    expect(document.body.querySelector<HTMLButtonElement>('[data-xk="password-confirm-submit"]')?.disabled).toBe(true)
    sessionWarningShown.value = true
    await flush(4)
    expect(document.body.querySelector('[data-xk="password-confirm"]')).toBeNull()
    sessionWarningShown.value = false
    await flush(4)
    expect(document.body.querySelector('[data-xk="password-confirm"]')).not.toBeNull()
    page.unmount()
  })

  it('hands a 419 over to session expiry', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 419 })))
    const expired = vi.fn()
    const page = await mount(Host, {}, createXitekit({ onSessionExpired: expired }))
    const outcome = awaitPassword()
    await flush(4)
    await type('right-password')
    await send()
    expect(await outcome).toEqual({ type: 'expired', status: 419 })
    expect(expired).toHaveBeenCalledWith(419)
    page.unmount()
  })
})

describe('D253: the auth.confirm page', () => {
  it('takes title, text and submit from the dictionaries', () => {
    const translator = createTranslator('en', dictionary('en'))
    const form = confirmFixture as unknown as Form
    expect(formTitle(form, translator)).toBe('Confirm your password')
    expect(formDescription(form, translator)).toBe('For your security, please confirm your password to continue.')
    expect(submitLabel(form, translator)).toBe('Confirm')
  })
})
