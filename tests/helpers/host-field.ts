import { defineComponent, h, type PropType } from 'vue'
import type { Field, Form } from '../../src/index.ts'

/**
 * A host field component for `defineRegistry({ fields })` that renders a
 * marker `<div data-host-field="<name>">` and reports each field it gets.
 */
export function hostField(seen: (field: Field) => void) {
  return defineComponent({
    props: {
      field: { type: Object as PropType<Field>, required: true },
      values: { type: Object as PropType<Record<string, unknown>>, required: true },
      label: { type: String, required: true },
      errors: { type: Object as PropType<Record<string, string[]>>, required: true },
      form: { type: Object as PropType<Form>, required: true },
    },
    setup(props) {
      seen(props.field)
      return () => h('div', { 'data-host-field': props.field.name })
    },
  })
}
