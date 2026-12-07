/** The dictionary key of an HTTP error page's message. */
export function statusMessageKey(status: number): string {
  if (status === 404) {
    return 'ui.state.not_found'
  }
  if (status === 403) {
    return 'ui.state.forbidden'
  }
  if (status === 409) {
    return 'ui.state.conflict'
  }
  return 'ui.state.error'
}
