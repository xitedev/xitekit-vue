import { useToast } from '@nuxt/ui/composables/useToast'
import { useXitekit, useXitekitI18n } from '../context'
import type { JsonAnswer } from '../http'
import { normalizeErrors } from '../spec'

function plainMessage(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return undefined
  }
  const message = (body as Record<string, unknown>).message
  return typeof message === 'string' && message.length <= 4000 && message.trim() !== '' ? message : undefined
}

/** The 422 messages of an answer (`validation-error`), flat. */
export function answerMessages(answer: JsonAnswer): string[] {
  return answer.status === 422 && answer.json ? Object.values(normalizeErrors(answer.body)).flat().filter((message) => message !== '') : []
}

/**
 * Error toasts for the plain-JSON table calls (selection, bulk runs,
 * reorder, reveal). Every server text is shown as escaped toast text.
 *
 * 401/419 also call `onSessionExpired`; 403, 404 and 409 have their own
 * titles; a 422 shows its messages; a 429 its `{message}` (D26), never
 * following anything; any other answer, a network error or a broken body
 * the generic error.
 */
export function useCallFeedback() {
  const { t } = useXitekitI18n()
  const { options } = useXitekit()
  const toast = useToast()

  function fail(title: string, messages: readonly string[] = []): void {
    const description = messages.filter((message) => message !== '').slice(0, 3).join(' ')
    toast.add({ title, description: description === '' ? undefined : description, color: 'error', icon: 'i-lucide-triangle-alert' })
  }

  function failGeneric(): void {
    fail(t('ui.state.error'))
  }

  function failAnswer(answer: JsonAnswer | 'network'): void {
    if (answer === 'network') {
      fail(t('ui.state.error'))
      return
    }
    switch (answer.status) {
      case 401:
      case 419:
        fail(t('ui.state.error'))
        options.onSessionExpired(answer.status)
        return
      case 403:
        fail(t('ui.state.forbidden'))
        return
      case 404:
        fail(t('ui.state.not_found'))
        return
      case 409:
        fail(t('ui.state.conflict'))
        return
      case 422:
        fail(t('ui.state.error'), answerMessages(answer))
        return
      case 429: {
        const message = plainMessage(answer.body)
        fail(t('ui.state.error'), message === undefined ? [] : [message])
        return
      }
      default:
        fail(t('ui.state.error'))
    }
  }

  function notify(title: string, color: 'success' | 'warning' | 'info', description?: string): void {
    toast.add({ title, description, color, icon: color === 'success' ? 'i-lucide-circle-check' : 'i-lucide-info' })
  }

  return { fail, failGeneric, failAnswer, notify }
}
