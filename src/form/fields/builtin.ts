import type { Component } from 'vue'
import AsyncSelectField from './AsyncSelectField.vue'
import BooleanField from './BooleanField.vue'
import CheckboxField from './CheckboxField.vue'
import ComponentField from './ComponentField.vue'
import DateTimeField from './DateTimeField.vue'
import FileField from './FileField.vue'
import GroupField from './GroupField.vue'
import KeyValueField from './KeyValueField.vue'
import MarkdownField from './MarkdownField.vue'
import MoneyField from './MoneyField.vue'
import PhoneField from './PhoneField.vue'
import RadioField from './RadioField.vue'
import RepeaterField from './RepeaterField.vue'
import RichTextField from './RichTextField.vue'
import SelectField from './SelectField.vue'
import TagsField from './TagsField.vue'
import TextareaField from './TextareaField.vue'
import TextField from './TextField.vue'
import TextListField from './TextListField.vue'
import TimeField from './TimeField.vue'

/** The field components the library ships, by field type. */
export const builtInFields = Object.freeze({
  text: TextField,
  textarea: TextareaField,
  boolean: BooleanField,
  checkbox: CheckboxField,
  radio: RadioField,
  select: SelectField,
  async_select: AsyncSelectField,
  datetime: DateTimeField,
  time: TimeField,
  money: MoneyField,
  phone: PhoneField,
  tags: TagsField,
  text_list: TextListField,
  rich_text: RichTextField,
  markdown: MarkdownField,
  key_value: KeyValueField,
  component: ComponentField,
  file: FileField,
  media_gallery: FileField,
  group: GroupField,
  repeater: RepeaterField,
})

const BUILT_IN = new Set<Component>(Object.values(builtInFields))

/**
 * True for a component the library ships. Those know exactly which values
 * and error keys they render; a host component registered for a type may do
 * more (a host `text` component may support `translatable`, for example).
 */
export function isBuiltInField(component: Component | undefined): boolean {
  return component !== undefined && BUILT_IN.has(component)
}
