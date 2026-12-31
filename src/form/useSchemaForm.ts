import { TOAST_ICONS } from '../icons/defaults'
import { router } from '@inertiajs/vue3'
import { useToast } from '@nuxt/ui/composables/useToast'
import { computed, inject, nextTick, onScopeDispose, provide, reactive, ref, shallowRef, watch, type Ref } from 'vue'
import { XITEKIT_KEY, useXitekitI18n } from '../context'
import { isAuthPreset } from '../spec'
import { safeRedirect } from '../security/href'
import { postJson, readRetryAfter, retryNotBefore, throttleMessage } from '../http'
import { normalizeErrors, schemaIdentity, type Field, type Form, type NormalizedErrors } from '../spec'
import { useCallFeedback } from '../table/callFeedback'
import { FORM_UPLOADS, fileItems, fileValue, isFileField } from './upload'
import { useFormChild } from './child'
import { passVisit, registerLeaveGuard } from './leaveGuard'
import { carryToasts } from '../layouts/actor'
import { parentHeaders } from './modal'
import { confirmationName, editableSnapshot, fieldLabel, hasConfirmation, initialValues, interpretSaveResponse, saveRequest, saveTarget, sensitiveNames, isFieldlessErrorKey, isLockVersion, formProblem, type SaveLock, type SaveOutcome } from './model'
import { resolveField } from '../registry'
import { FORM_RECORD_CALLS, hasDependents, type RecordCalls, hasUnsendableKey, patchedFields, readResolveResponse, resolveRequest, resolveTarget } from './resolve'
import { FORM_GENERATE, canGenerate, generateRequest, generateTarget, readGenerated } from './generate'
import { fieldRules, ruleFailure, ruleFields, type RuleFailure } from './rules'
import { isFieldKey, readValidateAnswer, validateRequest, validateTarget, validatesLive } from './validate'

export interface FormAlert {
  color: 'error' | 'warning'
  title: string
  description?: string
  /** A modal form's 409 (D59 §5): the dialog offers to load the form again. */
  reload?: boolean
}

/**
 * State and save flow of one form schema:
 * - values start from `schema.values` (plus empty confirmation values);
 * - errors come from the Inertia `errors` prop, or from a 422 body
 *   (`validation-error.schema.json`) when the endpoint answers with JSON;
 * - save sends `{values, updatedAt?, version?, locked?}` with `router.visit`;
 * - values are re-initialised when the schema identity (kind, id, model key)
 *   changes;
 * - password values (and their confirmations) are cleared after every answer
 *   and every failure, on every form: success, validation failure (the other
 *   typed values are kept), 409, 419, any other 4xx/5xx, a 2xx that is not a
 *   save answer, a network error, a save cancelled by another visit, and a
 *   save URL the renderer refuses.
 * - dependent fields (§5): a change of a field that another field names in
 *   `dependsOn` is resolved, after 250 ms without another change of it, by
 *   `POST {endpoint}/resolve` `{values, changed}` (plain JSON). Calls run one
 *   at a time, in the order of the changes; each answer replaces the specs
 *   of the fields it names (`schema` below is the form with them) and
 *   patches the values. A failed call shows an error toast and changes
 *   nothing; an answer that would repeat an input name (D28) is dropped.
 *   Everything pending is dropped when the schema identity changes.
 * - live validation (opt-in, `createXitekit({ liveValidation: true })`):
 *   500 ms after the last change of a sent, non-secret field, `POST
 *   {endpoint}/validate` `{values, field}`; the answer replaces that field's
 *   errors only. An answer is dropped when the value changed meanwhile, a
 *   save is running, or the schema changed; any other answer (5xx,
 *   network) changes nothing, a 429 pauses live validation until
 *   `Retry-After`, and 401/419/403/404 stop it. An edit form sends its
 *   `model.key` (D70).
 */
