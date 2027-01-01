/**
 * Keeps a typed one-time code out of session-replay tools, as a shown secret
 * (D74) is: attributes and classes for the element that holds it.
 */
export const REPLAY_PRIVATE = {
  'data-private': '',
  'data-hj-suppress': '',
  'data-sentry-mask': '',
  'data-sentry-block': '',
  'data-dd-privacy': 'hidden',
  'data-clarity-mask': 'true',
  'data-openreplay-obscured': '',
} as const

export const REPLAY_PRIVATE_CLASS = 'ph-no-capture rr-block fs-exclude'
