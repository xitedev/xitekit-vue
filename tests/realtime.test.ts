import { describe, expect, it, vi } from 'vitest'
import { notificationsChannel, stopRealtime, subscribeRealtime } from '../src/realtime.ts'
import { createXitekit } from '../src/index.ts'
import { fixtureDir } from './helpers/fixtures.ts'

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
    // D137 amendment: never a run channel (D82 item 2) or an encrypted one; upper case never passes the name class.
    expect(notificationsChannel('private-xk.run.0f8a2c')).toBeUndefined()
    expect(notificationsChannel('private-xk.run.')).toBeUndefined()
    expect(notificationsChannel('private-encrypted-xk.notifications.1')).toBeUndefined()
    expect(notificationsChannel('private-encrypted-xk.run.7')).toBeUndefined()
    expect(notificationsChannel('private-encrypted-')).toBeUndefined()
    expect(notificationsChannel('private-XK.run.7')).toBeUndefined()
    expect(notificationsChannel('private-xk.runs.42')).toBe('xk.runs.42')
    expect(notificationsChannel('private-xk.run')).toBe('xk.run')
    expect(notificationsChannel('private-encrypted')).toBe('encrypted')
    expect(notificationsChannel('private-xk.encrypted-1')).toBe('xk.encrypted-1')
  })

  it('subscribes to no channel of an invalid settings fixture and to every valid one', () => {
    const invalid = fixtureDir<{ channel?: unknown }>('notifications/defs/settings/invalid').filter(([, settings]) => settings.channel !== undefined)
    expect(invalid.map(([path]) => path.split('/').at(-1))).toEqual(expect.arrayContaining(['encrypted-channel.json', 'run-namespace-channel.json']))
    for (const [path, settings] of invalid) {
      expect(notificationsChannel(settings.channel), path).toBeUndefined()
    }
    for (const [path, settings] of fixtureDir<{ channel?: unknown }>('notifications/defs/settings/valid')) {
      if (settings.channel !== undefined) {
        expect(notificationsChannel(settings.channel), path).toBeDefined()
      }
    }
  })

  it('refuses a realtime option without subscribe at start-up', () => {
    expect(() => createXitekit({ realtime: {} as never })).toThrow(/subscribe/)
  })
})
