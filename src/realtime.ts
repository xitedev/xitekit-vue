/**
 * Realtime channels (D82) through a client the host gives
 * (`createXitekit({ realtime })`): a Pusher-protocol private channel
 * (Laravel Reverb, Soketi, Pusher) authorized by the backend with the
 * session. Without a client the renderer only polls. Payloads are signals:
 * HTTP stays the authority for every result.
 */
export interface RealtimeClient {
  /**
   * Subscribes to the private channel `channel` (the name without the
   * `private-` prefix, as Laravel Echo's `private()` takes it) and listens
   * for `event`, named exactly as broadcast (Echo: listen on `.${event}`).
   * `onError` is called when the subscription is refused. Returns the
   * function that leaves the channel.
   */
  subscribe(channel: string, event: string, listener: (payload: unknown) => void, onError?: () => void): () => void
}

const active = new Set<() => void>()

/** Subscribes through `client`; a throwing client counts as a refused subscription. Leaving twice is harmless. */
export function subscribeRealtime(client: RealtimeClient | undefined, channel: string, event: string, listener: (payload: unknown) => void, onError?: () => void): (() => void) | undefined {
  if (client === undefined) {
    return undefined
  }
  let leave: (() => void) | undefined
  try {
    leave = client.subscribe(channel, event, listener, onError)
  } catch {
    onError?.()
    return undefined
  }
  if (typeof leave !== 'function') {
    return undefined
  }
  let left = false
  const stop = (): void => {
    if (left) {
      return
    }
    left = true
    active.delete(stop)
    try {
      leave!()
    } catch {
      // The client is gone already.
    }
  }
  active.add(stop)
  return stop
}

/** Leaves every channel (sign-out). */
export function stopRealtime(): void {
  for (const stop of [...active]) {
    stop()
  }
}

const NOTIFICATIONS_CHANNEL = /^private-([a-z0-9_.-]{1,200})$/

/**
 * `notifications.settings.channel` without its `private-` prefix; `undefined`
 * for a name without it, or longer than 200 characters, or one in the run
 * namespace (`private-xk.run.`). The schema allows any private name; the
 * run namespace is refused as a renderer hardening, because D82 item 2
 * reserves it for run progress, whose events are not the inbox's.
 */
export function notificationsChannel(value: unknown): string | undefined {
  const name = typeof value === 'string' ? NOTIFICATIONS_CHANNEL.exec(value)?.[1] : undefined
  return name === undefined || name.startsWith('xk.run.') ? undefined : name
}
