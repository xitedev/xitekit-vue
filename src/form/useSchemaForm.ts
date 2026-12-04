import { router } from '@inertiajs/vue3'
import { useToast } from '@nuxt/ui/composables/useToast'
import { reactive, ref, watch, type Ref } from 'vue'
import { useXitekitI18n } from '../context'
import { safeEndpoint, safeRedirect } from '../security/href'
import { normalizeErrors, schemaIdentity, type Form, type NormalizedErrors } from '../spec'
import { initialValues, interpretSaveResponse, saveRequest, saveTarget, sensitiveNames, type SaveOutcome } from './model'

export interface FormAlert {
  color: 'error' | 'warning'
  title: string
  description?: string
}

/**
 * State and save flow of one form schema:
 * - values start from `schema.values` (plus empty confirmation values);
 * - errors come from the Inertia `errors` prop, or from a 422 body
 *   (`validation-error.schema.json`) when the endpoint answers with JSON;
 * - save sends `{values, updatedAt?, locked?}` with `router.visit`;
 * - values are re-initialised when the schema identity (kind, id, model key)
 *   changes;
 * - password values (and their confirmations) are cleared after every answer
 *   and every failure, on every form: success, validation failure (the other
 *   typed values are kept), 409, 419, any other 4xx/5xx, a 2xx that is not a
 *   save answer, a network error, a save cancelled by another visit, and a
 *   save URL the renderer refuses.
 */
