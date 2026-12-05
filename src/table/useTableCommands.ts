import { router } from '@inertiajs/vue3'
import { useToast } from '@nuxt/ui/composables/useToast'
import { computed, shallowRef } from 'vue'
import { useXitekit, useXitekitI18n } from '../context'
import { claimToast, toNuxtToast } from '../layouts/toasts'
import { isSafeKey, safeLocalHref } from '../security/href'
import { normalizeErrors, type Toast } from '../spec'
import { useCommandLock } from './commandLock'
import { readButtonResponse, type LinkCommand, type RowCommand } from './commands'

type ActionCommand = Extract<RowCommand, { kind: 'action' }>

const TOAST_TYPES = new Set(['success', 'info', 'warning', 'error'])

/** A flash toast of a JSON `buttonResponse` the renderer may show: id, message, type, optional timeout. */
function isToast(value: unknown): value is Toast {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }
  const toast = value as Record<string, unknown>
  return (
    typeof toast.id === 'string' &&
    toast.id !== '' &&
    typeof toast.message === 'string' &&
    typeof toast.type === 'string' &&
    TOAST_TYPES.has(toast.type) &&
    (toast.description === undefined || typeof toast.description === 'string') &&
    (toast.timeout === undefined || toast.timeout === null || (typeof toast.timeout === 'number' && toast.timeout >= 0))
  )
}

function parseBody(data: unknown): unknown {
  if (typeof data !== 'string') {
    return data
  }
  if (data === '') {
    return undefined
  }
  try {
    return JSON.parse(data)
  } catch {
    return undefined
  }
}

/** Identity of one command on one row (for the pending state and the dialog). */
export function commandId(item: RowCommand): string {
  return item.kind === 'action' ? `${typeof item.rowKey}:${String(item.rowKey)}:${item.command.key}` : `link:${item.command.key}:${item.href}`
}

/**
 * Runs row `action` commands for one table: the confirmation first (when the
 * command has `confirm`; cancelling sends nothing), then an Inertia visit
 * `router.post(target, {rowKey}, {preserveScroll: true})` to the checked
 * `buttons/{key}` target. The canonical answer is a 303 back to the table
 * with a flash toast in `xk.notify`; Inertia follows it and the page props
 * (rows included) reload. One action runs at a time in the whole app
 * (`commandLock.ts`): while it is on its way every command of every table is
 * disabled, so a second click, in this table or another widget, can neither
 * send it twice nor cancel it.
 *
 * Links with `confirm` (row or toolbar) also come here: the confirmation
 * first, then `router.visit(href)`, or `window.open(href, '_blank',
 * 'noopener,noreferrer')` for `target: "_blank"`; cancelling goes nowhere.
 * Links without `confirm` are plain links and never reach the runner.
 *
 * Failures never pretend success and keep the table usable: 403, 404, 409,
 * 422 (`props.errors` of a 303 back, or a plain 422 body), 5xx, a network
 * error, an Inertia error page (not rendered: the table stays) show an error
 * toast; 401/419 also call `onSessionExpired`. A backend that answers the
 * visit with plain JSON instead of a 303 is tolerated: an empty 2xx or a
 * spec `buttonResponse` shows its toasts and follows its `redirect` when it
 * is a `localHref` (else the page props reload); any other 2xx is an error.
 *
 * `onDone` runs after a successful action (a lazy widget reloads its rows).
 */
