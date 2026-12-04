import { router } from '@inertiajs/vue3'
import { useToast } from '@nuxt/ui/composables/useToast'
import { reactive, ref, watch, type Ref } from 'vue'
import { useXitekitI18n } from '../context'
import { safeRedirect } from '../security/href'
import { normalizeErrors, type Form, type NormalizedErrors } from '../spec'
import { initialValues, interpretSaveResponse, saveRequest, saveTarget, type SaveOutcome } from './model'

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
 * - save sends `{values, updatedAt?, locked?}` with `router.visit`.
 */
export function useSchemaForm(schema: Ref<Form>, inertiaErrors: Ref<Record<string, string | string[]> | undefined>) {
  const { t } = useXitekitI18n()
  const toast = useToast()
  const values = reactive<Record<string, unknown>>(initialValues(schema.value))
  const errors = ref<NormalizedErrors>(normalizeErrors(inertiaErrors.value))
  const processing = ref(false)
  const alert = ref<FormAlert>()

  watch(inertiaErrors, (next) => {
    errors.value = normalizeErrors(next)
  })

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
   * (`safeRedirect`); anything else is not followed and shows an error alert.
   */
  function follow(href: string, message?: string): void {
    const target = safeRedirect(href)
    if (target === undefined) {
      alert.value = { color: 'error', title: t('ui.state.error') }
      return
    }
    if (message) {
      toast.add({ title: message, color: 'success' })
    }
    router.visit(target)
  }

  function apply(outcome: SaveOutcome): void {
    switch (outcome.type) {
      case 'invalid':
        errors.value = outcome.errors
        alert.value = outcome.message ? { color: 'error', title: outcome.message } : undefined
        return
      case 'conflict':
        alert.value = { color: 'warning', title: outcome.message ?? t('ui.state.conflict') }
        return
      case 'redirect':
        follow(outcome.href, outcome.message)
        return
      case 'saved':
        toast.add({ title: outcome.message ?? t('ui.state.saved'), color: 'success' })
        return
      case 'failed':
        alert.value = { color: 'error', title: t('ui.state.error'), description: outcome.message }
    }
  }

  function submit(): void {
    if (processing.value) {
      return
    }
    const form = schema.value
    const { method, url } = saveTarget(form)
    alert.value = undefined
    router.visit(url, {
      method,
      data: saveRequest(form, values) as never,
      preserveScroll: true,
      preserveState: true,
      onStart: () => {
        processing.value = true
      },
      onFinish: () => {
        processing.value = false
      },
      onSuccess: () => {
        errors.value = {}
      },
      onError: (bag) => {
        errors.value = normalizeErrors(bag)
      },
      // Auth and form endpoints may answer plain JSON (422 body, auth redirect,
      // saveResponse) instead of an Inertia page.
      onHttpException: (response) => {
        processing.value = false
        apply(interpretSaveResponse(response.status, parseBody(response.data)))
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
