import { TOAST_ICONS } from '../icons/defaults'
import { router, usePage } from '@inertiajs/vue3'
import { useToast } from '@nuxt/ui/composables/useToast'
import { computed, shallowRef } from 'vue'
import { useXitekit, useXitekitI18n } from '../context'
import { claimToast, toNuxtToast } from '../layouts/toasts'
import { carryToasts } from '../layouts/actor'
import { isSafeKey, safeLocalHref } from '../security/href'
import { postJson } from '../http'
import { normalizeErrors, type Toast } from '../spec'
import { useCallFeedback } from './callFeedback'
import { useCommandLock } from './commandLock'
import { readButtonResponse, type ActionCommand, type LinkCommand, type ModalCommand, type RowCommand } from './commands'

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
  if (item.kind === 'link') {
    return `link:${item.command.key}:${item.href}`
  }
  if (item.kind === 'modal') {
    return item.rowKey === undefined ? `modal:${item.command.key}` : `modal:${typeof item.rowKey}:${String(item.rowKey)}:${item.command.key}`
  }
  return item.rowKey === undefined ? `global:${item.command.key}` : `${typeof item.rowKey}:${String(item.rowKey)}:${item.command.key}`
}

/**
 * How a table's actions travel (D40): `inertia` for a page table (an
 * Inertia visit answered with a 303 back to the page), `json` for a
 * dashboard widget table (a plain-JSON call answered with
 * `buttonResponse`, so an action never leaves the dashboard).
 */
export type CommandTransport = 'inertia' | 'json'

interface TableCommandsOptions {
  transport?: CommandTransport
  /** After a successful action: a lazy widget reloads its rows, an embedded one the page. */
  onDone?: () => void
}

