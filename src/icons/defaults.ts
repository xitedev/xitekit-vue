import type { FormPreset } from '../spec'

/**
 * Icons the renderer adds where the server sends none: submit buttons by
 * form preset, commands by a well-known verb in the key, toasts by type. A
 * server `icon` always wins; the spec has no way to ask for "no icon", so a
 * command whose key matches always shows one. All are Lucide names from the
 * offline set (`src/icons/lucide.ts`).
 */

const PRESET_ICONS: Readonly<Record<FormPreset, string>> = {
  'auth.login': 'i-lucide-log-in',
  'auth.register': 'i-lucide-user-plus',
  'auth.forgot': 'i-lucide-mail',
  'auth.reset': 'i-lucide-key-round',
  'auth.twofactor': 'i-lucide-shield-check',
  'auth.otp': 'i-lucide-shield-check',
  'auth.browser': 'i-lucide-shield-check',
  'auth.verify': 'i-lucide-send',
  'auth.confirm': 'i-lucide-shield-check',
  'profile.edit': 'i-lucide-save',
  'profile.password': 'i-lucide-key-round',
  'profile.twofactor': 'i-lucide-shield-check',
  'profile.social': 'i-lucide-link',
  'auth.consent': 'i-lucide-plug',
  'profile.mcp': 'i-lucide-bot',
  'profile.sessions': 'i-lucide-monitor-smartphone',
}

/**
 * The submit button's icon: `submit.icon`, else by preset, else save (the
 * default label is "Save"). A phone reset request sends a code, not a mail (D109).
 */
export function submitIcon(form: { preset?: FormPreset; submit?: { icon?: string }; fields?: readonly { name: string; type?: string }[] }): string {
  if (form.submit?.icon !== undefined) {
    return form.submit.icon
  }
  if (form.preset === 'auth.forgot' && form.fields?.some((field) => field.name === 'phone' && field.type === 'phone') === true) {
    return 'i-lucide-message-square-text'
  }
  return form.preset !== undefined && Object.prototype.hasOwnProperty.call(PRESET_ICONS, form.preset) ? PRESET_ICONS[form.preset] : 'i-lucide-save'
}

// Unambiguous verbs only: `remove`, `update`, `open` and the like mean too many things.
const COMMAND_ICONS: readonly [RegExp, string][] = [
  [/^(?:create|add)$/, 'i-lucide-plus'],
  [/^(?:edit|rename)$/, 'i-lucide-pencil'],
  [/^(?:delete|destroy|trash)$/, 'i-lucide-trash-2'],
  [/^(?:export|download)$/, 'i-lucide-download'],
  [/^(?:import|upload)$/, 'i-lucide-upload'],
  [/^(?:view|show|preview)$/, 'i-lucide-eye'],
  [/^(?:duplicate|copy|clone|replicate)$/, 'i-lucide-copy'],
  [/^restore$/, 'i-lucide-rotate-ccw'],
  [/^archive$/, 'i-lucide-archive'],
  [/^(?:refresh|reload|sync|retry)$/, 'i-lucide-refresh-cw'],
  [/^(?:send|invite|resend)$/, 'i-lucide-send'],
  [/^(?:approve|accept|publish)$/, 'i-lucide-check'],
  [/^(?:reject|decline|ban|block)$/, 'i-lucide-ban'],
  [/^print$/, 'i-lucide-printer'],
  [/^impersonate$/, 'i-lucide-log-in'],
]

/**
 * A default icon for a command key: the first known verb among its words
 * (`delete`, `bulk_delete`, `archive-selected`, `exportCsv`); `undefined`
 * when none fits.
 */
export function commandIcon(key: string): string | undefined {
  for (const word of key.split(/[_-]|(?<=[a-z0-9])(?=[A-Z])/)) {
    const lower = word.toLowerCase()
    const icon = COMMAND_ICONS.find(([pattern]) => pattern.test(lower))?.[1]
    if (icon !== undefined) {
      return icon
    }
  }
  return undefined
}

export const TOAST_ICONS = {
  success: 'i-lucide-circle-check',
  info: 'i-lucide-info',
  warning: 'i-lucide-triangle-alert',
  error: 'i-lucide-circle-x',
} as const

/** Alert icons by color, for form and widget alerts. */
export const ALERT_ICONS: Readonly<Record<string, string>> = {
  ...TOAST_ICONS,
  neutral: 'i-lucide-info',
}
