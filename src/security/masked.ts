/**
 * Whether a `masked` flag marks its field, cell or stat as masked.
 *
 * The spec types `masked` as a boolean. A value it does not allow (`1`,
 * `"true"`, `null`, ...) fails closed: only `false` or an absent flag mean
 * "not masked", anything else is treated as masked, so a server that breaks
 * the contract cannot get an unmasked value shown, sent back or bound as an
 * attribute by sending a truthy non-boolean.
 */
export function isMasked(flag: unknown): boolean {
  return flag !== undefined && flag !== false
}