/**
 * Runs row and global `action` commands for one table (D39, D40): the
 * confirmation first (when the command has `confirm`, `confirm: ""`
 * included; cancelling sends nothing), then the call to the checked
 * `buttons/{key}` target with `{rowKey}` (a row action) or `{}` (a global
 * action).
 *
 * - `inertia` (a page table): an Inertia visit `router.post(target, body,
 *   {preserveScroll: true})`, the body carrying `return`, the current page
 *   URL (a `localHref` only), so the 303 lands on the table as the user sees
 *   it. The canonical answer is a 303 back to the table with a flash toast
 *   in `xk.notify`; a refusal the user must read (422, 409, 429) is a 303
 *   with the message in `props.errors` under the command key, which the
 *   table's error area shows (D33, D40).
 * - `json` (a dashboard widget table): a plain-JSON `POST` (`X-Xitekit: 1`)
 *   without `return`; a 2xx is a `buttonResponse` (or no content, `{}`):
 *   its toasts are shown, its `redirect` followed when it is a `localHref`,
 *   otherwise `onDone` refreshes the widget. 401/419, 403, 404, 409, 422 and
 *   429 (`{message}`, D50) are error toasts; nothing is retried.
 *
 * One action runs at a time in the whole app
 * (`commandLock.ts`): while it is on its way every command of every table is
 * disabled, so a second click, in this table or another widget, can neither
 * send it twice nor cancel it.
 *
 * Modal commands (D59) open their dialog (`opened`), after the
 * confirmation when they have one; the table's commands stay disabled
 * until it closes.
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
export function useTableCommands(settings: TableCommandsOptions = {}) {
  const { t } = useXitekitI18n()
  const { options } = useXitekit()
  const toast = useToast()
  const feedback = useCallFeedback()
  const page = usePage()
  const transport = settings.transport ?? 'inertia'
  const onDone = settings.onDone

  const owner = Symbol('table-commands')
  const lock = useCommandLock()
  /** `commandId` of this table's action on its way, if any. */
  const running = computed(() => (lock.current.value?.owner === owner ? lock.current.value.id : undefined))
  /** An action of any table is on its way: every command is disabled. */
  const locked = computed(() => lock.current.value !== undefined)
  /** The command waiting for its confirmation, if any. */
  const confirming = shallowRef<RowCommand>()
  /** The modal command whose dialog is open, if any (D59). */
  const opened = shallowRef<ModalCommand>()

  function fail(title: string, messages: string[] = []): void {
    const description = messages.filter((message) => message !== '').slice(0, 3).join(' ')
    toast.add({ title, description: description === '' ? undefined : description, color: 'error', icon: TOAST_ICONS.error })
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
    const shown = showNotify(answer.notify)
    const redirect = safeLocalHref(answer.redirect)
    if (redirect !== undefined) {
      // The toasts announce the redirect, which may land on another actor's page (impersonation).
      router.visit(redirect, carryToasts(shown))
    } else {
      // No redirect, or one the renderer refuses: stay and reload the rows.
      router.reload()
    }
    onDone?.()
  }

  /** Shows the answer's toasts; returns what Nuxt UI added (a redirect may carry them, `carryToasts`). */
  function showNotify(list: readonly unknown[]): ReturnType<typeof toast.add>[] {
    const added: ReturnType<typeof toast.add>[] = []
    for (const item of list) {
      if (isToast(item) && claimToast(item.id)) {
        added.push(toast.add(toNuxtToast(item)))
      }
    }
    return added
  }

  /** A widget action: a plain-JSON call answered with `buttonResponse` (D40). */
  async function sendJson(target: string, body: Record<string, unknown>, claim: { owner: symbol; id: string }): Promise<void> {
    try {
      const answer = await postJson(target, body, { prompt: true })
      if (answer === 'network' || answer.status < 200 || answer.status >= 300) {
        feedback.failAnswer(answer)
        return
      }
      // No content (204, or an empty 2xx) is `{}`; a body that is not JSON (an HTML page) is an error.
      const response = answer.empty === true ? { notify: [] } : answer.json ? readButtonResponse(answer.body) : undefined
      if (!response) {
        fail(t('ui.state.error'))
        return
      }
      const shown = showNotify(response.notify)
      const redirect = safeLocalHref(response.redirect)
      if (redirect !== undefined) {
        router.visit(redirect, carryToasts(shown))
        return
      }
      onDone?.()
    } finally {
      if (lock.current.value === claim) {
        lock.current.value = undefined
      }
    }
  }

  function send(item: ActionCommand): void {
    if (locked.value) {
      return
    }
    // Checked again right before the request: only a localHref and a spec key go out.
    const target = safeLocalHref(item.target)
    if (target === undefined || (item.rowKey !== undefined && !isSafeKey(item.rowKey))) {
      fail(t('ui.state.error'))
      return
    }
    const body: Record<string, unknown> = item.rowKey === undefined ? {} : { rowKey: item.rowKey }
    const id = commandId(item)
    const claim = { owner, id }
    lock.current.value = claim
    if (transport === 'json') {
      void sendJson(target, body, claim)
      return
    }
    // D40: the 303 lands on the page as the user sees it (filters, sort, page).
    const back = safeLocalHref(page.url)
    if (back !== undefined) {
      body.return = back
    }
    router.post(
      target,
      body as never,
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
        onError: () => {
          // A refusal the user must read: the 303 back carries it in
          // `props.errors` under the command key, and the table's error area
          // shows it (D40). The toast only says the action did not run.
          fail(t('ui.state.error'))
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
    if (locked.value || confirming.value !== undefined || opened.value !== undefined) {
      return
    }
    if (item.command.confirm !== undefined) {
      confirming.value = item
      return
    }
    if (item.kind === 'action') {
      send(item)
    } else if (item.kind === 'modal') {
      opened.value = item
    }
  }

  /** The dialog's confirm button: sends the action, or follows the link, that was waiting. */
  function confirm(): void {
    const item = confirming.value
    confirming.value = undefined
    if (item?.kind === 'action') {
      send(item)
    } else if (item?.kind === 'modal') {
      opened.value = item
    } else if (item) {
      navigate(item)
    }
  }

  /** The modal command's dialog closed (saved or not). */
  function closeModal(): void {
    opened.value = undefined
  }

  /** A link opened from outside its button (the command palette): the confirmation first when asked. */
  function follow(item: RowCommand): void {
    if (item.kind === 'link' && item.command.confirm === undefined) {
      navigate(item)
    } else {
      activate(item)
    }
  }

  /** The dialog was closed without confirming: nothing is sent. */
  function cancel(): void {
    confirming.value = undefined
  }

  return { running, locked, confirming, opened, activate, follow, confirm, cancel, closeModal }
}
