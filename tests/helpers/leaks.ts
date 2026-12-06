/**
 * Fails when `secret` sits anywhere the browser keeps beyond the current
 * view: the history entry (Inertia stores page props there), web storage,
 * the address bar or the title.
 */
export function keptAnywhere(secret: string): string[] {
  const places: [string, string][] = [
    ['history.state', JSON.stringify(window.history.state ?? null)],
    ['localStorage', JSON.stringify({ ...window.localStorage })],
    ['sessionStorage', JSON.stringify({ ...window.sessionStorage })],
    ['location', window.location.href],
    ['title', document.title],
  ]
  return places.filter(([, text]) => text.includes(secret)).map(([name]) => name)
}

/**
 * Records every console call from now on; `text()` is what was printed.
 * Restore with `vi.restoreAllMocks()`.
 */
export function recordConsole(spyOn: (object: Console, method: 'log' | 'info' | 'warn' | 'error' | 'debug') => { mock: { calls: unknown[][] } }): { text: () => string } {
  const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) => spyOn(console, method))
  return { text: () => spies.flatMap((spy) => spy.mock.calls.map((args) => args.map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg))).join(' '))).join('\n') }
}
