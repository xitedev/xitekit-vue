import { interceptors } from '@inertiajs/core'
import { describe, expect, it } from 'vitest'
import { addAbsentErrors, interceptAbsentErrors, isPartialVisit } from '../src/table/absentErrors'

const partial = { only: ['data'], except: [], reset: [] }

describe('addAbsentErrors (D33)', () => {
  it('adds errors: {} to a partial answer of the current page without errors', () => {
    const data = { component: 'Xitekit/Page', props: { data: { rows: [] } } }
    expect(addAbsentErrors(partial, data, 'Xitekit/Page')).toBe(true)
    expect(data.props).toEqual({ data: { rows: [] }, errors: {} })
  })

  it.each([
    ['only', { only: ['data'] }],
    ['except', { except: ['schema'] }],
    ['reset', { reset: ['data'] }],
  ])('counts a visit with %s as partial', (_name, visit) => {
    expect(isPartialVisit(visit)).toBe(true)
  })

  it.each([
    ['empty lists', { only: [], except: [], reset: [] }],
    ['no lists', {}],
    ['not arrays', { only: 'data', except: { 0: 'x' }, reset: 1 }],
  ])('leaves a full visit alone (%s)', (_name, visit) => {
    const data = { component: 'Xitekit/Page', props: { data: {} } }
    expect(addAbsentErrors(visit, data, 'Xitekit/Page')).toBe(false)
    expect(data.props).not.toHaveProperty('errors')
  })

  it('keeps the bag the answer carries, even {} and even an equal one', () => {
    const bag = { 'filter.status': 'Status: invalid value.' }
    const data = { component: 'Xitekit/Page', props: { data: {}, errors: bag } }
    expect(addAbsentErrors(partial, data, 'Xitekit/Page')).toBe(false)
    expect(data.props.errors).toBe(bag)
    const empty = { component: 'Xitekit/Page', props: { errors: {} as Record<string, string> } }
    const own = empty.props.errors
    expect(addAbsentErrors(partial, empty, 'Xitekit/Page')).toBe(false)
    expect(empty.props.errors).toBe(own)
  })

  it('leaves an answer for another component alone (Inertia does not merge it)', () => {
    const data = { component: 'XitekitError', props: { status: 500 } }
    expect(addAbsentErrors(partial, data, 'Xitekit/Page')).toBe(false)
    expect(data.props).not.toHaveProperty('errors')
  })

  it.each([
    ['a string', '<html>'],
    ['null', null],
    ['an array', [{ component: 'Xitekit/Page', props: {} }]],
    ['props null', { component: 'Xitekit/Page', props: null }],
    ['props an array', { component: 'Xitekit/Page', props: [] }],
    ['props a string', { component: 'Xitekit/Page', props: 'data' }],
    ['no component', { props: { data: {} } }],
  ])('leaves a malformed answer alone (%s)', (_name, data) => {
    const before = JSON.stringify(data)
    expect(addAbsentErrors(partial, data, 'Xitekit/Page')).toBe(false)
    expect(JSON.stringify(data)).toBe(before)
  })

  it('looks at own keys only: an inherited errors is still absent', () => {
    const props = Object.create({ errors: { inherited: 'x' } }) as Record<string, unknown>
    const data = { component: 'Xitekit/Page', props }
    expect(addAbsentErrors(partial, data, 'Xitekit/Page')).toBe(true)
    expect(Object.prototype.hasOwnProperty.call(props, 'errors')).toBe(true)
    expect(props.errors).toEqual({})
  })
})

describe('interceptAbsentErrors', () => {
  it("runs as Inertia's visit response interceptor, returns the response and can be removed", async () => {
    let component: string | undefined = 'Xitekit/Page'
    const stop = interceptAbsentErrors(() => component)
    const visit = { ...partial } as unknown as Parameters<typeof interceptors.processResponse>[0]
    try {
      const response = { status: 200, headers: {}, data: { component: 'Xitekit/Page', props: { data: {} } } }
      const result = await interceptors.processResponse(visit, response as never)
      expect(result).toBe(response)
      expect(response.data.props).toEqual({ data: {}, errors: {} })
      // No page component known: nothing changes.
      component = undefined
      const unknown = { status: 200, headers: {}, data: { component: 'Xitekit/Page', props: { data: {} } } }
      await interceptors.processResponse(visit, unknown as never)
      expect(unknown.data.props).not.toHaveProperty('errors')
    } finally {
      stop()
    }
    component = 'Xitekit/Page'
    const after = { status: 200, headers: {}, data: { component: 'Xitekit/Page', props: { data: {} } } }
    await interceptors.processResponse(visit, after as never)
    expect(after.data.props).not.toHaveProperty('errors')
  })
})
