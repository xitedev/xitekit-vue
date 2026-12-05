<script setup lang="ts">
import UEditor from '@nuxt/ui/components/Editor.vue'
import UEditorToolbar from '@nuxt/ui/components/EditorToolbar.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import { computed } from 'vue'
import type { Field } from '../../spec'
import { isMasked } from '../../security/masked'
import { EDITOR_SIZE_CLASS, editorAttributes, editorSizeStyle, editorText, richTextToolbar, richTextValue } from '../editor'
import FieldShell from '../FieldShell.vue'
import type { FieldComponentEmits, FieldComponentProps } from '../types'

/**
 * `type: "rich_text"`: an HTML editor (Nuxt UI `UEditor`, TipTap). The value
 * is the HTML string the editor produces (`""` when empty); the server
 * sanitizes what it stores. Server HTML is parsed into the editor's schema
 * (unknown tags, attributes and `javascript:` links are dropped), never
 * inserted as markup. `toolbar` names the toolbar items (unknown names are
 * skipped); `minHeight` is in pixels. A readonly or disabled field is not
 * editable; a masked field shows its mask in a readonly input.
 */
type RichTextFieldSpec = Extract<Field, { type: 'rich_text' }>

const props = defineProps<FieldComponentProps<RichTextFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()

const masked = computed(() => isMasked(props.field.masked))
const editable = computed(() => props.field.disabled !== true && props.field.readonly !== true)
const items = computed(() => richTextToolbar(props.field))
const size = computed(() => editorSizeStyle({ minHeight: props.field.minHeight }))
// UEditor hands its attributes to the editable element once, when the
// editor is created: a change of them remounts it.
function attrs(invalid: boolean): Record<string, string> {
  return editorAttributes({
    id: `xk-${props.form.id}-${props.field.name}`,
    label: props.label,
    invalid,
    editable: editable.value,
  })
}

function update(value: unknown): void {
  const next = richTextValue(value)
  if (next !== editorText(props.values[props.field.name])) {
    emit('update', props.field.name, next)
  }
}
</script>

<template>
  <FieldShell
    v-slot="{ invalid }"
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
    >
      <UEditor
        v-slot="{ editor }"
        :key="JSON.stringify(attrs(invalid))"
        :model-value="editorText(values[field.name])"
        content-type="html"
        :editable="editable"
        :image="false"
        :mention="false"
        :placeholder="field.placeholder ?? undefined"
        v-bind="attrs(invalid)"
        class="w-full rounded-md border border-default"
        :ui="{ base: EDITOR_SIZE_CLASS }"
        :data-xk-rich-text="field.name"
        @update:model-value="update"
      >
        <UEditorToolbar
          v-if="editable && items.length > 0"
          :editor="editor"
          :items="items"
          class="border-b border-default px-1 py-1"
          data-xk="editor-toolbar"
        />
      </UEditor>
    </div>
  </FieldShell>
</template>
