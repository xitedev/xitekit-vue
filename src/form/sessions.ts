import { computedTarget, safeEndpoint, safeLocalHref } from '../security/href'
import type { Form } from '../spec'
import { closed, displayText, hasReauthField, isRecord } from './consent'
import { instant } from './mcp'

export type SignInDevice = 'desktop' | 'phone' | 'tablet' | 'unknown'

export interface SignInView {
  id: string
  current: boolean
  browser?: string
  system?: string
  device: SignInDevice
  address?: string
  place?: string
  signedInAt?: string
  /** This browser is remembered and comes back signed in until then (D255). */
  rememberedUntil?: string
  lastActiveAt: string
}

export interface SessionsView {
  reauth: 'code' | 'password' | 'signin'
  /** The current one first. */
  items: SignInView[]
  /** How many the list leaves out. */
  more?: number
  accessHref?: string
}

const MAX_ITEMS = 50
// At most 36 characters: a 40-character session id does not fit.
const ID = /^[A-Za-z0-9_-]{22,36}$/
const ADDRESS = /^(?:[0-9]{1,3}(?:\.[0-9]{1,3}){3}|[0-9a-f:]*:[0-9a-f:.]*)$/
const PRODUCT = /^(?=.{1,30}$)[A-Za-z]+(?: [A-Za-z]+){0,2}$/
const DEVICES: readonly unknown[] = ['desktop', 'phone', 'tablet', 'unknown']

/** An optional member: absent, or what `read` accepts; `false` when it is there and malformed. */
function optional(value: unknown, read: (value: unknown) => string | undefined): string | undefined | false {
  return value === undefined ? undefined : (read(value) ?? false)
}

/** `signInClient.browser` and `.system`: a product name without a version. */
const product = (value: unknown) => (typeof value === 'string' && PRODUCT.test(value) ? value : undefined)
/** `signIn.place`: at most 80 characters, counted as the schema counts them (an emoji is one). */
const placeName = (value: unknown) => (typeof value === 'string' && [...value].length <= 80 ? displayText(value, 160) : undefined)
const time = (value: unknown) => (instant(value) && !Number.isNaN(Date.parse(value)) ? value : undefined)
const ip = (value: unknown) => (typeof value === 'string' && value.length >= 2 && value.length <= 45 && ADDRESS.test(value) ? value : undefined)

/** `signIn` (closed), or undefined when anything in it is malformed or its actions are not the ones of its kind. */
function signIn(value: unknown): SignInView | undefined {
  if (!isRecord(value) || !closed(value, ['id', 'current', 'client', 'address', 'place', 'signedInAt', 'rememberedUntil', 'lastActiveAt', 'actions'])) {
    return undefined
  }
  const { id, current, client, actions } = value
  if (
    typeof id !== 'string' ||
    !ID.test(id) ||
    typeof current !== 'boolean' ||
    !isRecord(client) ||
    !closed(client, ['browser', 'system', 'device']) ||
    !DEVICES.includes(client.device) ||
    !Array.isArray(actions) ||
    // Signing out here is the menu's sign-out; every other sign-in offers `end`.
    (current ? actions.length !== 0 : actions.length !== 1 || actions[0] !== 'end')
  ) {
    return undefined
  }
  const browser = optional(client.browser, product)
  const system = optional(client.system, product)
  const address = optional(value.address, ip)
  const place = optional(value.place, placeName)
  const signedInAt = optional(value.signedInAt, time)
  const rememberedUntil = optional(value.rememberedUntil, time)
  const lastActiveAt = time(value.lastActiveAt)
  if (
    browser === false ||
    system === false ||
    address === false ||
    place === false ||
    signedInAt === false ||
    rememberedUntil === false ||
    lastActiveAt === undefined
  ) {
    return undefined
  }
  return { id, current, browser, system, device: client.device as SignInDevice, address, place, signedInAt, rememberedUntil, lastActiveAt }
}

/**
 * The `sessions` state of a `profile.sessions` form (D254), or undefined when
 * it is missing or anything in it is malformed or unknown (a session id or a
 * user agent string included), when not exactly the first item is the current
 * one, or when the form's re-authentication field is not the one `reauth`
 * names. The page then shows an error and no buttons: a list that is partly
 * right could make the actor end the wrong sign-in.
 */
export function sessionsView(form: Form): SessionsView | undefined {
  if (form.preset !== 'profile.sessions' || sessionsTarget(form.endpoint) === undefined) {
    return undefined
  }
  const state: unknown = form.sessions
  if (!isRecord(state) || !closed(state, ['reauth', 'items', 'more', 'accessHref', 'actions'])) {
    return undefined
  }
  const { reauth, items, more, actions } = state
  const code = hasReauthField(form, 'code')
  const password = hasReauthField(form, 'password')
  if (
    (reauth !== 'code' && reauth !== 'password' && reauth !== 'signin') ||
    code !== (reauth === 'code') ||
    password !== (reauth === 'password') ||
    !Array.isArray(actions) ||
    actions.length !== 1 ||
    actions[0] !== 'end_others' ||
    !Array.isArray(items) ||
    items.length > MAX_ITEMS ||
    (more !== undefined && (typeof more !== 'number' || !Number.isSafeInteger(more) || more < 1 || items.length !== MAX_ITEMS))
  ) {
    return undefined
  }
  const list: SignInView[] = []
  const seen = new Set<string>()
  for (const [index, item] of items.entries()) {
    const view = signIn(item)
    if (view === undefined || seen.has(view.id) || view.current !== (index === 0)) {
      return undefined
    }
    seen.add(view.id)
    list.push(view)
  }
  const accessHref = optional(state.accessHref, safeLocalHref)
  if (list.length === 0 || accessHref === false) {
    return undefined
  }
  return { reauth, items: list, more, accessHref }
}

/** The URL that ends one sign-in, or every other one without an `id`: computed from the form's endpoint, only under `/_xk/profile/`. */
export function sessionsTarget(endpoint: unknown, id?: string): string | undefined {
  const base = safeEndpoint(endpoint)
  if (base === undefined || !/^\/_xk\/profile\/[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(base)) {
    return undefined
  }
  return id === undefined ? computedTarget(base, 'end-others') : computedTarget(base, id, 'end')
}

/** `sessionsResponse` (D254, closed). */
export function isSessionsEnded(body: unknown): boolean {
  return isRecord(body) && closed(body, ['status']) && body.status === 'ended'
}