export interface SchemaFormOptions {
  /**
   * A modal form (D59 §5): save with the JSON form protocol (`fetch`, never
   * an Inertia visit), and hand a successful save to the caller, which
   * closes the dialog and refreshes where the command was.
   */
  onSaved?: (outcome: Extract<SaveOutcome, { type: 'saved' }>) => void
  /** Names of fields kept in the values but not shown now (D76 toggle): their client rules never apply. */
  hidden?: () => readonly string[]
}

export function useSchemaForm(schema: Ref<Form>, inertiaErrors: Ref<Record<string, string | string[]> | undefined>, settings: SchemaFormOptions = {}) {
  const { t, translator } = useXitekitI18n()
  const toast = useToast()
  const feedback = useCallFeedback()
  const values = reactive<Record<string, unknown>>(initialValues(schema.value))
  /** Field specs from resolve answers, by name. */
  const patches = shallowRef<Record<string, Field>>({})
  /** The form as shown and saved: the schema with the resolved field specs. */
  const view = computed<Form>(() => {
    const fields = patchedFields(schema.value, patches.value)
    return fields === undefined ? schema.value : { ...schema.value, fields }
  })
  const resolving = ref(false)
  const queue: string[] = []
  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  /** Bumped when the schema identity changes: answers to older calls are dropped. */
  let generation = 0
  let controller: AbortController | undefined
  const errors = ref<NormalizedErrors>(normalizeErrors(inertiaErrors.value))
  const plugin = inject(XITEKIT_KEY, undefined)
  // D73: a child form sends its parent handle on every call to its own endpoints.
  const child = useFormChild()
  const live = plugin?.options.liveValidation === true
  type Check = { timer?: ReturnType<typeof setTimeout>; controller?: AbortController }
  const checks = new Map<string, Check>()
  let livePausedUntil = 0
  // 401/419 (session gone; the next save reports it) or 403/404 (record gone or forbidden, D70) on a check: no more checks for this record.
  let liveOff = false
  const recordCalls = reactive<RecordCalls>({ stopped: hasUnsendableKey(schema.value), gone: new Set(), load: 0 })
  provide(FORM_RECORD_CALLS, recordCalls)
  // D94 item 6: every load of the form lifts the stops: a new schema object
  // (new props), and for a page form every completed visit that delivers
  // `schema` (Inertia keeps an equal `schema` object, so a reload of the same
  // record shows up only here; a 303 back with errors fires `error`, not
  // `success`, so `finish` is used). Partial reloads of other props, polls and
  // prefetches lift nothing. A modal form loads again only as a new instance.
  function loaded(): void {
    recordCalls.stopped = hasUnsendableKey(schema.value)
    recordCalls.gone.clear()
    recordCalls.load += 1
    liveOff = false
  }
  watch(schema, loaded)
  if (settings.onSaved === undefined) {
    onScopeDispose(
      router.on('finish', (event) => {
        const visit = event.detail.visit
        const delivers = (visit.only.length === 0 || visit.only.includes('schema')) && !visit.except.includes('schema')
        if (visit.completed && !visit.prefetch && delivers) {
          loaded()
        }
      }),
    )
  }
  const processing = ref(false)
  /** Counts refused saves (422), so a wizard opens the first step with an error (D123). */
  const refusals = ref(0)
  const alert = ref<FormAlert>()
  // D73 item 9: the editable values as loaded, or as of the last save that kept the form open.
  const baseline = ref(editableSnapshot(view.value, values))
  // Lock tokens from the last JSON `saveResponse.model` (`updatedAt`, and the
  // D67 `version`): the next PUT must carry them, not the (older) ones of
  // `schema.model` the page came with.
  const lock = ref<SaveLock>({})
  // D67: the record has a `version`, and a save answer brought none: the
  // lock is unknown, so the next save waits for a reload of the form.
  const staleLock = ref(false)
  // File fields still uploading: a save now would miss their files.
  const busyUploads = reactive(new Set<symbol>())
  provide(FORM_UPLOADS, busyUploads)
  const uploading = computed(() => busyUploads.size > 0)
  // D69 item 9: a save may have consumed the upload tokens; until the
  // reload brings the new file values, a save would send them again.
  const staleFiles = ref(false)
  // D50: after a 429 the save waits for `Retry-After` (1 s without one); `wait` counts down the seconds.
  const retryAt = ref(0)
  const now = ref(Date.now())
  let ticker: ReturnType<typeof setInterval> | undefined
  const wait = computed(() => Math.max(0, Math.ceil((retryAt.value - now.value) / 1000)))

  function throttle(seconds: number | undefined): void {
    // A wrong header must not lock the form for good: at most an hour.
    retryAt.value = Date.now() + Math.min(seconds ?? 1, 3600) * 1000
    now.value = Date.now()
    clearInterval(ticker)
    ticker = setInterval(() => {
      now.value = Date.now()
      if (now.value >= retryAt.value) {
        clearInterval(ticker)
        ticker = undefined
      }
    }, 1000)
  }
  onScopeDispose(() => clearInterval(ticker))

  // New page props bring their own lock tokens.
  watch(
    () => `${schema.value.model?.updatedAt ?? ''}\n${schema.value.model?.version ?? ''}`,
    () => {
      lock.value = {}
      staleLock.value = false
      staleFiles.value = false
      retryAt.value = 0
      clearInterval(ticker)
      ticker = undefined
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
      dropResolves()
      patches.value = {}
      replaceValues(initialValues(schema.value))
      baseline.value = editableSnapshot(view.value, values)
      errors.value = normalizeErrors(inertiaErrors.value)
      alert.value = undefined
      lock.value = {}
      staleLock.value = false
      liveOff = false
    },
  )

  // D69 item 9: a save consumed the upload tokens, and the answer carries no
  // new value: a form that stays reloads its page props and starts its file
  // values over from them.
  function reloadUploads(): void {
    if (!schema.value.fields.some(isFileField)) {
      return
    }
    staleFiles.value = true
    let refreshed = false
    // The new props reach the component after the visit settles: take the
    // file values from the next schema, once.
    const stop = watch(schema, (next) => {
      stop()
      refreshed = true
      const fresh = initialValues(next)
      for (const field of next.fields) {
        if (isFileField(field)) {
          values[field.name] = fresh[field.name]
        }
      }
      staleFiles.value = false
    })
    router.reload({
      onFinish: () =>
        void nextTick(() => {
          if (!refreshed) {
            stop()
            alert.value = { color: 'error', title: t('ui.form.files_reload_failed') }
          }
        }),
    })
  }

  // A modal save whose answer was lost (D69 item 9): its tokens may be
  // consumed. Stored files stay; new uploads are dropped (the user uploads
  // them again).
  function dropUploads(): void {
    for (const field of view.value.fields) {
      if (isFileField(field) && field.name in values) {
        values[field.name] = fileValue(field, fileItems(values[field.name]).filter((item) => 'id' in item))
      }
    }
  }

  function hasFieldlessErrors(bag: NormalizedErrors): boolean {
    return Object.entries(bag).some(([key, list]) => list.length > 0 && isFieldlessErrorKey(view.value, key))
  }

  function replaceValues(next: Record<string, unknown>): void {
    for (const key of Object.keys(values)) {
      delete values[key]
    }
    Object.assign(values, next)
  }

  function dropChecks(): void {
    for (const check of checks.values()) {
      clearTimeout(check.timer)
      check.controller?.abort()
    }
    checks.clear()
  }
  onScopeDispose(dropChecks)

  function liveField(name: string): boolean {
    const form = view.value
    return live && !liveOff && validatesLive(form, form.fields.find((field) => field.name === name))
  }

  function scheduleCheck(name: string, delay = 500): void {
    if (!liveField(name)) {
      return
    }
    const check = checks.get(name) ?? {}
    clearTimeout(check.timer)
    check.controller?.abort()
    check.controller = undefined
    check.timer = setTimeout(() => void runCheck(name, check), delay)
    checks.set(name, check)
  }

  async function runCheck(name: string, check: Check): Promise<void> {
    check.timer = undefined
    // A resolve may still change the fields this one is checked against: check after it.
    if (resolving.value || timers.size > 0 || uploading.value) {
      scheduleCheck(name, 250)
      return
    }
    const form = view.value
    const target = validateTarget(form.endpoint)
    if (target === undefined || !liveField(name) || processing.value || staleFiles.value || Date.now() < livePausedUntil) {
      checks.delete(name)
      return
    }
    const sentIn = generation
    const sentPatches = patches.value
    const sent = JSON.stringify(values[name] ?? null)
    const current = new AbortController()
    check.controller = current
    try {
      const answer = await postJson(target, validateRequest(form, values, name), { signal: current.signal, headers: parentHeaders(child.parent) })
      if (current.signal.aborted || sentIn !== generation || answer === 'network') {
        return
      }
      if (answer.status === 429) {
        // D50: no new call before Retry-After. The message is not shown: a
        // background check is not something the user asked for, and a save
        // still reports its own 429.
        livePausedUntil = Date.now() + Math.min(answer.retryAfter ?? 1, 3600) * 1000
        return
      }
      // D70: a gone or forbidden record stops live validation for this form, with no field error;
      // an ended session goes to the session-expiry handling, like every plain-JSON call (D161).
      if (answer.status === 401 || answer.status === 419 || answer.status === 403 || answer.status === 404) {
        liveOff = true
        if (answer.status === 401 || answer.status === 419) {
          plugin?.options.onSessionExpired(answer.status)
        }
        return
      }
      if (processing.value || patches.value !== sentPatches || !liveField(name) || JSON.stringify(values[name] ?? null) !== sent) {
        return
      }
      const found = readValidateAnswer(answer, name)
      if (found === undefined) {
        return
      }
      const next = Object.fromEntries(Object.entries(errors.value).filter(([key]) => !isFieldKey(key, name)))
      errors.value = { ...next, ...found }
    } catch {
      // Aborted: a newer change, a save, a schema change or unmount.
    } finally {
      if (checks.get(name) === check && check.controller === current && check.timer === undefined) {
        checks.delete(name)
      }
    }
  }

  function dropResolves(): void {
    dropChecks()
    dropGenerates()
    generation += 1
    controller?.abort()
    controller = undefined
    for (const timer of timers.values()) {
      clearTimeout(timer)
    }
    timers.clear()
    queue.length = 0
    resolving.value = false
  }
  onScopeDispose(dropResolves)

  function scheduleResolve(name: string): void {
    clearTimeout(timers.get(name))
    timers.set(
      name,
      setTimeout(() => {
        timers.delete(name)
        if (!queue.includes(name)) {
          queue.push(name)
        }
        if (!resolving.value) {
          void drain()
        }
      }, 250),
    )
  }

  async function drain(): Promise<void> {
    const sentIn = generation
    resolving.value = true
    while (queue.length > 0 && sentIn === generation) {
      await resolve(queue.shift()!, sentIn)
    }
    if (sentIn === generation) {
      resolving.value = false
    }
  }

  async function resolve(changed: string, sentIn: number): Promise<void> {
    const form = view.value
    if (recordCalls.stopped) {
      return
    }
    const target = resolveTarget(form.endpoint)
    if (target === undefined) {
      feedback.failGeneric()
      return
    }
    const current = new AbortController()
    controller = current
    try {
      const body = resolveRequest(form, values, changed)
      const load = recordCalls.load
      const answer = await postJson(target, body, { signal: current.signal, headers: parentHeaders(child.parent) })
      if (sentIn !== generation) {
        return
      }
      if (answer !== 'network' && body.key !== undefined && load === recordCalls.load && (answer.status === 403 || answer.status === 404)) {
        recordCalls.stopped = true
      }
      if (answer === 'network' || answer.status < 200 || answer.status >= 300) {
        feedback.failAnswer(answer)
        return
      }
      const patch = answer.json ? readResolveResponse(answer.body) : undefined
      if (patch === undefined) {
        feedback.failGeneric()
        return
      }
      const known = new Set(schema.value.fields.map((field) => field.name))
      const next = { ...patches.value }
      for (const field of patch.fields) {
        if (known.has(field.name)) {
          next[field.name] = field
        }
      }
      const patched = patchedFields(schema.value, next)
      // D115 item 2: a patch that brings an unknown field type or discriminating enum is refused like a broken one.
      if (patched === undefined || (plugin !== undefined && formProblem({ ...schema.value, fields: patched }, (type) => resolveField(plugin.registry, type) !== undefined) !== undefined)) {
        feedback.failGeneric()
        return
      }
      patches.value = next
      const names = new Set(view.value.fields.map((field) => field.name))
      for (const [name, value] of Object.entries(patch.values)) {
        if (names.has(name)) {
          setValue(name, value)
        }
      }
    } catch {
      // Aborted: the schema changed or the form unmounted.
    }
  }

  function clearSensitive(): void {
    for (const name of sensitiveNames(view.value)) {
      if (name in values) {
        values[name] = ''
      }
    }
  }

  // ---- D81 generators ------------------------------------------------------
  const generating = shallowRef<ReadonlySet<string>>(new Set())
  const generateWait = shallowRef<Readonly<Record<string, number>>>({})
  const generateApplied = shallowRef<Readonly<Record<string, number>>>({})
  const generateControllers = new Map<string, AbortController>()
  function setGenerating(name: string, on: boolean): void {
    const next = new Set(generating.value)
    if (on) {
      next.add(name)
    } else {
      next.delete(name)
    }
    generating.value = next
  }
  function dropGenerates(): void {
    for (const current of generateControllers.values()) {
      current.abort()
    }
    generateControllers.clear()
    generating.value = new Set()
  }
  onScopeDispose(dropGenerates)

  async function generate(name: string): Promise<void> {
    const form = view.value
    const field = form.fields.find((entry) => entry.name === name)
    const now = Date.now()
    if (!canGenerate(form, field) || generating.value.has(name) || processing.value || (generateWait.value[name] ?? 0) > now) {
      return
    }
    const target = generateTarget(form.endpoint, name)
    if (target === undefined) {
      feedback.failGeneric()
      return
    }
    const before = JSON.stringify(values[name] ?? null)
    const sentIn = generation
    const current = new AbortController()
    generateControllers.set(name, current)
    setGenerating(name, true)
    try {
      const answer = await postJson(target, generateRequest(form, values), { signal: current.signal, headers: parentHeaders(child.parent), prompt: true })
      // Dropped after a schema change or when the user edited the field meanwhile.
      if (sentIn !== generation || JSON.stringify(values[name] ?? null) !== before) {
        return
      }
      if (answer !== 'network' && answer.status === 429) {
        // Capped like the save throttle: a broken Retry-After never locks the button for good.
        const until = Math.min(retryNotBefore(answer) ?? now, now + 3_600_000)
        generateWait.value = { ...generateWait.value, [name]: until }
        const message = throttleMessage(answer)
        toast.add({ title: t('ui.state.error'), description: message, color: 'error', icon: TOAST_ICONS.error })
        return
      }
      if (answer !== 'network' && (answer.status === 401 || answer.status === 419)) {
        feedback.failAnswer(answer)
        return
      }
      if (answer !== 'network' && answer.status === 422 && answer.json) {
        const outcome = interpretSaveResponse(422, answer.body)
        if (outcome.type === 'invalid') {
          errors.value = { ...errors.value, ...outcome.errors }
          return
        }
      }
      const value = answer !== 'network' && answer.status === 200 && answer.json ? readGenerated(answer.body, field) : undefined
      if (value === undefined) {
        feedback.failGeneric()
        return
      }
      update(name, value)
      if (hasConfirmation(field)) {
        setValue(confirmationName(name), value)
      }
      generateApplied.value = { ...generateApplied.value, [name]: (generateApplied.value[name] ?? 0) + 1 }
    } catch {
      // Aborted: a schema change or unmount.
    } finally {
      if (generateControllers.get(name) === current) {
        generateControllers.delete(name)
        setGenerating(name, false)
      }
    }
  }
  provide(FORM_GENERATE, { busy: generating, waitUntil: generateWait, applied: generateApplied, generate: (name: string) => void generate(name) })

  /** Messages the client rules put under a field (D84), so a passing check removes only its own. */
  const ruleMessages = new Map<string, string>()

  function ruleFailureOf(field: Field): RuleFailure | undefined {
    const rules = fieldRules(view.value, field)
    return rules.length === 0 ? undefined : ruleFailure(field, rules, values[field.name], fieldLabel(field, translator.value))
  }

  function showRule(name: string, failure: RuleFailure | undefined, bag: NormalizedErrors): NormalizedErrors {
    const own = ruleMessages.get(name)
    const current = bag[name]
    if (failure === undefined) {
      ruleMessages.delete(name)
      if (own !== undefined && current?.length === 1 && current[0] === own) {
        const rest = { ...bag }
        delete rest[name]
        return rest
      }
      return bag
    }
    // A server message for this field stays until the value changes.
    if (current !== undefined && current.length > 0 && current[0] !== own) {
      return bag
    }
    const message = t(failure.key, failure.params)
    ruleMessages.set(name, message)
    return { ...bag, [name]: [message] }
  }

  /** D84: the client rules of one field, on blur. */
  function blur(name: string): void {
    const field = ruleFields(view.value, settings.hidden?.() ?? []).find((entry) => entry.name === name)
    if (field !== undefined) {
      errors.value = showRule(name, ruleFailureOf(field), errors.value)
    }
  }

  /**
   * D123: a wizard step's check before moving on: the client rules of its
   * shown fields (D84), then the live `validate` call (D70) for those that
   * use it. True when this check found a problem; older messages on other
   * keys do not hold the user on the step.
   */
  async function checkStep(names: readonly string[]): Promise<boolean> {
    const step = new Set(names)
    let bag = errors.value
    let failed = false
    for (const field of ruleFields(view.value, settings.hidden?.() ?? []).filter((entry) => step.has(entry.name))) {
      const failure = ruleFailureOf(field)
      failed ||= failure !== undefined
      bag = showRule(field.name, failure, bag)
    }
    errors.value = bag
    if (!failed) {
      const liveNames = names.filter(liveField)
      await Promise.all(
        liveNames.map((name) => {
          const check = checks.get(name) ?? {}
          clearTimeout(check.timer)
          check.controller?.abort()
          checks.set(name, check)
          return runCheck(name, check)
        }),
      )
      failed = liveNames.some((name) => Object.keys(errors.value).some((key) => isFieldKey(key, name)))
    }
    if (failed) {
      focusFirstInvalid()
    }
    return failed
  }

  /** D84: the client rules of every shown field before a save; true when a `required` rule blocks it. */
  function rulesBlock(): boolean {
    let bag = errors.value
    let blocked = false
    for (const field of ruleFields(view.value, settings.hidden?.() ?? [])) {
      const failure = ruleFailureOf(field)
      blocked ||= failure?.blocks === true
      bag = showRule(field.name, failure, bag)
    }
    errors.value = bag
    return blocked
  }

  function setValue(name: string, value: unknown): void {
    values[name] = value
    ruleMessages.delete(name)
    const stale = Object.keys(errors.value).filter((key) => key === name || key.startsWith(`${name}.`))
    if (stale.length > 0) {
      const rest = { ...errors.value }
      for (const key of stale) {
        delete rest[key]
      }
      errors.value = rest
    }
  }

  function update(name: string, value: unknown): void {
    setValue(name, value)
    if (hasDependents(view.value.fields, name)) {
      scheduleResolve(name)
    }
    scheduleCheck(name)
  }

  /**
   * Follows a server redirect only when it is a spec `localHref`
   * (`safeRedirect`). Returns false (and does not navigate) otherwise.
   */
  function follow(href: string, message?: string): boolean {
    const target = safeRedirect(href)
    if (target === undefined) {
      return false
    }
    // The message announces the page it leads to, which may be another actor's (a sign-in).
    const announced = message ? [toast.add({ title: message, color: 'success', icon: TOAST_ICONS.success })] : []
    passVisit(() => router.visit(target, carryToasts(announced)))
    return true
  }

  // After a refused save, keyboard and screen reader users land on the first invalid field (docs/a11y.md).
  function focusFirstInvalid(): void {
    if (typeof document === 'undefined') {
      return
    }
    // Two ticks: a wizard first opens the step with the error (D123).
    void nextTick().then(nextTick).then(() => {
      const forms = document.querySelectorAll(`[data-xk-form="${CSS.escape(schema.value.id)}"]`)
      const form = forms[forms.length - 1]
      for (const field of form?.querySelectorAll<HTMLElement>('[aria-invalid="true"]') ?? []) {
        field.focus()
        if (document.activeElement === field) {
          return
        }
      }
    })
  }

  function apply(outcome: SaveOutcome): void {
    // Whatever the answer, a typed password does not outlive the attempt.
    clearSensitive()
    switch (outcome.type) {
      case 'invalid':
        errors.value = outcome.errors
        alert.value = outcome.message ? { color: 'error', title: outcome.message } : undefined
        refusals.value += 1
        focusFirstInvalid()
        // D66: a modal save refused under a key that is no field's (a stale
        // `locked` token) stays open and offers a reload, as for a 409.
        if (settings.onSaved !== undefined && hasFieldlessErrors(outcome.errors)) {
          alert.value = { color: 'error', title: outcome.message ?? t('ui.state.error'), reload: true }
        }
        return
      case 'conflict':
        alert.value = { color: 'warning', title: outcome.message ?? t('ui.state.conflict'), reload: settings.onSaved !== undefined || undefined }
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
        if (outcome.version !== undefined) {
          lock.value = { updatedAt: outcome.updatedAt, version: outcome.version }
        } else if (lock.value.version !== undefined || schema.value.model?.version !== undefined) {
          staleLock.value = true
        } else if (outcome.updatedAt) {
          lock.value = { updatedAt: outcome.updatedAt }
        }
        baseline.value = editableSnapshot(view.value, values)
        if (settings.onSaved) {
          settings.onSaved(outcome)
          return
        }
        const saved = outcome.message ?? t('ui.state.saved')
        // The answer's own redirect, else spec §4 `page.redirectAfterSave`:
        // where the form page goes after a save. (Every form this composable
        // serves is rendered as an Inertia page for now.)
        const next = outcome.redirect ?? schema.value.page?.redirectAfterSave
        if (!next) {
          toast.add({ title: saved, color: 'success', icon: TOAST_ICONS.success })
          reloadUploads()
          return
        }
        if (!follow(next, saved)) {
          // The values were saved; only the navigation is skipped. Say so,
          // and keep it on the form (a warning, not the error alert), so the
          // user does not submit again and create a duplicate.
          toast.add({ title: saved, color: 'success', icon: TOAST_ICONS.success })
          alert.value = { color: 'warning', title: t('ui.state.saved') }
          reloadUploads()
        }
        return
      }
      case 'failed':
        // A failed login (401, 429, ...), a 5xx, or a 2xx that is not a save
        // answer (an HTML login page from a proxy): an error, nothing saved.
        alert.value = { color: 'error', title: t('ui.state.error'), description: outcome.message }
    }
  }

  /** A modal form's save (D59 §5): plain JSON, answered with `saveResponse`, 422, 409 or 429; never a 303. */
  async function submitJson(method: 'post' | 'put', url: string): Promise<void> {
    processing.value = true
    try {
      const answer = await postJson(url, saveRequest(view.value, values, lock.value), { method: method === 'put' ? 'PUT' : 'POST', headers: parentHeaders(child.parent), prompt: true })
      if (answer === 'network') {
        clearSensitive()
        dropUploads()
        alert.value = { color: 'error', title: t('ui.state.error'), description: t('ui.action.retry') }
        return
      }
      if (answer.status === 401 || answer.status === 419) {
        clearSensitive()
        feedback.failAnswer(answer)
        return
      }
      if (answer.status === 429) {
        clearSensitive()
        throttle(answer.retryAfter)
        alert.value = { color: 'error', title: throttleMessage(answer) ?? t('ui.state.error') }
        return
      }
      apply(interpretSaveResponse(answer.status, answer.empty === true ? undefined : answer.body, view.value))
    } finally {
      processing.value = false
    }
  }

  function submit(): void {
    // `can.save: false`: inputs are readonly, but Enter still submits a form.
    if (processing.value || schema.value.can?.save === false || wait.value > 0) {
      return
    }
    const form = view.value
    // The values (passwords included) go only to a same-origin app path,
    // never to `//host` or `/\host`. `saveTarget` checks the endpoint and the
    // URL actually sent, after the model key is appended (D25): `endpoint: "/"`
    // plus key `evil.example` would be `//evil.example`.
    const { method, url } = saveTarget(form)
    // A check or a generated value sent before the save must not overwrite what the save answers.
    dropChecks()
    dropGenerates()
    const version = form.model?.version
    if (url === undefined || (version !== undefined && !isLockVersion(version))) {
      clearSensitive()
      alert.value = { color: 'error', title: t('ui.state.error') }
      return
    }
    if (staleLock.value) {
      alert.value = { color: 'warning', title: t('ui.state.conflict'), reload: settings.onSaved !== undefined || undefined }
      return
    }
    if (uploading.value) {
      alert.value = { color: 'warning', title: t('ui.form.uploading') }
      return
    }
    if (staleFiles.value) {
      alert.value = { color: 'warning', title: t('ui.form.files_stale') }
      return
    }
    if (rulesBlock()) {
      return
    }
    alert.value = undefined
    if (settings.onSaved) {
      void submitJson(method, url)
      return
    }
    passVisit(() => router.visit(url, {
      method,
      data: saveRequest(form, values, lock.value) as never,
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
        refusals.value += 1
        focusFirstInvalid()
      },
      // No answer at all (offline, DNS, CORS, aborted by the network): the
      // values may or may not have reached the server.
      onNetworkError: () => {
        processing.value = false
        clearSensitive()
        reloadUploads()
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
        if (response.status === 429) {
          const header = response.headers['retry-after']
          throttle(readRetryAfter(typeof header === 'string' ? header : null))
        }
        // 419: the CSRF token expired. Reload the page props (keeping the typed
        // values, passwords excepted) so the next submit carries a fresh token.
        if (response.status === 419) {
          alert.value = { color: 'warning', title: t('ui.state.error'), description: t('ui.action.retry') }
          router.reload()
          return false
        }
        // 401 outside the auth presets is an expired session (on a sign-in
        // form it is wrong credentials): hand it over, retry nothing.
        if (response.status === 401 && !isAuthPreset(view.value.preset) && plugin !== undefined) {
          alert.value = { color: 'warning', title: t('ui.state.error'), description: t('ui.action.retry') }
          plugin.options.onSessionExpired(401)
          return false
        }
        apply(interpretSaveResponse(response.status, parseBody(response.data), view.value))
        return false
      },
    }))
  }

  // D69 item 9: files saved but not yet reloaded count as unsaved too.
  const dirty = computed(() => uploading.value || staleFiles.value || editableSnapshot(view.value, values) !== baseline.value)

  // D73 items 10 and 11; a save on its way is not asked about until its answer.
  onScopeDispose(
    registerLeaveGuard({
      get page() {
        return settings.onSaved !== undefined ? undefined : !isAuthPreset(schema.value.preset) && schema.value.page?.confirmDirtyLeave !== false
      },
      get confirmClose() {
        return settings.onSaved !== undefined && schema.value.modal?.confirmDirtyClose === true
      },
      dirty: () => dirty.value && !processing.value,
    }),
  )

  return { schema: view, values, errors, processing, resolving, uploading, dirty, wait, alert, update, blur, submit, apply, clearSensitive, throttle, checkStep, refusals }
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
