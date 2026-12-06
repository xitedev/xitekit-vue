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
