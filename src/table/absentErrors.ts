import { interceptors } from '@inertiajs/core'

/** The parts of Inertia's active visit this module reads. */
interface VisitLike {
  only?: unknown
  except?: unknown
  reset?: unknown
}

function nonEmptyList(value: unknown): boolean {
  return Array.isArray(value) && value.length > 0
}

/** A partial reload as Inertia counts one (`only`, `except` or `reset` given). */
export function isPartialVisit(visit: VisitLike): boolean {
  return nonEmptyList(visit.only) || nonEmptyList(visit.except) || nonEmptyList(visit.reset)
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * D33: an answer to a partial reload of the current page that leaves
 * `errors` out counts as `errors: {}`. Called with the raw answer, before
 * Inertia merges it into the current props: after the merge an absent bag
 * and a bag the server sent again (deep-equal to the one on the page) are
 * the same object (`mergeProps` keeps the old prop, `preserveEqualProps`
 * swaps an equal one for the old object), so only the raw answer tells them
 * apart. Changes the answer in place (Inertia keeps a reference to its
 * `props`) and only when all of these hold: the visit is partial, the answer
 * is a page object for `component`, and its `props` is an object without an
 * own `errors` key. Returns whether it added `{}`.
 */
export function addAbsentErrors(visit: VisitLike, data: unknown, component: string): boolean {
  if (!isPartialVisit(visit) || !isPlainObject(data) || data.component !== component) {
    return false
  }
  const props = data.props
  if (!isPlainObject(props) || Object.prototype.hasOwnProperty.call(props, 'errors')) {
    return false
  }
  props.errors = {}
  return true
}

/**
 * Registers `addAbsentErrors` as an Inertia visit response interceptor for
 * the page whose component `currentComponent` returns (read per answer).
 * Inertia runs these interceptors for every page answer it is about to set,
 * before merging partial props. Returns the function that removes it.
 */
export function interceptAbsentErrors(currentComponent: () => string | undefined): () => void {
  return interceptors.onVisitResponse((visit, response) => {
    const component = currentComponent()
    if (component !== undefined) {
      addAbsentErrors(visit, response.data, component)
    }
    return response
  })
}
