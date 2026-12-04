import BooleanField from './form/fields/BooleanField.vue'
import CheckboxField from './form/fields/CheckboxField.vue'
import RadioField from './form/fields/RadioField.vue'
import TextareaField from './form/fields/TextareaField.vue'
import TextField from './form/fields/TextField.vue'
import FormRenderer from './form/FormRenderer.vue'
import AppLayout from './layouts/AppLayout.vue'
import AuthLayout from './layouts/AuthLayout.vue'
import ErrorLayout from './layouts/ErrorLayout.vue'
import GuestLayout from './layouts/GuestLayout.vue'
import { defineRegistry } from './registry'

/**
 * Built-in components. `table` and the remaining field types
 * (select, async_select, money, phone, datetime, ...) come in later releases;
 * until then they render a visible "not registered" notice.
 */
export const defaultRegistry = defineRegistry({
  kinds: {
    form: FormRenderer,
  },
  fields: {
    text: TextField,
    textarea: TextareaField,
    boolean: BooleanField,
    checkbox: CheckboxField,
    radio: RadioField,
  },
  layouts: {
    guest: GuestLayout,
    app: AppLayout,
    auth: AuthLayout,
    error: ErrorLayout,
  },
})

