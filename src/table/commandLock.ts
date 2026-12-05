import { inject, shallowRef, type InjectionKey, type ShallowRef } from 'vue'

/**
 * The one table action on its way in the whole app, shared by every table
 * (a page table and every dashboard widget). Inertia cancels a sync visit
 * when another starts, and the router is one per app: an action started in
 * one widget would otherwise be cut off by a command clicked in another,
 * and the first table would never hear its answer (no toast, no reload).
 * While `current` is set, every command of every table is disabled.
 *
 * `owner` tells the runners apart (two tables may share a command key and
 * a row key): only the owner shows the spinner and releases the lock.
 */
export interface CommandLock {
  readonly current: ShallowRef<{ owner: symbol; id: string } | undefined>
}

export const COMMAND_LOCK_KEY: InjectionKey<CommandLock> = Symbol('xitekit-command-lock')

export function createCommandLock(): CommandLock {
  return { current: shallowRef() }
}

/**
 * The app's lock (provided by `createXitekit().install`). Outside an app
 * that installed it, each caller gets its own lock: one table at a time,
 * as before.
 */
export function useCommandLock(): CommandLock {
  return inject(COMMAND_LOCK_KEY, undefined) ?? createCommandLock()
}
