<script setup lang="ts">
import UEditor from '@nuxt/ui/components/Editor.vue'
import UEditorToolbar from '@nuxt/ui/components/EditorToolbar.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import { computed } from 'vue'
import { useXitekitI18n } from '../../context'
import type { Field } from '../../spec'
import { isMasked } from '../../security/masked'
import { EDITOR_BASE_CLASS, EDITOR_TOOLBAR_CLASS, editorAttributes, editorSizeStyle, editorText, richTextToolbar, richTextValue } from '../editor'
import FieldShell from '../FieldShell.vue'
import type { FieldComponentEmits, FieldComponentProps } from '../types'
import { EDITOR_STARTER_KIT, guardEditorLinks, useFieldEditor } from '../useFieldEditor'

/**
 * `type: "rich_text"`: an HTML editor (Nuxt UI `UEditor`, TipTap). The value
 * is the HTML string the editor produces, without trailing empty paragraphs
 * (`""` when empty); the server sanitizes what it stores. Server HTML is
 * parsed into the editor's schema, never inserted as markup: images,
 * tables, unknown tags and attributes are dropped, links are kept only when
 * they are safe display links (`safeHref`) and never open on click. An
 * untouched field sends its value back as it came; only the user's edits
 * change it. `toolbar` names the toolbar items (unknown names are skipped);
 * `minHeight` is in pixels. A readonly or disabled field is not editable; a
 * masked field shows its mask in a readonly input.
 */
type RichTextFieldSpec = Extract<Field, { type: 'rich_text' }>

const props = defineProps<FieldComponentProps<RichTextFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()
const { t } = useXitekitI18n()

const masked = computed(() => isMasked(props.field.masked))
const editable = computed(() => props.field.disabled !== true && props.field.readonly !== true)
const items = computed(() => richTextToolbar(props.field, t))
const size = computed(() => editorSizeStyle({ minHeight: props.field.minHeight }))
const invalid = computed(() => (props.errors[props.field.name]?.length ?? 0) > 0)
const attrs = computed(() =>
  editorAttributes({
    id: `xk-${props.form.id}-${props.field.name}`,
    label: props.label,
    invalid: invalid.value,
    editable: editable.value,
    required: props.field.required === true,
  }),
)
const { editorRef, fromUser, handlers } = useFieldEditor(attrs, () => props.values[props.field.name])

function update(value: unknown): void {
  if (!fromUser()) {
    return
  }
  const next = richTextValue(value)
  if (next !== editorText(props.values[props.field.name])) {
    emit('update', props.field.name, next)
  }
}
</script>

<template>
  <FieldShell
    :field="field"
    :label="label"
    :errors="errors"
  >
    <UInput
      v-if="masked"
      :id="`xk-${form.id}-${field.name}`"
      :model-value="editorText(values[field.name])"
      :name="field.name"
      readonly
      class="w-full"
      data-xk-masked=""
    />
    <div
      v-else
      class="w-full"
      :style="size"
      @click.capture="guardEditorLinks"
    >
      <!-- Remounted only when it becomes (not) editable; other attributes follow on the live editor. -->
      <UEditor
        ref="editorRef"
        v-slot="{ editor }"
        :key="editable ? 'edit' : 'view'"
        :model-value="editorText(values[field.name])"
        content-type="html"
        :editable="editable"
        :starter-kit="EDITOR_STARTER_KIT"
        :image="false"
        :mention="false"
        :handlers="handlers"
        :placeholder="field.placeholder ?? undefined"
        v-bind="attrs"
        class="w-full rounded-md border border-default"
        :ui="{ base: EDITOR_BASE_CLASS }"
        :data-xk-rich-text="field.name"
        @update:model-value="update"
      >
        <UEditorToolbar
          v-if="editable && items.length > 0"
          :editor="editor"
          :items="items"
          :class="EDITOR_TOOLBAR_CLASS"
          data-xk="editor-toolbar"
        />
      </UEditor>
    </div>
  </FieldShell>
</template>
