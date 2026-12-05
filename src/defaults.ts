import DashboardRenderer from './dashboard/DashboardRenderer.vue'
import DetailRenderer from './detail/DetailRenderer.vue'
import { builtInFields } from './form/fields/builtin'
import FormRenderer from './form/FormRenderer.vue'
import AppLayout from './layouts/AppLayout.vue'
import AuthLayout from './layouts/AuthLayout.vue'
import ErrorLayout from './layouts/ErrorLayout.vue'
import GuestLayout from './layouts/GuestLayout.vue'
import { defineRegistry } from './registry'
import TableRenderer from './table/TableRenderer.vue'

/**
 * Built-in components: the `form`, `table`, `dashboard` and `detail` kinds, and the
 * `text`, `textarea`, `boolean`, `checkbox`, `radio` and `select` fields. The
 * remaining field types (async_select, money, phone, datetime, ...) come in
 * later releases; until then they render a visible "not registered" notice.
 */
export const defaultRegistry = defineRegistry({
  kinds: {
    form: FormRenderer,
    table: TableRenderer,
    dashboard: DashboardRenderer,
    detail: DetailRenderer,
  },
  fields: { ...builtInFields },
  layouts: {
    guest: GuestLayout,
    app: AppLayout,
    auth: AuthLayout,
    error: ErrorLayout,
  },
})

