import { computedTarget, safeEndpoint } from '../security/href'
import type { Form } from './types'

/** The URL that asks for a new code of `auth.browser` (D256): computed from the form's endpoint, only when that is the spec's own. */
export function browserResendTarget(endpoint: unknown): string | undefined {
  const base = safeEndpoint(endpoint)
  return base === '/_xk/auth/browser' ? computedTarget(base, 'resend') : undefined
}

/** `browserResponse` (D256, closed). */
export function isCodeSent(body: unknown): boolean {
  return typeof body === 'object' && body !== null && Object.keys(body).length === 1 && (body as { status?: unknown }).status === 'sent'
}

/**
 * Whether an `auth.browser` form is exactly the page of D256: its own endpoint,
 * the one code field, and at most the checkbox that trusts this browser. Any
 * other form could show something of the account, or send the code elsewhere.
 */
export function isBrowserForm(form: Form): boolean {
  if (form.mode !== 'page' || browserResendTarget(form.endpoint) === undefined) {
    return false
  }
  const fields = form.fields as readonly Record<string, unknown>[]
  const code = fields.find((field) => field.name === 'code')
  return (
    code !== undefined &&
    code.type === 'text' &&
    (code.inputType === undefined || code.inputType === 'text') &&
    code.autocomplete === 'one-time-code' &&
    code.required === true &&
    (code.maxLength === undefined || (typeof code.maxLength === 'number' && code.maxLength >= 16)) &&
    code.visible !== false &&
    code.disabled !== true &&
    code.readonly !== true &&
    fields.every((field) => field === code || (field.name === 'remember_device' && field.type === 'boolean')) &&
    fields.length <= 2
  )
}