export function useSchemaForm(schema: Ref<Form>, inertiaErrors: Ref<Record<string, string | string[]> | undefined>) {
  const { t } = useXitekitI18n()
  const toast = useToast()
  const values = reactive<Record<string, unknown>>(initialValues(schema.value))
  const errors = ref<NormalizedErrors>(normalizeErrors(inertiaErrors.value))
  const processing = ref(false)
  const alert = ref<FormAlert>()
  // Lock token from the last JSON `saveResponse.model.updatedAt`: the next PUT
  // must carry it, not the (older) `schema.model.updatedAt` the page came with.
  const updatedAt = ref<string>()

  // New page props bring their own lock token.
  watch(
    () => schema.value.model?.updatedAt,
    () => {
      updatedAt.value = undefined
    },
  )

  watch(inertiaErrors, (next) => {
    errors.value = normalizeErrors(next)
  })

  // The same component may be reused for another schema (a host that keeps
  // component state across visits): start over from that schema's values.
  watch(
    () => schemaIdentity(schema.value),
    () => {
      replaceValues(initialValues(schema.value))
      errors.value = normalizeErrors(inertiaErrors.value)
      alert.value = undefined
      updatedAt.value = undefined
    },
  )

  function replaceValues(next: Record<string, unknown>): void {
    for (const key of Object.keys(values)) {
      delete values[key]
    }
    Object.assign(values, next)
  }

  function clearSensitive(): void {
    for (const name of sensitiveNames(schema.value)) {
      if (name in values) {
        values[name] = ''
      }
    }
  }

  function update(name: string, value: unknown): void {
    values[name] = value
    if (errors.value[name]) {
      const rest = { ...errors.value }
      delete rest[name]
      errors.value = rest
    }
  }

  /**
   * Follows a server redirect only when it is a same-origin app path
   * (`safeRedirect`). Returns false (and does not navigate) otherwise.
   */
  function follow(href: string, message?: string): boolean {
    const target = safeRedirect(href)
    if (target === undefined) {
      return false
    }
    if (message) {
      toast.add({ title: message, color: 'success' })
    }
    router.visit(target)
    return true
  }

  function apply(outcome: SaveOutcome): void {
    // Whatever the answer, a typed password does not outlive the attempt.
    clearSensitive()
    switch (outcome.type) {
      case 'invalid':
        errors.value = outcome.errors
        alert.value = outcome.message ? { color: 'error', title: outcome.message } : undefined
        return
      case 'conflict':
        alert.value = { color: 'warning', title: outcome.message ?? t('ui.state.conflict') }
        return
      case 'redirect':
        // An auth answer whose redirect is refused: nothing to show as done.
        if (!follow(outcome.href, outcome.message)) {
          alert.value = { color: 'error', title: t('ui.state.error') }
        }
        return
      case 'saved': {
        // Errors of an earlier attempt no longer apply to the saved values.
        errors.value = {}
        if (outcome.updatedAt) {
          updatedAt.value = outcome.updatedAt
        }
        const saved = outcome.message ?? t('ui.state.saved')
        // The answer's own redirect, else spec §4 `page.redirectAfterSave`:
        // where the form page goes after a save. (Every form this composable
        // serves is rendered as an Inertia page for now.)
        const next = outcome.redirect ?? schema.value.page?.redirectAfterSave
        if (!next) {
          toast.add({ title: saved, color: 'success' })
          return
        }
        if (!follow(next, saved)) {
          // The values were saved; only the navigation is skipped. Say so,
          // and keep it on the form (a warning, not the error alert), so the
          // user does not submit again and create a duplicate.
          toast.add({ title: saved, color: 'success' })
          alert.value = { color: 'warning', title: t('ui.state.saved') }
        }
        return
      }
      case 'failed':
        // A failed login (401, 429, ...), a 5xx, or a 2xx that is not a save
        // answer (an HTML login page from a proxy): an error, nothing saved.
        alert.value = { color: 'error', title: t('ui.state.error'), description: outcome.message }
    }
  }

  function submit(): void {
    // `can.save: false`: inputs are readonly, but Enter still submits a form.
    if (processing.value || schema.value.can?.save === false) {
      return
    }
    const form = schema.value
    // The values (passwords included) go only to a same-origin app path,
    // never to `//host` or `/\host`. Check the URL actually sent, after the
    // model key is appended: `endpoint: "/"` plus key `evil.example` is
    // `//evil.example`.
    const { method, url } = saveTarget(form)
    if (safeEndpoint(form.endpoint) === undefined || safeEndpoint(url) === undefined) {
      clearSensitive()
      alert.value = { color: 'error', title: t('ui.state.error') }
      return
    }
    alert.value = undefined
    router.visit(url, {
      method,
      data: saveRequest(form, values, updatedAt.value) as never,
      preserveScroll: true,
      // Keep component state only when the answer carries validation errors
      // (the user fixes the typed values). A successful save that redirects
      // (303 -> GET) mounts the next page fresh, even with the same component.
      preserveState: 'errors',
      onStart: () => {
        processing.value = true
      },
      onFinish: () => {
        processing.value = false
      },
      // Interrupted by another sync visit or `router.cancelAll()`: Inertia
      // then skips every outcome callback. The save may or may not have
      // reached the server; the typed passwords do not stay either way.
      onCancel: () => {
        processing.value = false
        clearSensitive()
      },
      onSuccess: () => {
        errors.value = {}
        clearSensitive()
      },
      onError: (bag) => {
        // Owner decision: typed values survive a validation failure, passwords do not.
        clearSensitive()
        errors.value = normalizeErrors(bag)
      },
      // No answer at all (offline, DNS, CORS, aborted by the network): the
      // values may or may not have reached the server.
      onNetworkError: () => {
        processing.value = false
        clearSensitive()
        alert.value = { color: 'error', title: t('ui.state.error'), description: t('ui.action.retry') }
        return false
      },
      // Auth and form endpoints may answer plain JSON (422 body, auth redirect,
      // saveResponse) instead of an Inertia page.
      onHttpException: (response) => {
        processing.value = false
        clearSensitive()
        // An Inertia error page (XitekitError 403/500, ...): let Inertia render it.
        if (response.headers['x-inertia'] !== undefined) {
          return true
        }
        // 419: the CSRF token expired. Reload the page props (keeping the typed
        // values, passwords excepted) so the next submit carries a fresh token.
        if (response.status === 419) {
          alert.value = { color: 'warning', title: t('ui.state.error'), description: t('ui.action.retry') }
          router.reload()
          return false
        }
        apply(interpretSaveResponse(response.status, parseBody(response.data), schema.value))
        return false
      },
    })
  }

  return { values, errors, processing, alert, update, submit, apply }
}

function parseBody(data: unknown): unknown {
  if (typeof data !== 'string') {
    return data
  }
  try {
    return JSON.parse(data)
  } catch {
    return data
  }
}