export function useTableCommands(onDone?: () => void) {
  const { t } = useXitekitI18n()
  const { options } = useXitekit()
  const toast = useToast()

  const owner = Symbol('table-commands')
  const lock = useCommandLock()
  /** `commandId` of this table's action on its way, if any. */
  const running = computed(() => (lock.current.value?.owner === owner ? lock.current.value.id : undefined))
  /** An action of any table is on its way: every command is disabled. */
  const locked = computed(() => lock.current.value !== undefined)
  /** The command waiting for its confirmation, if any. */
  const confirming = shallowRef<RowCommand>()

  function fail(title: string, messages: string[] = []): void {
    const description = messages.filter((message) => message !== '').slice(0, 3).join(' ')
    toast.add({ title, description: description === '' ? undefined : description, color: 'error', icon: 'i-lucide-triangle-alert' })
  }

  function failStatus(status: number, messages: string[] = []): void {
    switch (status) {
      case 403:
        fail(t('ui.state.forbidden'), messages)
        return
      case 404:
        fail(t('ui.state.not_found'), messages)
        return
      case 409:
        fail(t('ui.state.conflict'))
        return
      default:
        fail(t('ui.state.error'), messages)
    }
  }

  /** A plain-JSON 2xx answer to the visit (tolerated fallback). */
  function jsonAnswer(status: number, data: unknown): void {
    const body = parseBody(data)
    if (body === undefined && (status === 204 || data === '' || data === undefined)) {
      router.reload()
      onDone?.()
      return
    }
    const answer = readButtonResponse(body)
    if (!answer) {
      fail(t('ui.state.error'))
      return
    }
    for (const item of answer.notify) {
      if (isToast(item) && claimToast(item.id)) {
        toast.add(toNuxtToast(item))
      }
    }
    const redirect = safeLocalHref(answer.redirect)
    if (redirect !== undefined) {
      router.visit(redirect)
    } else {
      // No redirect, or one the renderer refuses: stay and reload the rows.
      router.reload()
    }
    onDone?.()
  }

  function send(item: ActionCommand): void {
    if (locked.value) {
      return
    }
    // Checked again right before the request: only a localHref and a spec key go out.
    const target = safeLocalHref(item.target)
    if (target === undefined || !isSafeKey(item.rowKey)) {
      fail(t('ui.state.error'))
      return
    }
    const id = commandId(item)
    const claim = { owner, id }
    lock.current.value = claim
    router.post(
      target,
      { rowKey: item.rowKey },
      {
        preserveScroll: true,
        onFinish: () => {
          // Also called when the visit is cancelled or interrupted.
          if (lock.current.value === claim) {
            lock.current.value = undefined
          }
        },
        onSuccess: () => {
          onDone?.()
        },
        onError: (errors) => {
          fail(t('ui.state.error'), Object.values(normalizeErrors(errors)).flat())
        },
        onNetworkError: () => {
          fail(t('ui.state.error'))
          return false
        },
        onHttpException: (response) => {
          const status = response.status
          if (status >= 200 && status < 300 && response.headers['x-inertia'] === undefined) {
            jsonAnswer(status, response.data)
            return false
          }
          if (status === 401 || status === 419) {
            fail(t('ui.state.error'))
            options.onSessionExpired(status)
            return false
          }
          // An Inertia error page (X-Inertia) is not rendered: the table stays usable.
          const body = response.headers['x-inertia'] === undefined ? parseBody(response.data) : undefined
          const messages = status === 422 ? Object.values(normalizeErrors(body)).flat() : []
          failStatus(status, messages)
          return false
        },
      },
    )
  }

  /** A confirmed link: its checked destination, an Inertia visit or a new tab. */
  function navigate(item: LinkCommand): void {
    if (locked.value) {
      return
    }
    // Checked again right before leaving: only a localHref is followed.
    const href = safeLocalHref(item.href)
    if (href === undefined) {
      fail(t('ui.state.error'))
      return
    }
    if (item.command.newTab) {
      window.open(href, '_blank', 'noopener,noreferrer')
      return
    }
    router.visit(href)
  }

  /**
   * A click on a row action or on a link with `confirm`: the confirmation
   * first when the command asks for it. A link without `confirm` is a plain
   * link and is ignored here.
   */
  function activate(item: RowCommand): void {
    if (locked.value || confirming.value !== undefined) {
      return
    }
    if (item.command.confirm !== undefined) {
      confirming.value = item
      return
    }
    if (item.kind === 'action') {
      send(item)
    }
  }

  /** The dialog's confirm button: sends the action, or follows the link, that was waiting. */
  function confirm(): void {
    const item = confirming.value
    confirming.value = undefined
    if (item?.kind === 'action') {
      send(item)
    } else if (item) {
      navigate(item)
    }
  }

  /** The dialog was closed without confirming: nothing is sent. */
  function cancel(): void {
    confirming.value = undefined
  }

  return { running, locked, confirming, activate, confirm, cancel }
}
