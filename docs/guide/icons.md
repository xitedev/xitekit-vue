# Icons

Every icon the renderer and Nuxt UI draw by themselves comes from a bundled Lucide subset (`lucideIcons`, under 100 icons, about 22 KB). It is registered with Iconify on install, so these icons render offline, under SSR and without calls to the Iconify API. This needs the host to have one copy of `@iconify/vue`, the one Nuxt UI uses.

Where the server sends no `icon`, the renderer adds a default:
- **Two-factor (D76):** the `auth.twofactor` challenge shows `code` or `recovery_code` with a toggle link. The `profile.twofactor` page shows the status and the codes left, and runs its actions as plain-JSON calls: enrollment with a QR code drawn locally (inline SVG through `uqr`, no network), the setup key and a code check; recovery codes shown once with copy and download. Secrets stay in component memory only.
- **Sign-in providers (D215):** `providers` on `auth.login` become buttons below the form (built-in Google and Telegram marks, plain links with a full load to the app's own start endpoint). The `profile.social` page lists connected accounts and runs Connect and Disconnect as plain-JSON calls with the form's re-authentication; Connect leaves for the provider with a full load to the local `redirect` it gets back.
- **Submit buttons:** by preset (sign in, register, password reset, two-factor, verification, profile), otherwise save. This covers page, modal and bulk-field forms.
- **Commands** (toolbar, row and bulk): the first unambiguous verb among the key's words (`create`, `add`, `edit`, `delete`, `export`, `import`, `view`, `duplicate`, `restore`, `archive`, `refresh`, `send`, `approve`, `publish`, `reject`, `print`). Words are split on `_`, `-` and camelCase, so `bulk_delete`, `archive-selected` and `exportCsv` match. The confirm button of a command shows the command's icon.
- **Toasts and alerts:** by type.
- **Empty states:** tables (empty or no results) and the notifications inbox.
- **Other controls:** search, select all, clear selection, mark all read, and the drag handle.

A server `icon` always wins. The spec has no "no icon" value, so a command whose key matches a verb always shows one. Menu items get no default icon; a menu icon that Iconify cannot load (no registered set has it and the API is unreachable, refused by the CSP or does not know the name) is swapped for a generic one (a folder for a group, a dashed circle for a link), so an empty box never shifts a title to where a nested entry's would be. A topbar item without an icon shows its title.

Icons the server names itself (menu, commands, cells) are loaded by Iconify as usual. To render those offline too, register their set in the host:

```ts
import { addCollection } from '@iconify/vue'
import lucide from '@iconify-json/lucide/icons.json' // the whole set; or build a subset of the names you use

addCollection(lucide)
```

Adding an `i-lucide-*` name to the renderer needs `npm run icons`; a test fails until the set includes it.
