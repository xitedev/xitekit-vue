import { onScopeDispose, ref } from 'vue'
import { useXitekitI18n } from '../context'
import { getFile, readRetryAfter, retryNotBefore, type JsonAnswer } from '../http'
import { normalizeErrors } from '../spec'
import { useCallFeedback } from './callFeedback'
import { EXPORT_MEDIA_TYPES, exportFileName, exportTarget, isExportMediaType, type ExportControl, type ExportFormat } from './tableExport'

/**
 * Downloads a table export (D245) with `fetch`: same-origin with
 * credentials, `X-Xitekit: 1`, no redirect followed, `cache: "no-store"`.
 * The URL is never opened as a plain link. A `200` of the requested media
 * type is saved under the name of its `Content-Disposition` (cleaned, the
 * extension forced to the format); every refusal is a toast: the `422`
 * messages (`too_many` and filter errors), the `429` `{message}`, `403`,
 * and the session hooks for `401`/`419`. One export at a time; after a
 * `429` the control stays off until `Retry-After` has passed (D50). A
 * download still on its way when the table goes away is aborted, so no
 * file is saved after a navigation or a sign-out.
 */
export function useTableExport(options: { endpoint: () => unknown; fallbackName: () => string; control: () => ExportControl | undefined }) {
  const { t } = useXitekitI18n()
  const feedback = useCallFeedback()
  /** The format being prepared, while a download is on its way. */
  const running = ref<ExportFormat>()
  /** A 429 answered: no export before `Retry-After` has passed. */
  const throttled = ref(false)
  let throttleTimer: ReturnType<typeof setTimeout> | undefined
  let controller: AbortController | undefined
  onScopeDispose(() => {
    controller?.abort()
    clearTimeout(throttleTimer)
  })

  async function readJson(response: Response): Promise<unknown> {
    try {
      return JSON.parse(await response.text()) as unknown
    } catch {
      return undefined
    }
  }

  function save(blob: Blob, name: string): void {
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = name
    link.rel = 'noopener'
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    link.remove()
    // Some browsers read the blob after the click returns: free it a little later.
    setTimeout(() => URL.revokeObjectURL(url), 30_000)
  }

  async function download(format: ExportFormat, pairs: readonly (readonly [string, string])[]): Promise<void> {
    const control = options.control()
    if (running.value !== undefined || throttled.value || control === undefined || !control.formats.includes(format)) {
      return
    }
    const target = exportTarget(options.endpoint(), format, pairs)
    if (target === undefined) {
      feedback.fail(t('ui.table.export.failed'))
      return
    }
    running.value = format
    controller = new AbortController()
    const signal = controller.signal
    try {
      let response: Response | 'network'
      try {
        response = await getFile(target, `${EXPORT_MEDIA_TYPES[format]}, application/json;q=0.5`, { signal, prompt: true })
      } catch {
        // Aborted: the table went away.
        return
      }
      if (response === 'network') {
        feedback.fail(t('ui.table.export.failed'))
        return
      }
      if (response.status === 200) {
        if (!isExportMediaType(response.headers.get('Content-Type'), format)) {
          void response.body?.cancel().catch(() => undefined)
          feedback.fail(t('ui.table.export.failed'))
          return
        }
        let blob: Blob
        try {
          blob = await response.blob()
        } catch {
          if (!signal.aborted) {
            feedback.fail(t('ui.table.export.failed'))
          }
          return
        }
        if (signal.aborted) {
          return
        }
        save(new Blob([blob], { type: EXPORT_MEDIA_TYPES[format] }), exportFileName(response.headers.get('Content-Disposition'), format, options.fallbackName()))
        return
      }
      if (response.status === 422) {
        const body = await readJson(response)
        const errors = normalizeErrors(body)
        feedback.fail(t('ui.table.export.failed'), Object.values(errors).flat())
        return
      }
      const answer: JsonAnswer = { status: response.status, body: response.status === 429 ? await readJson(response) : undefined, json: response.status === 429 }
      if (response.status === 429) {
        const retryAfter = readRetryAfter(response.headers.get('Retry-After'))
        if (retryAfter !== undefined) {
          answer.retryAfter = retryAfter
        }
        const until = retryNotBefore(answer)
        if (until !== undefined) {
          throttled.value = true
          clearTimeout(throttleTimer)
          throttleTimer = setTimeout(() => (throttled.value = false), Math.max(0, until - Date.now()))
        }
      }
      if ([401, 403, 419, 429].includes(response.status)) {
        feedback.failAnswer(answer)
        return
      }
      feedback.fail(t('ui.table.export.failed'))
    } finally {
      running.value = undefined
      controller = undefined
    }
  }

  return { running, throttled, download }
}
