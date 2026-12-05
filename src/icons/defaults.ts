/**
 * Icons the renderer adds where the server sends none: submit buttons by
 * form preset or mode, commands by a well-known key, toasts by type. A
 * server `icon` always wins. All are Lucide names from the offline set
 * (`src/icons/lucide.ts`).
 */

const PRESET_ICONS: Readonly<Record<string, string>> = {
  'auth.login': 'i-lucide-log-in',
  'auth.register': 'i-lucide-user-plus',
  'auth.forgot': 'i-lucide-mail',
  'auth.reset': 'i-lucide-key-round',
  'auth.twofactor': 'i-lucide-shield-check',
  'auth.verify': 'i-lucide-mail-check',
  'auth.logout': 'i-lucide-log-out',
  'profile.edit': 'i-lucide-save',
  'profile.password': 'i-lucide-key-round',
}

/** The submit button's icon: by preset, else save for a record that exists and plus for a new one. */
export function submitIcon(preset: string | undefined, editing: boolean): string {
  return (preset !== undefined ? PRESET_ICONS[preset] : undefined) ?? (editing ? 'i-lucide-save' : 'i-lucide-plus')
}

// The last known verb of the key decides (`users.export`, `bulk_delete`, `archive-selected`; camelCase is not split).
const COMMAND_ICONS: readonly [RegExp, string][] = [
  [/^(?:create|new|add|store)$/, 'i-lucide-plus'],
  [/^(?:edit|update|rename)$/, 'i-lucide-pencil'],
  [/^(?:delete|destroy|remove|trash)$/, 'i-lucide-trash-2'],
  [/^(?:export|download)$/, 'i-lucide-download'],
  [/^(?:import|upload)$/, 'i-lucide-upload'],
  [/^(?:view|show|open|preview)$/, 'i-lucide-eye'],
  [/^(?:duplicate|copy|clone|replicate)$/, 'i-lucide-copy'],
  [/^(?:restore|undo)$/, 'i-lucide-rotate-ccw'],
  [/^archive$/, 'i-lucide-archive'],
  [/^(?:refresh|reload|sync|retry)$/, 'i-lucide-refresh-cw'],
  [/^(?:send|invite|resend|notify)$/, 'i-lucide-send'],
  [/^(?:approve|accept|confirm|verify|publish|activate|enable)$/, 'i-lucide-check'],
  [/^(?:reject|decline|cancel|deactivate|disable|unpublish)$/, 'i-lucide-x'],
  [/^print$/, 'i-lucide-printer'],
  [/^(?:settings|configure)$/, 'i-lucide-settings'],
  [/^(?:login|impersonate)$/, 'i-lucide-log-in'],
]

/** A default icon for a command key such as `delete`, `users.export` or `bulk_archive`; `undefined` when none fits. */
export function commandIcon(key: string): string | undefined {
  for (const word of key.toLowerCase().split(/[.:/_-]/).reverse()) {
    const icon = COMMAND_ICONS.find(([pattern]) => pattern.test(word))?.[1]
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
