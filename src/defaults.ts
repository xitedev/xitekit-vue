import DashboardRenderer from './dashboard/DashboardRenderer.vue'
import { builtInFields } from './form/fields/builtin'
import FormRenderer from './form/FormRenderer.vue'
import AppLayout from './layouts/AppLayout.vue'
import AuthLayout from './layouts/AuthLayout.vue'
import ErrorLayout from './layouts/ErrorLayout.vue'
import GuestLayout from './layouts/GuestLayout.vue'
import { defineRegistry } from './registry'

/**
 * Built-in components: the `form` and `dashboard` kinds. `table` and the remaining field types
 * (select, async_select, money, phone, datetime, ...) come in later releases;
 * until then they render a visible "not registered" notice.
 */
export const defaultRegistry = defineRegistry({
  kinds: {
    form: FormRenderer,
    dashboard: DashboardRenderer,
  },
  fields: { ...builtInFields },
  layouts: {
    guest: GuestLayout,
    app: AppLayout,
    auth: AuthLayout,
    error: ErrorLayout,
  },
})

