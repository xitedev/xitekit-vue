import { describe, expect, it, vi } from 'vitest'
import { notificationsChannel, stopRealtime, subscribeRealtime } from '../src/realtime.ts'
import { createXitekit } from '../src/index.ts'

describe('realtime client (D82)', () => {
  it('leaves every channel on stopRealtime (sign-out), once each', () => {
    const left = vi.fn()
    const client = { subscribe: vi.fn(() => left) }
    const stop = subscribeRealtime(client, 'xk.run.a', 'xk.run.progress', () => undefined)!
    subscribeRealtime(client, 'xk.run.b', 'xk.run.progress', () => undefined)
    stopRealtime()
    expect(left).toHaveBeenCalledTimes(2)
    stop()
    expect(left).toHaveBeenCalledTimes(2)
  })

  it('treats a throwing client as a refused subscription and no client as polling only', () => {
    const onError = vi.fn()
    expect(subscribeRealtime({ subscribe: () => { throw new Error('auth') } }, 'c', 'e', () => undefined, onError)).toBeUndefined()
    expect(onError).toHaveBeenCalled()
    expect(subscribeRealtime(undefined, 'c', 'e', () => undefined)).toBeUndefined()
  })

  it('reads the notifications channel only with its private- prefix', () => {
    expect(notificationsChannel('private-xk.notifications.42')).toBe('xk.notifications.42')
    expect(notificationsChannel('xk.notifications.42')).toBeUndefined()
    expect(notificationsChannel('private-a b')).toBeUndefined()
    expect(notificationsChannel(5)).toBeUndefined()
    // D137: never a run channel (D82 item 2), whatever its id.
    expect(notificationsChannel('private-xk.run.0f8a2c')).toBeUndefined()
    expect(notificationsChannel('private-xk.run.')).toBeUndefined()
    expect(notificationsChannel('private-xk.runs.42')).toBe('xk.runs.42')
  })

  it('refuses a realtime option without subscribe at start-up', () => {
    expect(() => createXitekit({ realtime: {} as never })).toThrow(/subscribe/)
  })
})
